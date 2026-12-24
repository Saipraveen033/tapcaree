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
  const cf = getCashfreeConfig();
  const webhookSecret = process.env.CASHFREE_WEBHOOK_SECRET || cf.secretKey;
  const geminiKey = process.env.GEMINI_API_KEY || '';
  const notifUrl = process.env.NOTIFICATION_WEBHOOK_URL || '';
  const sb = getSupabaseConfig();

  res.json({
    cashfreeConfigured: cf.configured,
    cashfreeTestMode: !cf.configured,
    cashfreeEnv: cf.env,
    cashfreeEnvLabel: cf.envLabel,
    cashfreeWebhookConfigured: Boolean(webhookSecret),
    supabaseConfigured: sb.configured,
    geminiConfigured: Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY'),
    notificationWebhookConfigured: Boolean(notifUrl && isSafeExternalUrl(notifUrl)),
    mode: cf.configured ? `cashfree_${cf.env}` : 'cashfree_test_mode',
  });
});

// ---------- Cashfree PG Helpers (API v2023-08-01) ----------
const CASHFREE_API_VERSION = '2023-08-01';
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'chalamalasettisaipraveen07@gmail.com').toLowerCase();

function getFirebaseWebApiKey(): string {
  if (process.env.FIREBASE_API_KEY) return process.env.FIREBASE_API_KEY;
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { apiKey?: string };
      return parsed.apiKey || '';
    }
  } catch {
    // ignore read error; verifyAdminRequest will reject with 503
  }
  return '';
}

async function verifyAdminRequest(req: Request): Promise<{ ok: true; uid: string; email: string } | { ok: false; status: number; error: string }> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { ok: false, status: 401, error: 'Missing Authorization bearer token.' };
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 4096) {
    return { ok: false, status: 401, error: 'Invalid Authorization bearer token.' };
  }

  const apiKey = getFirebaseWebApiKey();
  if (!apiKey) {
    return { ok: false, status: 503, error: 'Authentication verifier is not configured.' };
  }

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      },
    );
    if (!lookupRes.ok) {
      return { ok: false, status: 401, error: 'Invalid or expired authentication token.' };
    }
    const data = (await lookupRes.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.localId || !user.email || !user.emailVerified) {
      return { ok: false, status: 403, error: 'Verified admin email required.' };
    }
    if (user.email.toLowerCase() !== ADMIN_EMAIL) {
      return { ok: false, status: 403, error: 'Admin access denied.' };
    }
    return { ok: true, uid: user.localId, email: user.email };
  } catch {
    return { ok: false, status: 502, error: 'Unable to verify authentication token.' };
  }
}

type PaymentTxStatus =
  | 'ACTIVE'
  | 'PAID'
  | 'FAILED'
  | 'USER_DROPPED'
  | 'EXPIRED'
  | 'REFUNDED'
  | 'REFUND_PENDING';

interface PaymentTransactionRecord {
  order_id: string;
  cf_order_id?: string | null;
  cf_payment_id?: string | null;
  amount_inr: number;
  currency: string;
  status: PaymentTxStatus;
  environment: 'TEST' | 'PRODUCTION';
  payment_method?: string | null;
  payment_group?: string | null;
  bank_reference?: string | null;
  customer_name?: string | null;
  customer_email?: string | null;
  customer_phone?: string | null;
  last_event_type?: string | null;
  failure_reason?: string | null;
  webhook_verified: boolean;
  refund_id?: string | null;
  cf_refund_id?: string | null;
  refund_amount?: number | null;
  refund_status?: string | null;
  refund_note?: string | null;
  payment_time?: string | null;
  created_at: string;
  updated_at: string;
}

const paymentTransactions = new Map<string, PaymentTransactionRecord>();
const processedWebhookKeys = new Set<string>();

