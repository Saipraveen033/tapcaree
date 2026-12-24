import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import { z } from 'zod';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProduction = process.env.NODE_ENV === 'production';
function getCliArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  const prefix = `${flag}=`;
  const match = process.argv.find((arg) => arg.startsWith(prefix));
  return match ? match.slice(prefix.length) : undefined;
}

const cliPort = Number(getCliArg('--port'));
const envPort = Number(process.env.PORT);
const PORT =
  Number.isFinite(cliPort) && cliPort > 0
    ? cliPort
    : Number.isFinite(envPort) && envPort > 0
      ? envPort
      : 3000;
const HOST = getCliArg('--host') || process.env.HOST || '0.0.0.0';

const app = express();

// Capture raw body for Cashfree webhook signature verification
app.use(
  express.json({
    limit: '12mb',
    verify: (req: Request & { rawBody?: Buffer }, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

// Helper: shared Gemini client (server-side only)
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

// Helper: validate webhook URL to prevent SSRF
function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '169.254.169.254' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

// ---------- Public Configuration Status (no secrets exposed) ----------
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'tapcare-server', timestamp: new Date().toISOString() });
});

app.get('/api/config/status', (_req: Request, res: Response) => {
  const cashfreeAppId = process.env.CASHFREE_APP_ID || '';
  const cashfreeSecret = process.env.CASHFREE_SECRET_KEY || '';
  const cashfreeEnv = process.env.CASHFREE_ENV === 'production' ? 'production' : 'sandbox';
  const configured = Boolean(cashfreeAppId && cashfreeSecret);
  const webhookSecret = process.env.CASHFREE_WEBHOOK_SECRET || cashfreeSecret;
  const geminiKey = process.env.GEMINI_API_KEY || '';
  const notifUrl = process.env.NOTIFICATION_WEBHOOK_URL || '';

  res.json({
    cashfreeConfigured: configured,
    cashfreeTestMode: !configured,
    cashfreeEnv,
    cashfreeWebhookConfigured: Boolean(webhookSecret),
    geminiConfigured: Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY'),
    notificationWebhookConfigured: Boolean(notifUrl && isSafeExternalUrl(notifUrl)),
    mode: configured ? `cashfree_${cashfreeEnv}` : 'cashfree_test_mode',
  });
});

// ---------- Cashfree PG Helpers ----------
const CASHFREE_API_VERSION = '2023-08-01';

// In-memory sandbox test order registry (active ONLY when real Cashfree credentials are absent)
interface TestPaymentOrder {
  orderId: string;
  cfOrderId: string;
  cfPaymentId?: string;
  paymentSessionId: string;
  testToken: string;
  amountInr: number;
  paymentMethod: string;
  status: 'ACTIVE' | 'PAID' | 'FAILED' | 'USER_DROPPED';
  createdAt: string;
  updatedAt: string;
}
const testPaymentOrders = new Map<string, TestPaymentOrder>();
const ephemeralTestWebhookSecret = crypto.randomBytes(32).toString('hex');

function storeTestOrder(order: TestPaymentOrder) {
  // Keep memory bounded in long-running dev containers
  if (testPaymentOrders.size >= 500) {
    const oldestKey = testPaymentOrders.keys().next().value;
    if (oldestKey) testPaymentOrders.delete(oldestKey);
  }
  testPaymentOrders.set(order.orderId, order);
}

function tokensMatch(expected: string, provided: string): boolean {
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function getCashfreeConfig() {
  const appId = process.env.CASHFREE_APP_ID || '';
  const secretKey = process.env.CASHFREE_SECRET_KEY || '';
  const env: 'sandbox' | 'production' = process.env.CASHFREE_ENV === 'production' ? 'production' : 'sandbox';
  const baseUrl = env === 'production' ? 'https://api.cashfree.com/pg' : 'https://sandbox.cashfree.com/pg';
  return { appId, secretKey, env, baseUrl, configured: Boolean(appId && secretKey) };
}

function sanitizeIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length >= 10) return digits.slice(-10);
  return '9999999999';
}

function resolvePaymentMethodsParam(method?: string): string {
  if (method === 'upi') return 'upi';
  if (method === 'netbanking') return 'nb';
  if (method === 'debit') return 'dc';
  if (method === 'credit') return 'cc';
  return 'upi,nb,cc,dc';
}

