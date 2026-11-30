import { Redis } from '@upstash/redis';
import { Ratelimit } from '@upstash/ratelimit';

const DEFAULT_DEV_ORIGINS = ['http://localhost:5174', 'http://localhost:5173'];
const DEV_RATE_WINDOW_MS = 10 * 60 * 1000;
const DEV_RATE_MAX = 5;
const devRateStore = new Map();
const devIdempotencyStore = new Map();
const DEV_IDEMP_TTL_MS = 24 * 60 * 60 * 1000;

export function isProductionEnv(env = process.env) {
  return env.NODE_ENV === 'production' || env.VERCEL === '1';
}

export function getAllowedOrigins(env = process.env) {
  const raw = env.ALLOWED_ORIGINS;
  if (raw && raw.trim().length > 0) {
    return raw
      .split(',')
      .map((o) => o.trim().replace(/\/$/, ''))
      .filter(Boolean);
  }
  return isProductionEnv(env) ? [] : DEFAULT_DEV_ORIGINS;
}

/**
 * Origin policy:
 * - Browser requests with an Origin header must match ALLOWED_ORIGINS.
 * - In production, requests without an Origin header are rejected by default
 *   (unless ALLOW_NO_ORIGIN=true) to reduce direct automated script abuse.
 * - Origin checks are defense-in-depth only, never authentication.
 */
export function validateOrigin(req, env = process.env) {
  const allowed = getAllowedOrigins(env);
  const origin = req.headers?.origin ? String(req.headers.origin).replace(/\/$/, '') : '';

  if (origin) {
    if (!allowed.includes(origin)) {
      const err = new Error('Origin not allowed.');
      err.statusCode = 403;
      throw err;
    }
    return origin;
  }

  if (isProductionEnv(env) && env.ALLOW_NO_ORIGIN !== 'true') {
    const err = new Error('Origin header is required.');
    err.statusCode = 403;
    throw err;
  }

  return null;
}

/**
 * Extract client IP only from trusted platform headers on Vercel or the socket locally.
 * Never trusts arbitrary client-spoofable forwarding headers in untrusted environments.
 */
export function getTrustedClientIp(req, env = process.env) {
  if (env.VERCEL === '1') {
    const vercelForwarded = req.headers?.['x-vercel-forwarded-for'];
    if (typeof vercelForwarded === 'string' && vercelForwarded.trim()) {
      return vercelForwarded.split(',')[0].trim();
    }
    const realIp = req.headers?.['x-real-ip'];
    if (typeof realIp === 'string' && realIp.trim()) {
      return realIp.trim();
    }
  }

  return req.socket?.remoteAddress || req.ip || '127.0.0.1';
}

function createRedisClient(env = process.env) {
  if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) {
    return null;
  }
  return new Redis({
    url: env.UPSTASH_REDIS_REST_URL,
    token: env.UPSTASH_REDIS_REST_TOKEN,
  });
}

export async function checkRateLimit(ip, env = process.env, deps = {}) {
  const max = Number(env.RATE_LIMIT_MAX) || DEV_RATE_MAX;
  const windowStr = env.RATE_LIMIT_WINDOW || '10 m';

  if (deps.ratelimit) {
    const res = await deps.ratelimit.limit(`notify:${ip}`);
    if (!res.success) {
      const err = new Error('Too many booking requests. Please try again later.');
      err.statusCode = 429;
      throw err;
    }
    return;
  }

  const redis = deps.redis ?? createRedisClient(env);
  if (redis) {
    const ratelimit = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(max, windowStr),
      analytics: false,
      prefix: 'pkw:rl',
    });
    const res = await ratelimit.limit(`notify:${ip}`);
    if (!res.success) {
      const err = new Error('Too many booking requests. Please try again later.');
      err.statusCode = 429;
      throw err;
    }
    return;
  }

  if (isProductionEnv(env)) {
    const err = new Error('Service temporarily unavailable.');
    err.statusCode = 503;
    throw err;
  }

  // Explicit local-development fallback
  const now = Date.now();
  const timestamps = (devRateStore.get(ip) || []).filter((ts) => now - ts < DEV_RATE_WINDOW_MS);
  if (timestamps.length >= max) {
    devRateStore.set(ip, timestamps);
    const err = new Error('Too many booking requests. Please try again later.');
    err.statusCode = 429;
    throw err;
  }
  timestamps.push(now);
  devRateStore.set(ip, timestamps);
}

export async function acquireIdempotencyLock(key, env = process.env, deps = {}) {
  const redisKey = `pkw:idemp:${key}`;
  const redis = deps.redis ?? createRedisClient(env);

  if (redis) {
    const setResult = await redis.set(redisKey, '1', { nx: true, ex: 86400 });
    return setResult === 'OK' || setResult === true;
  }

  if (isProductionEnv(env)) {
    const err = new Error('Service temporarily unavailable.');
    err.statusCode = 503;
    throw err;
  }

  // Explicit local-development fallback
  const now = Date.now();
  for (const [k, exp] of devIdempotencyStore.entries()) {
    if (now > exp) devIdempotencyStore.delete(k);
  }
  if (devIdempotencyStore.has(redisKey)) {
    return false;
  }
  devIdempotencyStore.set(redisKey, now + DEV_IDEMP_TTL_MS);
  return true;
}

export async function releaseIdempotencyLock(key, env = process.env, deps = {}) {
  const redisKey = `pkw:idemp:${key}`;
  const redis = deps.redis ?? createRedisClient(env);
  if (redis) {
    await redis.del(redisKey);
    return;
  }
  devIdempotencyStore.delete(redisKey);
}

export async function verifyTurnstileToken(token, ip, env = process.env, deps = {}) {
  const secret = env.TURNSTILE_SECRET_KEY;

  if (!secret) {
    if (!isProductionEnv(env) && env.ALLOW_DEV_TURNSTILE_BYPASS === 'true') {
      return { skipped: true };
    }
    const err = new Error('CAPTCHA verification is not configured on the server.');
    err.statusCode = 503;
    throw err;
  }

  if (!token || typeof token !== 'string' || token.trim().length === 0) {
    const err = new Error('Please complete the verification challenge.');
    err.statusCode = 400;
    throw err;
  }

  const fetchFn = deps.fetchImpl || fetch;
  const form = new URLSearchParams({
    secret,
    response: token.trim(),
    remoteip: ip,
  });

  let response;
  try {
    response = await fetchFn('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    const err = new Error('Verification service timed out. Please try again.');
    err.statusCode = 502;
    throw err;
  }

  if (!response.ok) {
    const err = new Error('Verification service unavailable.');
    err.statusCode = 502;
    throw err;
  }

  const data = await response.json().catch(() => ({}));
  if (!data.success) {
    const err = new Error('Verification challenge failed or expired. Please retry.');
    err.statusCode = 403;
    throw err;
  }

  if (env.TURNSTILE_EXPECTED_HOSTNAME && data.hostname && data.hostname !== env.TURNSTILE_EXPECTED_HOSTNAME) {
    const err = new Error('Verification hostname mismatch.');
    err.statusCode = 403;
    throw err;
  }

  if (data.action && data.action !== 'booking_inquiry') {
    const err = new Error('Verification action mismatch.');
    err.statusCode = 403;
    throw err;
  }

  return { success: true };
}

export function clearDevSecurityStores() {
  devRateStore.clear();
  devIdempotencyStore.clear();
}