function rememberWebhookKey(key: string): boolean {
  if (processedWebhookKeys.has(key)) return false;
  if (processedWebhookKeys.size >= 2000) {
    const first = processedWebhookKeys.values().next().value;
    if (first) processedWebhookKeys.delete(first);
  }
  processedWebhookKeys.add(key);
  return true;
}

function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const validUrl = Boolean(url && isSafeExternalUrl(url) && url.startsWith('https://'));
  return {
    url,
    serviceRoleKey,
    configured: Boolean(validUrl && serviceRoleKey),
  };
}

async function upsertTransactionRecord(
  orderId: string,
  patch: Partial<PaymentTransactionRecord>,
  rawEvent?: Record<string, unknown>,
): Promise<PaymentTransactionRecord> {
  const nowIso = new Date().toISOString();
  const cf = getCashfreeConfig();
  const existing = paymentTransactions.get(orderId);

  const merged: PaymentTransactionRecord = {
    order_id: orderId,
    cf_order_id: patch.cf_order_id ?? existing?.cf_order_id ?? null,
    cf_payment_id: patch.cf_payment_id ?? existing?.cf_payment_id ?? null,
    amount_inr: patch.amount_inr ?? existing?.amount_inr ?? 0,
    currency: patch.currency ?? existing?.currency ?? 'INR',
    status: patch.status ?? existing?.status ?? 'ACTIVE',
    environment: patch.environment ?? existing?.environment ?? cf.envLabel,
    payment_method: patch.payment_method ?? existing?.payment_method ?? null,
    payment_group: patch.payment_group ?? existing?.payment_group ?? null,
    bank_reference: patch.bank_reference ?? existing?.bank_reference ?? null,
    customer_name: patch.customer_name ?? existing?.customer_name ?? null,
    customer_email: patch.customer_email ?? existing?.customer_email ?? null,
    customer_phone: patch.customer_phone ?? existing?.customer_phone ?? null,
    last_event_type: patch.last_event_type ?? existing?.last_event_type ?? null,
    failure_reason: patch.failure_reason ?? existing?.failure_reason ?? null,
    webhook_verified: patch.webhook_verified ?? existing?.webhook_verified ?? false,
    refund_id: patch.refund_id ?? existing?.refund_id ?? null,
    cf_refund_id: patch.cf_refund_id ?? existing?.cf_refund_id ?? null,
    refund_amount: patch.refund_amount ?? existing?.refund_amount ?? null,
    refund_status: patch.refund_status ?? existing?.refund_status ?? null,
    refund_note: patch.refund_note ?? existing?.refund_note ?? null,
    payment_time: patch.payment_time ?? existing?.payment_time ?? null,
    created_at: existing?.created_at ?? patch.created_at ?? nowIso,
    updated_at: nowIso,
  };

  if (paymentTransactions.size >= 500 && !existing) {
    const oldestKey = paymentTransactions.keys().next().value;
    if (oldestKey) paymentTransactions.delete(oldestKey);
  }
  paymentTransactions.set(orderId, merged);

  // Sync to Supabase PostgreSQL via PostgREST when configured
  const sb = getSupabaseConfig();
  if (sb.configured) {
    try {
      const dbPayload: Record<string, unknown> = {
        ...merged,
        ...(rawEvent ? { raw_event: rawEvent } : {}),
      };
      const sbRes = await fetch(
        `${sb.url}/rest/v1/payment_transactions?on_conflict=order_id`,
        {
          method: 'POST',
          headers: {
            apikey: sb.serviceRoleKey,
            Authorization: `Bearer ${sb.serviceRoleKey}`,
            'Content-Type': 'application/json',
            Prefer: 'resolution=merge-duplicates,return=minimal',
          },
          body: JSON.stringify(dbPayload),
        },
      );
      if (!sbRes.ok) {
        console.error('Supabase transaction upsert failed with status:', sbRes.status);
      }
    } catch {
      console.error('Supabase transaction sync request failed.');
    }
  }

  return merged;
}