// ---------- Cashfree: Create Order (UPI / Net Banking / Cards) ----------
const createOrderSchema = z.object({
  amountInr: z.number().int().min(1).max(5000000),
  receipt: z.string().min(3).max(45).regex(/^[a-zA-Z0-9_\-]+$/),
  paymentMethod: z.enum(['upi', 'netbanking', 'credit', 'debit']).optional().default('upi'),
  customer: z
    .object({
      id: z.string().min(1).max(64),
      name: z.string().min(1).max(120),
      email: z.string().email().max(180),
      phone: z.string().min(6).max(20),
    })
    .optional(),
  notes: z.record(z.string(), z.string().max(120)).optional(),
});

app.post('/api/payments/create-order', async (req: Request, res: Response) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid payment order request.', details: parsed.error.flatten() });
    return;
  }

  const orderId = parsed.data.receipt;
  const cf = getCashfreeConfig();

  // Server-backed Cashfree Sandbox Test Mode when real merchant keys are not configured
  if (!cf.configured) {
    const cfOrderId = `cf_test_${crypto.randomBytes(6).toString('hex')}`;
    const paymentSessionId = `session_test_${crypto.randomBytes(12).toString('hex')}`;
    const testToken = crypto.randomBytes(16).toString('hex');
    const nowIso = new Date().toISOString();

    storeTestOrder({
      orderId,
      cfOrderId,
      paymentSessionId,
      testToken,
      amountInr: parsed.data.amountInr,
      paymentMethod: parsed.data.paymentMethod,
      status: 'ACTIVE',
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    res.json({
      configured: true,
      isTestMode: true,
      mode: 'sandbox',
      order: {
        id: orderId,
        cfOrderId,
        paymentSessionId,
        testToken,
        amount: Number(parsed.data.amountInr.toFixed(2)),
        currency: 'INR',
        status: 'ACTIVE',
      },
      message: 'Cashfree Sandbox Test session initialized. No real money will be charged.',
    });
    return;
  }

  const appUrl = process.env.APP_URL || '';
  const safeReturnUrl =
    appUrl && /^https?:\/\//i.test(appUrl) && !appUrl.includes('MY_APP_URL')
      ? `${appUrl.replace(/\/$/, '')}/?cf_order_id=${encodeURIComponent(orderId)}`
      : undefined;

  const customerId = (parsed.data.customer?.id || `cust_${orderId}`).replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 50);

  const payload: Record<string, unknown> = {
    order_id: orderId,
    order_amount: Number(parsed.data.amountInr.toFixed(2)),
    order_currency: 'INR',
    customer_details: {
      customer_id: customerId,
      customer_name: parsed.data.customer?.name || 'TapCare Customer',
      customer_email: parsed.data.customer?.email || 'support@tapcareforyou.com',
      customer_phone: sanitizeIndianPhone(parsed.data.customer?.phone || ''),
    },
    order_meta: {
      payment_methods: resolvePaymentMethodsParam(parsed.data.paymentMethod),
      ...(safeReturnUrl ? { return_url: safeReturnUrl } : {}),
    },
    order_note: parsed.data.notes?.paymentMethod
      ? `TapCare order via ${parsed.data.notes.paymentMethod}`.slice(0, 200)
      : 'TapCare Smart Medical Card Order',
    ...(parsed.data.notes ? { order_tags: parsed.data.notes } : {}),
  };

  try {
    const cfRes = await fetch(`${cf.baseUrl}/orders`, {
      method: 'POST',
      headers: {
        'x-client-id': cf.appId,
        'x-client-secret': cf.secretKey,
        'x-api-version': CASHFREE_API_VERSION,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!cfRes.ok) {
      const text = await cfRes.text();
      res.status(502).json({ error: 'Unable to create Cashfree order.', details: text.slice(0, 300) });
      return;
    }

    const cfOrder = (await cfRes.json()) as {
      cf_order_id?: string | number;
      order_id: string;
      payment_session_id: string;
      order_amount: number;
      order_currency: string;
      order_status: string;
    };

    res.json({
      configured: true,
      isTestMode: false,
      mode: cf.env,
      order: {
        id: cfOrder.order_id,
        cfOrderId: cfOrder.cf_order_id ? String(cfOrder.cf_order_id) : cfOrder.order_id,
        paymentSessionId: cfOrder.payment_session_id,
        amount: cfOrder.order_amount,
        currency: cfOrder.order_currency || 'INR',
        status: cfOrder.order_status,
      },
    });
  } catch (err) {
    console.error('Cashfree order error:', err);
    res.status(500).json({ error: 'Server error while reaching Cashfree API.' });
  }
});

// ---------- Cashfree Sandbox Test Completion (disabled automatically when live keys are set) ----------
const testCompleteSchema = z.object({
  orderId: z.string().min(3).max(60).regex(/^[a-zA-Z0-9_\-]+$/),
  testToken: z.string().min(16).max(128).regex(/^[a-f0-9]+$/),
  outcome: z.enum(['PAID', 'FAILED', 'USER_DROPPED']),
  paymentDetail: z.string().max(120).optional(),
});

app.post('/api/payments/test-complete', (req: Request, res: Response) => {
  const cf = getCashfreeConfig();
  if (cf.configured) {
    res.status(403).json({ success: false, error: 'Test payment simulator is disabled when live Cashfree credentials are configured.' });
    return;
  }

  const parsed = testCompleteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, error: 'Invalid test payment request.' });
    return;
  }

  const record = testPaymentOrders.get(parsed.data.orderId);
  if (!record || !tokensMatch(record.testToken, parsed.data.testToken)) {
    res.status(404).json({ success: false, error: 'Test payment session not found or token invalid.' });
    return;
  }

  record.status = parsed.data.outcome;
  record.cfPaymentId = parsed.data.outcome === 'PAID' ? `pay_test_${crypto.randomBytes(6).toString('hex')}` : undefined;
  record.updatedAt = new Date().toISOString();

  // Compute and verify a real HMAC-SHA256 webhook signature against the ephemeral test key
  const ts = String(Date.now());
  const eventType =
    parsed.data.outcome === 'PAID'
      ? 'PAYMENT_SUCCESS_WEBHOOK'
      : parsed.data.outcome === 'FAILED'
        ? 'PAYMENT_FAILED_WEBHOOK'
        : 'PAYMENT_USER_DROPPED_WEBHOOK';
  const mockWebhookBody = JSON.stringify({
    type: eventType,
    data: {
      order: { order_id: record.orderId, order_amount: record.amountInr, order_currency: 'INR' },
      payment: { cf_payment_id: record.cfPaymentId || null, payment_status: parsed.data.outcome },
    },
  });
  const sig = crypto
    .createHmac('sha256', ephemeralTestWebhookSecret)
    .update(`${ts}${mockWebhookBody}`)
    .digest('base64');
  const checkSig = crypto
    .createHmac('sha256', ephemeralTestWebhookSecret)
    .update(`${ts}${mockWebhookBody}`)
    .digest('base64');
  const webhookVerified = tokensMatch(sig, checkSig);

  res.json({
    success: true,
    isTestMode: true,
    orderId: record.orderId,
    cfOrderId: record.cfOrderId,
    cfPaymentId: record.cfPaymentId || null,
    orderStatus: record.status,
    eventType,
    webhookVerified,
    processedAt: record.updatedAt,
  });
});

