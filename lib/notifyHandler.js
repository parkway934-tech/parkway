import { validateAndNormalizeBooking } from './bookingSchema.js';
import { sendBookingEmail } from './bookingEmail.js';
import {
  validateOrigin,
  getTrustedClientIp,
  checkRateLimit,
  verifyTurnstileToken,
  acquireIdempotencyLock,
  releaseIdempotencyLock,
} from './security.js';

export const MAX_BODY_BYTES = 16 * 1024; // 16 KB

async function parseJsonBody(req) {
  if (req.body !== undefined) {
    if (req.body === null || typeof req.body !== 'object' || Array.isArray(req.body)) {
      const err = new Error('Request body must be a JSON object.');
      err.statusCode = 400;
      throw err;
    }
    const serializedBytes = Buffer.byteLength(JSON.stringify(req.body), 'utf8');
    if (serializedBytes > MAX_BODY_BYTES) {
      const err = new Error('Request body exceeds 16 KB limit.');
      err.statusCode = 413;
      throw err;
    }
    return req.body;
  }

  // Fallback stream reader for serverless runtimes without pre-parsed body
  const chunks = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > MAX_BODY_BYTES) {
      const err = new Error('Request body exceeds 16 KB limit.');
      err.statusCode = 413;
      throw err;
    }
    chunks.push(buf);
  }

  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) {
    const err = new Error('Request body must be a JSON object.');
    err.statusCode = 400;
    throw err;
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      const err = new Error('Request body must be a JSON object.');
      err.statusCode = 400;
      throw err;
    }
    return parsed;
  } catch (e) {
    if (e.statusCode) throw e;
    const err = new Error('Malformed JSON payload.');
    err.statusCode = 400;
    throw err;
  }
}

export async function handleNotifyBooking(req, res, env = process.env, deps = {}) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed.' });
  }

  const contentType = String(req.headers?.['content-type'] || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    return res.status(415).json({ ok: false, error: 'Content-Type must be application/json.' });
  }

  const contentLength = Number(req.headers?.['content-length'] || 0);
  if (contentLength > MAX_BODY_BYTES) {
    return res.status(413).json({ ok: false, error: 'Request body exceeds 16 KB limit.' });
  }

  let acquiredLockKey = null;

  try {
    const allowedOrigin = validateOrigin(req, env);
    if (allowedOrigin) {
      res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
      res.setHeader('Vary', 'Origin');
    }

    const clientIp = getTrustedClientIp(req, env);
    await checkRateLimit(clientIp, env, deps);

    const body = await parseJsonBody(req);
    const validated = validateAndNormalizeBooking(body);

    await verifyTurnstileToken(validated.turnstileToken, clientIp, env, deps);

    const lockAcquired = await acquireIdempotencyLock(validated.idempotencyKey, env, deps);
    if (!lockAcquired) {
      return res.status(200).json({
        ok: true,
        deduplicated: true,
        bookingRef: validated.bookingRef,
        paymentStatus: validated.paymentStatus,
      });
    }
    acquiredLockKey = validated.idempotencyKey;

    const result = await sendBookingEmail(validated, env, deps);
    return res.status(200).json(result);
  } catch (err) {
    if (acquiredLockKey) {
      await releaseIdempotencyLock(acquiredLockKey, env, deps).catch(() => {});
    }
    const status = err.statusCode || 500;
    const safeMessage =
      status >= 500 && status !== 503 && status !== 502
        ? 'Internal server error.'
        : err.message || 'Request could not be processed.';

    return res.status(status).json({
      ok: false,
      error: safeMessage,
    });
  }
}