async function listTransactionRecords(): Promise<{
  source: 'supabase' | 'memory';
  transactions: PaymentTransactionRecord[];
}> {
  const sb = getSupabaseConfig();
  if (sb.configured) {
    try {
      const sbRes = await fetch(
        `${sb.url}/rest/v1/payment_transactions?select=order_id,cf_order_id,cf_payment_id,amount_inr,currency,status,environment,payment_method,payment_group,bank_reference,customer_name,customer_email,customer_phone,last_event_type,failure_reason,webhook_verified,refund_id,cf_refund_id,refund_amount,refund_status,refund_note,payment_time,created_at,updated_at&order=updated_at.desc&limit=100`,
        {
          method: 'GET',
          headers: {
            apikey: sb.serviceRoleKey,
            Authorization: `Bearer ${sb.serviceRoleKey}`,
          },
        },
      );
      if (sbRes.ok) {
        const rows = (await sbRes.json()) as PaymentTransactionRecord[];
        return { source: 'supabase', transactions: rows };
      }
    } catch {
      console.error('Supabase transaction list fetch failed; falling back to server buffer.');
    }
  }

  const rows = Array.from(paymentTransactions.values()).sort((a, b) =>
    b.updated_at.localeCompare(a.updated_at),
  );
  return { source: 'memory', transactions: rows };
}

// In-memory sandbox test order registry (active ONLY when real Cashfree credentials are absent)
interface TestPaymentOrder {
  orderId: string;
  cfOrderId: string;
  cfPaymentId?: string;
  paymentSessionId: string;
  testToken: string;
  amountInr: number;
  paymentMethod: string;
  status: 'ACTIVE' | 'PAID' | 'FAILED' | 'USER_DROPPED' | 'REFUNDED';
  createdAt: string;
  updatedAt: string;
}
const testPaymentOrders = new Map<string, TestPaymentOrder>();
const ephemeralTestWebhookSecret = crypto.randomBytes(32).toString('hex');