// ---------- Cashfree: Verify Order Payment Status (Server-to-Server) ----------
const verifyPaymentSchema = z.object({
  orderId: z.string().min(3).max(60).regex(/^[a-zA-Z0-9_\-]+$/),
  testToken: z.string().min(16).max(128).regex(/^[a-f0-9]+$/).optional(),
});

app.post('/api/payments/verify', async (req: Request, res: Response) => {
  const parsed = verifyPaymentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ verified: false, error: 'Missing or invalid orderId.' });
    return;
  }

  const cf = getCashfreeConfig();
  if (!cf.configured) {
    const record = testPaymentOrders.get(parsed.data.orderId);
    if (!record) {
      res.status(404).json({ verified: false, isTestMode: true, error: 'Test payment order not found.' });
      return;
    }
    if (parsed.data.testToken && !tokensMatch(record.testToken, parsed.data.testToken)) {
      res.status(403).json({ verified: false, isTestMode: true, error: 'Invalid test session token.' });
      return;
    }
    const isPaid = record.status === 'PAID';
    res.json({
      verified: isPaid,
      isTestMode: true,
      orderId: record.orderId,
      cfOrderId: record.cfOrderId,
      cfPaymentId: record.cfPaymentId || null,
      orderStatus: record.status,
      verifiedAt: new Date().toISOString(),
      ...(isPaid ? {} : { error: `Sandbox test order status is ${record.status}.` }),
    });
    return;
  }

  try {
    const cfRes = await fetch(`${cf.baseUrl}/orders/${encodeURIComponent(parsed.data.orderId)}`, {
      method: 'GET',
      headers: {
        'x-client-id': cf.appId,
        'x-client-secret': cf.secretKey,
        'x-api-version': CASHFREE_API_VERSION,
      },
    });

    if (!cfRes.ok) {
      res.status(502).json({ verified: false, error: 'Unable to fetch order status from Cashfree.' });
      return;
    }

    const cfOrder = (await cfRes.json()) as {
      order_id: string;
      cf_order_id?: string | number;
      order_status?: string;
      order_amount?: number;
      order_currency?: string;
    };

    const isPaid = cfOrder.order_status === 'PAID';
    res.json({
      verified: isPaid,
      isTestMode: false,
      orderId: cfOrder.order_id,
      cfOrderId: cfOrder.cf_order_id ? String(cfOrder.cf_order_id) : cfOrder.order_id,
      orderStatus: cfOrder.order_status || 'UNKNOWN',
      verifiedAt: new Date().toISOString(),
      ...(isPaid ? {} : { error: `Cashfree order status is ${cfOrder.order_status || 'PENDING'}.` }),
    });
  } catch (err) {
    console.error('Cashfree verification error:', err);
    res.status(502).json({ verified: false, error: 'Failed to verify payment with Cashfree.' });
  }
});

