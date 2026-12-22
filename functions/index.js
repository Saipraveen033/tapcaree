const crypto = require('node:crypto');
const { onRequest } = require('firebase-functions/v2/https');

const ALLOWED_TYPES = new Set([
  'care_ai',
  'medicine_reminder',
  'doctor_portal',
  'doctor_appointment',
  'appointment',
  'smartwatch_notification',
  'emergency_alert',
  'patient_health_update',
  'general',
]);

function hasValidSecret(req) {
  const configured = process.env.NOTIFICATION_WEBHOOK_SECRET || '';
  if (!configured) return true;
  const header = req.headers['x-tapcare-webhook-secret'];
  const provided = Array.isArray(header) ? header[0] : header;
  if (!provided || typeof provided !== 'string') return false;
  const a = Buffer.from(configured);
  const b = Buffer.from(provided);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * TapCare HTTPS Notification Webhook (Firebase Cloud Functions v2).
 * Deploy: firebase deploy --only functions
 * Configure generated HTTPS URL as NOTIFICATION_WEBHOOK_URL in AI Studio Secrets.
 */
exports.notifications = onRequest(
  {
    region: 'asia-south1',
    cors: false,
  },
  (req, res) => {
    if (req.method !== 'POST') {
      return res.status(405).json({
        success: false,
        message: 'Method not allowed',
      });
    }

    if (!hasValidSecret(req)) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized webhook request',
      });
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const title = String(body.title || body.subject || '').trim().slice(0, 140);
    const message = String(body.message || '').trim().slice(0, 800);
    const userId = String(body.userId || body.recipient || '').trim().slice(0, 180);
    const rawType = String(body.type || body.category || 'general').trim().toLowerCase();
    const type = ALLOWED_TYPES.has(rawType) ? rawType : 'general';

    if (!title || !message) {
      return res.status(400).json({
        success: false,
        message: 'title (or subject) and message are required',
      });
    }

    const eventId = `ntf_${crypto.randomBytes(6).toString('hex')}`;
    const receivedAt = new Date().toISOString();

    console.log('TapCare Notification:', {
      eventId,
      title,
      type,
      hasUserId: Boolean(userId),
      receivedAt,
    });

    return res.status(200).json({
      success: true,
      eventId,
      type,
      receivedAt,
      message: 'Notification received successfully',
    });
  },
);