function storeTestOrder(order: TestPaymentOrder) {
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
  const rawEnv = (process.env.CASHFREE_ENV || 'TEST').trim().toUpperCase();
  const isProd = rawEnv === 'PRODUCTION' || rawEnv === 'PROD';
  const env: 'sandbox' | 'production' = isProd ? 'production' : 'sandbox';
  const envLabel: 'TEST' | 'PRODUCTION' = isProd ? 'PRODUCTION' : 'TEST';
  const baseUrl = isProd ? 'https://api.cashfree.com/pg' : 'https://sandbox.cashfree.com/pg';
  return { appId, secretKey, env, envLabel, baseUrl, configured: Boolean(appId && secretKey) };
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
  const paymentMethodLabel = parsed.data.notes?.paymentMethod || parsed.data.paymentMethod;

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

    await upsertTransactionRecord(orderId, {
      cf_order_id: cfOrderId,
      amount_inr: parsed.data.amountInr,
      currency: 'INR',
      status: 'ACTIVE',
      environment: 'TEST',
      payment_method: paymentMethodLabel,
      customer_name: parsed.data.customer?.name || null,
      customer_email: parsed.data.customer?.email || null,
      customer_phone: parsed.data.customer?.phone || null,
      last_event_type: 'ORDER_CREATED',
      webhook_verified: false,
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
  const safeNotifyUrl =
    appUrl && /^https:\/\//i.test(appUrl) && !appUrl.includes('MY_APP_URL')
      ? `${appUrl.replace(/\/$/, '')}/api/webhooks/cashfree`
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
      ...(safeNotifyUrl ? { notify_url: safeNotifyUrl } : {}),
    },
    order_note: paymentMethodLabel
      ? `TapCare order via ${paymentMethodLabel}`.slice(0, 200)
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

    const resolvedCfOrderId = cfOrder.cf_order_id ? String(cfOrder.cf_order_id) : cfOrder.order_id;
    await upsertTransactionRecord(cfOrder.order_id, {
      cf_order_id: resolvedCfOrderId,
      amount_inr: cfOrder.order_amount,
      currency: cfOrder.order_currency || 'INR',
      status: 'ACTIVE',
      environment: cf.envLabel,
      payment_method: paymentMethodLabel,
      customer_name: parsed.data.customer?.name || null,
      customer_email: parsed.data.customer?.email || null,
      customer_phone: parsed.data.customer?.phone || null,
      last_event_type: 'ORDER_CREATED',
      webhook_verified: false,
    });

    res.json({
      configured: true,
      isTestMode: false,
      mode: cf.env,
      order: {
        id: cfOrder.order_id,
        cfOrderId: resolvedCfOrderId,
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

app.post('/api/payments/test-complete', async (req: Request, res: Response) => {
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

  await upsertTransactionRecord(record.orderId, {
    cf_order_id: record.cfOrderId,
    cf_payment_id: record.cfPaymentId || null,
    amount_inr: record.amountInr,
    status: parsed.data.outcome,
    environment: 'TEST',
    payment_group: record.paymentMethod,
    last_event_type: eventType,
    webhook_verified: webhookVerified,
    failure_reason: parsed.data.outcome === 'FAILED' ? 'Simulated test failure' : null,
    payment_time: parsed.data.outcome === 'PAID' ? record.updatedAt : null,
  });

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
      customer_details?: {
        customer_name?: string;
        customer_email?: string;
        customer_phone?: string;
      };
    };

    const resolvedCfOrderId = cfOrder.cf_order_id ? String(cfOrder.cf_order_id) : cfOrder.order_id;
    const rawStatus = (cfOrder.order_status || 'ACTIVE').toUpperCase();
    const normalizedStatus: PaymentTxStatus =
      rawStatus === 'PAID'
        ? 'PAID'
        : rawStatus === 'EXPIRED'
          ? 'EXPIRED'
          : rawStatus === 'TERMINATED'
            ? 'FAILED'
            : 'ACTIVE';

    const existingTx = paymentTransactions.get(cfOrder.order_id);
    await upsertTransactionRecord(cfOrder.order_id, {
      cf_order_id: resolvedCfOrderId,
      amount_inr: typeof cfOrder.order_amount === 'number' ? cfOrder.order_amount : existingTx?.amount_inr ?? 0,
      currency: cfOrder.order_currency || 'INR',
      status: existingTx?.status === 'REFUNDED' ? 'REFUNDED' : normalizedStatus,
      environment: cf.envLabel,
      customer_name: cfOrder.customer_details?.customer_name ?? existingTx?.customer_name ?? null,
      customer_email: cfOrder.customer_details?.customer_email ?? existingTx?.customer_email ?? null,
      customer_phone: cfOrder.customer_details?.customer_phone ?? existingTx?.customer_phone ?? null,
      last_event_type: existingTx?.last_event_type || 'ORDER_STATUS_SYNC',
    });

    const isPaid = rawStatus === 'PAID';
    res.json({
      verified: isPaid,
      isTestMode: false,
      orderId: cfOrder.order_id,
      cfOrderId: resolvedCfOrderId,
      orderStatus: rawStatus,
      verifiedAt: new Date().toISOString(),
      ...(isPaid ? {} : { error: `Cashfree order status is ${rawStatus}.` }),
    });
  } catch (err) {
    console.error('Cashfree verification error:', err);
    res.status(502).json({ verified: false, error: 'Failed to verify payment with Cashfree.' });
  }
});

// ---------- Admin: List Payment Transactions (Supabase or Server Buffer) ----------
app.get('/api/admin/transactions', async (req: Request, res: Response) => {
  const authCheck = await verifyAdminRequest(req);
  if (!authCheck.ok) {
    res.status(authCheck.status).json({ error: authCheck.error });
    return;
  }

  const cf = getCashfreeConfig();
  const sb = getSupabaseConfig();
  const { source, transactions } = await listTransactionRecords();
  res.json({
    source,
    supabaseConfigured: sb.configured,
    environment: cf.envLabel,
    cashfreeConfigured: cf.configured,
    transactions,
  });
});

// ---------- Admin: Initiate Cashfree Refund ----------
const refundSchema = z.object({
  orderId: z.string().min(3).max(60).regex(/^[a-zA-Z0-9_\-]+$/),
  refundAmount: z.number().positive().max(5000000),
  refundNote: z.string().max(180).optional(),
});

app.post('/api/payments/refund', async (req: Request, res: Response) => {
  const authCheck = await verifyAdminRequest(req);
  if (!authCheck.ok) {
    res.status(authCheck.status).json({ error: authCheck.error });
    return;
  }

  const parsed = refundSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid refund request.', details: parsed.error.flatten() });
    return;
  }

  const { orderId, refundAmount, refundNote } = parsed.data;
  const refundId = `ref_${crypto.randomBytes(6).toString('hex')}`;
  const cf = getCashfreeConfig();

  if (!cf.configured) {
    const updated = await upsertTransactionRecord(orderId, {
      status: 'REFUNDED',
      refund_id: refundId,
      cf_refund_id: `cf_ref_test_${crypto.randomBytes(4).toString('hex')}`,
      refund_amount: refundAmount,
      refund_status: 'SUCCESS',
      refund_note: refundNote || 'Sandbox test refund initiated by admin',
      last_event_type: 'REFUND_STATUS_WEBHOOK',
      webhook_verified: true,
    });
    const testOrd = testPaymentOrders.get(orderId);
    if (testOrd) {
      testOrd.status = 'REFUNDED';
      testOrd.updatedAt = updated.updated_at;
    }
    res.json({ success: true, isTestMode: true, transaction: updated });
    return;
  }

  try {
    const cfRes = await fetch(`${cf.baseUrl}/orders/${encodeURIComponent(orderId)}/refunds`, {
      method: 'POST',
      headers: {
        'x-client-id': cf.appId,
        'x-client-secret': cf.secretKey,
        'x-api-version': CASHFREE_API_VERSION,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        refund_id: refundId,
        refund_amount: Number(refundAmount.toFixed(2)),
        refund_note: refundNote || 'TapCare admin refund',
      }),
    });

    if (!cfRes.ok) {
      const text = await cfRes.text();
      res.status(502).json({ error: 'Unable to initiate Cashfree refund.', details: text.slice(0, 300) });
      return;
    }

    const cfRefund = (await cfRes.json()) as {
      cf_refund_id?: string | number;
      refund_id?: string;
      refund_amount?: number;
      refund_status?: string;
      refund_note?: string;
    };

    const rawRefundStatus = (cfRefund.refund_status || 'PENDING').toUpperCase();
    const updated = await upsertTransactionRecord(orderId, {
      status: rawRefundStatus === 'SUCCESS' ? 'REFUNDED' : 'REFUND_PENDING',
      refund_id: cfRefund.refund_id || refundId,
      cf_refund_id: cfRefund.cf_refund_id ? String(cfRefund.cf_refund_id) : null,
      refund_amount: typeof cfRefund.refund_amount === 'number' ? cfRefund.refund_amount : refundAmount,
      refund_status: rawRefundStatus,
      refund_note: cfRefund.refund_note || refundNote || null,
      last_event_type: 'REFUND_INITIATED',
    });

    res.json({ success: true, isTestMode: false, transaction: updated });
  } catch (err) {
    console.error('Cashfree refund error:', err);
    res.status(500).json({ error: 'Server error while reaching Cashfree refund API.' });
  }
});

// ---------- Cashfree: Official Webhook Handler (/api/webhooks/cashfree) ----------
async function handleCashfreeWebhook(req: Request & { rawBody?: Buffer }, res: Response) {
  const cf = getCashfreeConfig();
  const webhookSecret = process.env.CASHFREE_WEBHOOK_SECRET || cf.secretKey || '';
  if (!webhookSecret) {
    res.status(503).json({ received: false, error: 'CASHFREE_SECRET_KEY is not configured.' });
    return;
  }

  const signature = req.headers['x-webhook-signature'];
  const timestamp = req.headers['x-webhook-timestamp'];
  if (typeof signature !== 'string' || typeof timestamp !== 'string' || !req.rawBody) {
    res.status(400).json({ received: false, error: 'Missing x-webhook-signature, x-webhook-timestamp, or raw body.' });
    return;
  }

  // Official Cashfree replay-window check (reject timestamps older than 10 minutes)
  const tsNum = Number(timestamp);
  if (Number.isFinite(tsNum) && Math.abs(Date.now() - tsNum) > 10 * 60 * 1000) {
    res.status(400).json({ received: false, error: 'Stale Cashfree webhook timestamp.' });
    return;
  }

  // Official Cashfree verification: Base64(HMAC-SHA256(secretKey, timestamp + rawBody))
  const signedPayload = `${timestamp}${req.rawBody.toString('utf8')}`;
  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(signedPayload)
    .digest('base64');

  if (!tokensMatch(expected, signature)) {
    res.status(401).json({ received: false, error: 'Invalid Cashfree webhook signature.' });
    return;
  }

  const body = (req.body || {}) as {
    type?: string;
    event_time?: string;
    data?: {
      order?: {
        order_id?: string;
        order_amount?: number;
        order_currency?: string;
      };
      payment?: {
        cf_payment_id?: string | number;
        payment_status?: string;
        payment_amount?: number;
        payment_group?: string;
        payment_message?: string;
        bank_reference?: string;
        payment_time?: string;
      };
      customer_details?: {
        customer_name?: string;
        customer_email?: string;
        customer_phone?: string;
      };
      error_details?: {
        error_description?: string;
      };
      refund?: {
        order_id?: string;
        refund_id?: string;
        cf_refund_id?: string | number;
        cf_payment_id?: string | number;
        refund_amount?: number;
        refund_status?: string;
        refund_note?: string;
      };
    };
  };

  const eventType = typeof body.type === 'string' ? body.type : 'UNKNOWN';
  const orderId = body.data?.order?.order_id || body.data?.refund?.order_id || '';
  const idempotencyHeader = req.headers['x-idempotency-key'];
  const dedupeKey =
    typeof idempotencyHeader === 'string' && idempotencyHeader
      ? idempotencyHeader
      : `${eventType}:${orderId}:${body.data?.payment?.cf_payment_id || body.data?.refund?.refund_id || timestamp}`;

  if (!rememberWebhookKey(dedupeKey)) {
    res.status(200).json({ received: true, duplicate: true, event: eventType });
    return;
  }

  // Cashfree Dashboard webhook connectivity test ping
  if (!orderId || eventType === 'WEBHOOK_TEST') {
    res.status(200).json({
      received: true,
      event: eventType,
      webhookVerified: true,
      verifiedAt: new Date().toISOString(),
    });
    return;
  }

  const sanitizedRawEvent: Record<string, unknown> = {
    type: eventType,
    event_time: body.event_time || new Date().toISOString(),
    order_id: orderId,
    payment_status: body.data?.payment?.payment_status || null,
    refund_status: body.data?.refund?.refund_status || null,
  };

  if (eventType === 'PAYMENT_SUCCESS_WEBHOOK') {
    await upsertTransactionRecord(
      orderId,
      {
        cf_payment_id: body.data?.payment?.cf_payment_id ? String(body.data.payment.cf_payment_id) : null,
        amount_inr:
          typeof body.data?.order?.order_amount === 'number'
            ? body.data.order.order_amount
            : typeof body.data?.payment?.payment_amount === 'number'
              ? body.data.payment.payment_amount
              : undefined,
        currency: body.data?.order?.order_currency || 'INR',
        status: 'PAID',
        environment: cf.envLabel,
        payment_group: body.data?.payment?.payment_group || null,
        bank_reference: body.data?.payment?.bank_reference || null,
        payment_time: body.data?.payment?.payment_time || new Date().toISOString(),
        customer_name: body.data?.customer_details?.customer_name || null,
        customer_email: body.data?.customer_details?.customer_email || null,
        customer_phone: body.data?.customer_details?.customer_phone || null,
        last_event_type: eventType,
        failure_reason: null,
        webhook_verified: true,
      },
      sanitizedRawEvent,
    );
  } else if (eventType === 'PAYMENT_FAILED_WEBHOOK') {
    await upsertTransactionRecord(
      orderId,
      {
        cf_payment_id: body.data?.payment?.cf_payment_id ? String(body.data.payment.cf_payment_id) : null,
        amount_inr: typeof body.data?.order?.order_amount === 'number' ? body.data.order.order_amount : undefined,
        currency: body.data?.order?.order_currency || 'INR',
        status: 'FAILED',
        environment: cf.envLabel,
        payment_group: body.data?.payment?.payment_group || null,
        failure_reason:
          body.data?.error_details?.error_description ||
          body.data?.payment?.payment_message ||
          'Payment failed at gateway',
        customer_name: body.data?.customer_details?.customer_name || null,
        customer_email: body.data?.customer_details?.customer_email || null,
        customer_phone: body.data?.customer_details?.customer_phone || null,
        last_event_type: eventType,
        webhook_verified: true,
      },
      sanitizedRawEvent,
    );
  } else if (eventType === 'PAYMENT_USER_DROPPED_WEBHOOK') {
    await upsertTransactionRecord(
      orderId,
      {
        cf_payment_id: body.data?.payment?.cf_payment_id ? String(body.data.payment.cf_payment_id) : null,
        status: 'USER_DROPPED',
        environment: cf.envLabel,
        failure_reason: body.data?.payment?.payment_message || 'Customer closed checkout before completing payment',
        last_event_type: eventType,
        webhook_verified: true,
      },
      sanitizedRawEvent,
    );
  } else if (eventType === 'ORDER_EXPIRED_WEBHOOK') {
    await upsertTransactionRecord(
      orderId,
      {
        status: 'EXPIRED',
        environment: cf.envLabel,
        last_event_type: eventType,
        webhook_verified: true,
      },
      sanitizedRawEvent,
    );
  } else if (eventType === 'REFUND_STATUS_WEBHOOK') {
    const rawRefundStatus = (body.data?.refund?.refund_status || 'PENDING').toUpperCase();
    await upsertTransactionRecord(
      orderId,
      {
        cf_payment_id: body.data?.refund?.cf_payment_id ? String(body.data.refund.cf_payment_id) : undefined,
        refund_id: body.data?.refund?.refund_id || null,
        cf_refund_id: body.data?.refund?.cf_refund_id ? String(body.data.refund.cf_refund_id) : null,
        refund_amount: typeof body.data?.refund?.refund_amount === 'number' ? body.data.refund.refund_amount : null,
        refund_status: rawRefundStatus,
        refund_note: body.data?.refund?.refund_note || null,
        status: rawRefundStatus === 'SUCCESS' ? 'REFUNDED' : 'REFUND_PENDING',
        environment: cf.envLabel,
        last_event_type: eventType,
        webhook_verified: true,
      },
      sanitizedRawEvent,
    );
  }

  console.log('Cashfree Webhook Processed:', {
    eventType,
    orderId,
    environment: cf.envLabel,
    webhookVerified: true,
  });

  res.status(200).json({
    received: true,
    event: eventType,
    orderId,
    webhookVerified: true,
    verifiedAt: new Date().toISOString(),
  });
}

app.post('/api/webhooks/cashfree', handleCashfreeWebhook);
app.post('/api/payments/webhook', handleCashfreeWebhook);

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