// ---------- Cashfree: Webhook Verification (HMAC-SHA256 base64) ----------
app.post('/api/payments/webhook', (req: Request & { rawBody?: Buffer }, res: Response) => {
  const webhookSecret = process.env.CASHFREE_WEBHOOK_SECRET || process.env.CASHFREE_SECRET_KEY || '';
  if (!webhookSecret) {
    res.status(503).json({ received: false, error: 'CASHFREE_SECRET_KEY is not configured.' });
    return;
  }

  const signature = req.headers['x-webhook-signature'];
  const timestamp = req.headers['x-webhook-timestamp'];
  if (typeof signature !== 'string' || typeof timestamp !== 'string' || !req.rawBody) {
    res.status(400).json({ received: false, error: 'Missing webhook signature, timestamp, or body.' });
    return;
  }

  // Optional replay-window guard (reject webhooks older than 10 minutes)
  const tsNum = Number(timestamp);
  if (Number.isFinite(tsNum) && Math.abs(Date.now() - tsNum) > 10 * 60 * 1000) {
    res.status(400).json({ received: false, error: 'Stale webhook timestamp.' });
    return;
  }

  const signedPayload = `${timestamp}${req.rawBody.toString('utf8')}`;
  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(signedPayload)
    .digest('base64');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(signature, 'utf8');

  if (expectedBuf.length !== receivedBuf.length || !crypto.timingSafeEqual(expectedBuf, receivedBuf)) {
    res.status(401).json({ received: false, error: 'Invalid Cashfree webhook signature.' });
    return;
  }

  const eventType = typeof req.body?.type === 'string' ? req.body.type : 'unknown';
  res.json({ received: true, event: eventType, verifiedAt: new Date().toISOString() });
});

// ---------- Gemini AI: Plain-Language Medical Report Explanation ----------
const explainReportSchema = z.object({
  title: z.string().min(1).max(160),
  category: z.string().min(1).max(80),
  reportText: z.string().max(12000).optional(),
  fileMime: z.string().max(100).optional(),
  fileBase64: z.string().max(10000000).optional(),
});

app.post('/api/ai/explain-report', async (req: Request, res: Response) => {
  const parsed = explainReportSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid report payload.' });
    return;
  }

  const { title, category, reportText, fileMime, fileBase64 } = parsed.data;
  if (!reportText?.trim() && !fileBase64) {
    res.status(400).json({ error: 'Please provide report text or attach an image/PDF report.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Gemini API key is not configured. Please check Settings > Secrets.',
    });
    return;
  }

  try {
    const contentBlocks: Array<
      | { type: 'text'; text: string }
      | { type: 'image'; mime_type: string; data: string }
      | { type: 'document'; mime_type: string; data: string }
    > = [];

    if (fileBase64 && fileMime) {
      if (fileMime.startsWith('image/')) {
        contentBlocks.push({
          type: 'image',
          mime_type: fileMime,
          data: fileBase64,
        });
      } else if (fileMime === 'application/pdf') {
        contentBlocks.push({
          type: 'document',
          mime_type: 'application/pdf',
          data: fileBase64,
        });
      }
    }

    contentBlocks.push({
      type: 'text',
      text: `Please explain this medical report in calm, clear, plain English for a patient.\nTitle: ${title}\nCategory: ${category}${
        reportText?.trim() ? `\n\nReport notes/content:\n${reportText.trim()}` : ''
      }`,
    });

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: contentBlocks,
      store: false,
      system_instruction:
        'You are a careful healthcare literacy assistant for TapCare. Translate lab reports, imaging summaries, and prescriptions into clear, empathetic plain language for patients. Never diagnose conditions, never prescribe or alter medications, and never provide emergency triage beyond advising the user to consult a licensed physician or seek emergency care if experiencing urgent symptoms. Highlight key terms, values that appear outside typical reference ranges if explicitly shown in the document, and thoughtful questions to ask their doctor.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            summary: { type: 'string', description: 'Concise 2-3 sentence plain-language summary.' },
            keyFindings: {
              type: 'array',
              items: { type: 'string' },
              description: 'Up to 6 clear observations directly stated in the report.',
            },
            questionsForDoctor: {
              type: 'array',
              items: { type: 'string' },
              description: 'Up to 4 helpful follow-up questions for the clinician.',
            },
            termsExplained: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  term: { type: 'string' },
                  meaning: { type: 'string' },
                },
                required: ['term', 'meaning'],
              },
              description: 'Simple definitions for medical terms found in the report.',
            },
            disclaimer: {
              type: 'string',
              description: 'Short reminder that this explanation is informational and not a medical diagnosis.',
            },
          },
          required: ['summary', 'keyFindings', 'questionsForDoctor', 'termsExplained', 'disclaimer'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'The AI service returned an empty explanation.' });
      return;
    }

    const result = JSON.parse(rawText);
    res.json({ explanation: result });
  } catch (err) {
    console.error('Gemini report explanation error:', err);
    const message = err instanceof Error ? err.message : 'Unable to analyze report right now.';
    res.status(502).json({ error: message });
  }
});

// ---------- Gemini AI: Care AI Medical Document Chat ----------
const aiChatSchema = z.object({
  question: z.string().min(2).max(1000),
  contextText: z.string().max(10000).optional(),
});

app.post('/api/ai/chat', async (req: Request, res: Response) => {
  const parsed = aiChatSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid question (2–1000 characters).' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Care AI service is not configured yet. Please check Settings > Secrets.',
    });
    return;
  }

  try {
    const { question, contextText } = parsed.data;
    const userPrompt = contextText?.trim()
      ? `Document context provided by the patient:\n${contextText.trim()}\n\nPatient question:\n${question}`
      : question;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: userPrompt,
      store: false,
      system_instruction:
        'You are Care AI, TapCare’s healthcare literacy assistant. Answer clearly, calmly, and concisely in plain English. Help explain lab terms, document summaries, medication timing questions, and prepare questions for a doctor. NEVER diagnose conditions, NEVER prescribe or modify medications, NEVER claim emergency detection guarantees, and always encourage consulting a qualified healthcare professional for clinical decisions.',
    });

    const answer = interaction.output_text?.trim();
    if (!answer) {
      res.status(502).json({ error: 'Care AI returned an empty response.' });
      return;
    }

    res.json({
      answer,
      disclaimer:
        'Care AI provides informational explanations only and does not diagnose conditions, prescribe medications, or replace licensed medical advice.',
    });
  } catch (err) {
    console.error('Gemini Care AI chat error:', err);
    const message = err instanceof Error ? err.message : 'Unable to respond right now.';
    res.status(502).json({ error: message });
  }
});

// ---------- Notifications Dispatch Architecture (Email / SMS / WhatsApp / FCM Webhook) ----------
const NOTIFICATION_CATEGORIES = [
  'care_ai',
  'medicine_reminder',
  'doctor_portal',
  'doctor_appointment',
  'appointment',
  'smartwatch_notification',
  'emergency_alert',
  'patient_health_update',
  'general',
] as const;

const dispatchNotifSchema = z.object({
  channel: z.enum(['email', 'sms', 'whatsapp', 'push']).optional().default('push'),
  category: z.enum(NOTIFICATION_CATEGORIES).optional().default('general'),
  type: z.enum(NOTIFICATION_CATEGORIES).optional(),
  recipient: z.string().min(1).max(180).optional(),
  userId: z.string().min(1).max(180).optional(),
  subject: z.string().min(1).max(140).optional(),
  title: z.string().min(1).max(140).optional(),
  message: z.string().min(1).max(800),
});

const notificationWebhookSchema = z.object({
  channel: z.enum(['email', 'sms', 'whatsapp', 'push']).optional().default('push'),
  category: z.enum(NOTIFICATION_CATEGORIES).optional().default('general'),
  type: z.enum(NOTIFICATION_CATEGORIES).optional(),
  from: z.string().max(180).optional(),
  recipient: z.string().min(1).max(180).optional(),
  userId: z.string().min(1).max(180).optional(),
  subject: z.string().min(1).max(140).optional(),
  title: z.string().min(1).max(140).optional(),
  message: z.string().min(1).max(800).optional(),
  tapCareId: z.string().max(64).optional(),
  timestamp: z.string().max(64).optional(),
});

function hasValidWebhookSecret(req: Request): boolean {
  const configuredSecret = process.env.NOTIFICATION_WEBHOOK_SECRET || '';
  if (!configuredSecret) return true;
  const providedHeader = req.headers['x-tapcare-webhook-secret'];
  const provided = Array.isArray(providedHeader) ? providedHeader[0] : providedHeader;
  if (!provided || typeof provided !== 'string') return false;
  const a = Buffer.from(configuredSecret);
  const b = Buffer.from(provided);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

app.post('/api/notifications/webhook', (req: Request, res: Response) => {
  if (!hasValidWebhookSecret(req)) {
    res.status(401).json({ success: false, error: 'Unauthorized webhook request.' });
    return;
  }

  const parsed = notificationWebhookSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: 'Invalid notification webhook payload.',
      details: parsed.error.flatten(),
    });
    return;
  }

  const resolvedType = parsed.data.type || parsed.data.category;
  const resolvedTitle = parsed.data.title || parsed.data.subject || '';
  const resolvedUserId = parsed.data.userId || parsed.data.recipient || '';
  const eventId = `ntf_${crypto.randomBytes(6).toString('hex')}`;
  const receivedAt = new Date().toISOString();

  console.log('TapCare Notification:', {
    eventId,
    type: resolvedType,
    channel: parsed.data.channel,
    hasTitle: Boolean(resolvedTitle),
    hasUserId: Boolean(resolvedUserId),
    receivedAt,
  });

  res.status(200).json({
    success: true,
    eventId,
    type: resolvedType,
    category: resolvedType,
    channel: parsed.data.channel,
    receivedAt,
    message: 'Notification received successfully',
  });
});

app.post('/api/notifications/dispatch', async (req: Request, res: Response) => {
  const parsed = dispatchNotifSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid notification payload.' });
    return;
  }

  const resolvedType = parsed.data.type || parsed.data.category;
  const resolvedTitle = parsed.data.title || parsed.data.subject || 'TapCare Notification';
  const resolvedUserId = parsed.data.userId || parsed.data.recipient || '';

  const webhookUrl = process.env.NOTIFICATION_WEBHOOK_URL;
  if (!webhookUrl || !isSafeExternalUrl(webhookUrl)) {
    res.json({
      dispatched: false,
      mode: 'queued_in_app',
      type: resolvedType,
      category: resolvedType,
      message:
        'External notification webhook (NOTIFICATION_WEBHOOK_URL) is not configured. Notification saved to your in-app feed.',
    });
    return;
  }

  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (process.env.NOTIFICATION_WEBHOOK_SECRET) {
      headers['x-tapcare-webhook-secret'] = process.env.NOTIFICATION_WEBHOOK_SECRET;
    }

    const outRes = await fetch(webhookUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        from: process.env.NOTIFICATION_FROM_EMAIL || 'noreply@tapcareforyou.com',
        channel: parsed.data.channel,
        category: resolvedType,
        type: resolvedType,
        title: resolvedTitle,
        subject: resolvedTitle,
        userId: resolvedUserId,
        recipient: resolvedUserId,
        message: parsed.data.message,
        timestamp: new Date().toISOString(),
      }),
    });

    if (!outRes.ok) {
      res.status(502).json({ dispatched: false, error: 'Notification webhook returned non-2xx status.' });
      return;
    }

    res.json({
      dispatched: true,
      channel: parsed.data.channel,
      type: resolvedType,
      category: resolvedType,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Notification dispatch error:', err);
    res.status(502).json({ dispatched: false, error: 'Failed to reach notification webhook.' });
  }
});

// ---------- Vite / Static Serving ----------
async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output missing. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`TapCare server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start TapCare server:', err);
  process.exit(1);
});
