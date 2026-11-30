import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import {
  validateAndNormalizeBooking,
  AUTHORITATIVE_PAYMENT_STATUS,
} from '../lib/bookingSchema.js';
import {
  buildBookingNotificationHtml,
  buildBookingNotificationText,
} from '../lib/bookingEmail.js';
import { handleNotifyBooking } from '../lib/notifyHandler.js';
import { clearDevSecurityStores } from '../lib/security.js';

function createValidBody(overrides = {}) {
  return {
    stayLocationId: 'wayanad',
    resortName: 'Wayanad',
    customerName: 'Amina Rahman',
    customerPhone: '+91 98765 43210',
    checkIn: '2026-12-10',
    checkOut: '2026-12-13',
    adults: 2,
    childrenCount: 1,
    childAges: [7],
    idempotencyKey: 'idemp-test-12345678',
    turnstileToken: 'valid-turnstile-token',
    ...overrides,
  };
}

function createMockRes() {
  const headers = {};
  return {
    statusCode: 200,
    body: null,
    headers,
    setHeader(k, v) {
      headers[k.toLowerCase()] = v;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

function createMockReq({
  method = 'POST',
  headers = {},
  body = undefined,
  rawBody = undefined,
  ip = '203.0.113.10',
} = {}) {
  const normalizedHeaders = {
    'content-type': 'application/json',
    origin: 'https://parkway.vercel.app',
    ...headers,
  };

  if (rawBody !== undefined) {
    const stream = Readable.from([Buffer.from(rawBody, 'utf8')]);
    stream.method = method;
    stream.headers = normalizedHeaders;
    stream.socket = { remoteAddress: ip };
    return stream;
  }

  return {
    method,
    headers: normalizedHeaders,
    body,
    socket: { remoteAddress: ip },
  };
}

function createProdEnv(overrides = {}) {
  return {
    NODE_ENV: 'production',
    VERCEL: '1',
    RESEND_API_KEY: 're_test_mock_key_12345',
    ADMIN_EMAIL: 'admin@gmail.com',
    EMAIL_FROM: 'Parkway Holidays <bookings@example.com>',
    ALLOWED_ORIGINS: 'https://parkway.vercel.app',
    UPSTASH_REDIS_REST_URL: 'https://mock.upstash.io',
    UPSTASH_REDIS_REST_TOKEN: 'mock_token',
    TURNSTILE_SECRET_KEY: 'mock_turnstile_secret',
    TURNSTILE_EXPECTED_HOSTNAME: 'parkway.vercel.app',
    ...overrides,
  };
}

function createMockDeps({
  rateAllow = true,
  turnstileOk = true,
  turnstileHostname = 'parkway.vercel.app',
  resendError = null,
} = {}) {
  const sentEmails = [];
  const redisKeys = new Set();

  return {
    sentEmails,
    redisKeys,
    ratelimit: {
      async limit() {
        return { success: rateAllow };
      },
    },
    redis: {
      async set(key, _val, opts) {
        if (opts?.nx && redisKeys.has(key)) return null;
        redisKeys.add(key);
        return 'OK';
      },
      async del(key) {
        redisKeys.delete(key);
        return 1;
      },
    },
    fetchImpl: async () => ({
      ok: true,
      async json() {
        return {
          success: turnstileOk,
          hostname: turnstileHostname,
          action: 'booking_inquiry',
        };
      },
    }),
    resendClient: {
      emails: {
        async send(payload) {
          if (resendError) return { data: null, error: resendError };
          sentEmails.push(payload);
          return { data: { id: 'email_mock_123' }, error: null };
        },
      },
    },
  };
}

// ============================================================================
// 1. VALIDATION TESTS
// ============================================================================

test('Validation: rejects missing required fields', () => {
  assert.throws(() => validateAndNormalizeBooking({}), { statusCode: 400 });
});

test('Validation: rejects invalid phone numbers', () => {
  assert.throws(
    () => validateAndNormalizeBooking(createValidBody({ customerPhone: 'abc-not-phone' })),
    { statusCode: 400 }
  );
  assert.throws(
    () => validateAndNormalizeBooking(createValidBody({ customerPhone: '123' })),
    { statusCode: 400 }
  );
});

test('Validation: rejects invalid or impossible calendar dates', () => {
  assert.throws(
    () => validateAndNormalizeBooking(createValidBody({ checkIn: '2026-02-31' })),
    { statusCode: 400 }
  );
  assert.throws(
    () => validateAndNormalizeBooking(createValidBody({ checkOut: 'invalid-date' })),
    { statusCode: 400 }
  );
});

test('Validation: rejects checkout before or equal to check-in', () => {
  assert.throws(
    () =>
      validateAndNormalizeBooking(
        createValidBody({ checkIn: '2026-12-10', checkOut: '2026-12-09' })
      ),
    { statusCode: 400 }
  );
  assert.throws(
    () =>
      validateAndNormalizeBooking(
        createValidBody({ checkIn: '2026-12-10', checkOut: '2026-12-10' })
      ),
    { statusCode: 400 }
  );
});

test('Validation: rejects negative and excessive guest counts', () => {
  assert.throws(
    () => validateAndNormalizeBooking(createValidBody({ adults: 0 })),
    { statusCode: 400 }
  );
  assert.throws(
    () => validateAndNormalizeBooking(createValidBody({ adults: 11 })),
    { statusCode: 400 }
  );
  assert.throws(
    () => validateAndNormalizeBooking(createValidBody({ childrenCount: -1, childAges: [] })),
    { statusCode: 400 }
  );
  assert.throws(
    () =>
      validateAndNormalizeBooking(
        createValidBody({ childrenCount: 9, childAges: [1, 2, 3, 4, 5, 6, 7, 8, 9] })
      ),
    { statusCode: 400 }
  );
});

test('Validation: rejects invalid child ages and mismatched childAges length', () => {
  assert.throws(
    () => validateAndNormalizeBooking(createValidBody({ childrenCount: 1, childAges: [13] })),
    { statusCode: 400 }
  );
  assert.throws(
    () => validateAndNormalizeBooking(createValidBody({ childrenCount: 2, childAges: [5] })),
    { statusCode: 400 }
  );
});

test('Validation: rejects unexpected properties including forged paymentStatus & totalAmount', () => {
  assert.throws(
    () =>
      validateAndNormalizeBooking(
        createValidBody({ paymentStatus: 'PAID', totalAmount: '$1' })
      ),
    { statusCode: 400 }
  );
  assert.throws(
    () => validateAndNormalizeBooking(createValidBody({ to: 'attacker@evil.com' })),
    { statusCode: 400 }
  );
});

test('Validation: rejects oversized strings and CR/LF injection attempts', () => {
  assert.throws(
    () =>
      validateAndNormalizeBooking(createValidBody({ customerName: 'A'.repeat(101) })),
    { statusCode: 400 }
  );
  assert.throws(
    () =>
      validateAndNormalizeBooking(
        createValidBody({ customerName: 'Rufaid\r\nBcc: evil@attacker.com' })
      ),
    { statusCode: 400 }
  );
});

// ============================================================================
// 2. API SECURITY TESTS
// ============================================================================

test('API Security: rejects non-POST requests with 405', async () => {
  const req = createMockReq({ method: 'GET' });
  const res = createMockRes();
  await handleNotifyBooking(req, res, createProdEnv(), createMockDeps());
  assert.equal(res.statusCode, 405);
  assert.equal(res.headers.allow, 'POST');
});

test('API Security: rejects unsupported Content-Type with 415', async () => {
  const req = createMockReq({ headers: { 'content-type': 'text/plain' }, body: {} });
  const res = createMockRes();
  await handleNotifyBooking(req, res, createProdEnv(), createMockDeps());
  assert.equal(res.statusCode, 415);
});

test('API Security: rejects malformed JSON with 400', async () => {
  const req = createMockReq({ rawBody: '{bad-json' });
  const res = createMockRes();
  await handleNotifyBooking(req, res, createProdEnv(), createMockDeps());
  assert.equal(res.statusCode, 400);
});

test('API Security: rejects oversized request (> 16 KB) with 413', async () => {
  const req = createMockReq({
    body: createValidBody({ customerName: 'X'.repeat(20000) }),
  });
  const res = createMockRes();
  await handleNotifyBooking(req, res, createProdEnv(), createMockDeps());
  assert.equal(res.statusCode, 413);
});

test('API Security: rejects unauthorized Origin and missing Origin in production', async () => {
  const reqBad = createMockReq({
    headers: { origin: 'https://evil.example' },
    body: createValidBody(),
  });
  const resBad = createMockRes();
  await handleNotifyBooking(reqBad, resBad, createProdEnv(), createMockDeps());
  assert.equal(resBad.statusCode, 403);

  const reqMissing = createMockReq({
    headers: { origin: '' },
    body: createValidBody(),
  });
  const resMissing = createMockRes();
  await handleNotifyBooking(reqMissing, resMissing, createProdEnv(), createMockDeps());
  assert.equal(resMissing.statusCode, 403);
});

test('API Security: rejects missing or invalid Turnstile CAPTCHA token', async () => {
  const reqMissing = createMockReq({ body: createValidBody({ turnstileToken: '' }) });
  const resMissing = createMockRes();
  await handleNotifyBooking(reqMissing, resMissing, createProdEnv(), createMockDeps());
  assert.equal(resMissing.statusCode, 400);

  const reqInvalid = createMockReq({ body: createValidBody() });
  const resInvalid = createMockRes();
  await handleNotifyBooking(
    reqInvalid,
    resInvalid,
    createProdEnv(),
    createMockDeps({ turnstileOk: false })
  );
  assert.equal(resInvalid.statusCode, 403);

  const reqBadHost = createMockReq({ body: createValidBody() });
  const resBadHost = createMockRes();
  await handleNotifyBooking(
    reqBadHost,
    resBadHost,
    createProdEnv(),
    createMockDeps({ turnstileHostname: 'evil.example' })
  );
  assert.equal(resBadHost.statusCode, 403);
});

test('API Security: enforces rate limit (429) and fails closed in production without Redis', async () => {
  const reqLimit = createMockReq({ body: createValidBody() });
  const resLimit = createMockRes();
  await handleNotifyBooking(
    reqLimit,
    resLimit,
    createProdEnv(),
    createMockDeps({ rateAllow: false })
  );
  assert.equal(resLimit.statusCode, 429);

  // Fail closed when Redis env vars are missing in production
  const reqNoRedis = createMockReq({ body: createValidBody() });
  const resNoRedis = createMockRes();
  await handleNotifyBooking(
    reqNoRedis,
    resNoRedis,
    createProdEnv({ UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '' }),
    {}
  );
  assert.equal(resNoRedis.statusCode, 503);
});

test('API Security: deduplicates repeated submissions with same idempotencyKey', async () => {
  const deps = createMockDeps();
  const env = createProdEnv();

  const res1 = createMockRes();
  await handleNotifyBooking(
    createMockReq({ body: createValidBody({ idempotencyKey: 'same-key-999999' }) }),
    res1,
    env,
    deps
  );
  assert.equal(res1.statusCode, 200);
  assert.equal(res1.body.deduplicated, false);

  const res2 = createMockRes();
  await handleNotifyBooking(
    createMockReq({ body: createValidBody({ idempotencyKey: 'same-key-999999' }) }),
    res2,
    env,
    deps
  );
  assert.equal(res2.statusCode, 200);
  assert.equal(res2.body.deduplicated, true);
  assert.equal(deps.sentEmails.length, 1);
});

test('API Security: Resend failure returns 502, does not falsely report delivery, and releases lock', async () => {
  const deps = createMockDeps({ resendError: { name: 'provider_error', message: 'secret leak' } });
  const env = createProdEnv();

  const res = createMockRes();
  await handleNotifyBooking(
    createMockReq({ body: createValidBody({ idempotencyKey: 'retry-key-123456' }) }),
    res,
    env,
    deps
  );
  assert.equal(res.statusCode, 502);
  assert.equal(res.body.ok, false);
  assert.equal(res.body.error.includes('secret leak'), false);
  assert.equal(deps.redisKeys.size, 0);
});

test('API Security: missing server email config returns 503', async () => {
  const res = createMockRes();
  await handleNotifyBooking(
    createMockReq({ body: createValidBody() }),
    res,
    createProdEnv({ RESEND_API_KEY: '' }),
    createMockDeps()
  );
  assert.equal(res.statusCode, 503);
  assert.equal(res.body.ok, false);
});

// ============================================================================
// 3. FUNCTIONAL REGRESSION & EMAIL CONTENT TESTS
// ============================================================================

test('Functional: valid booking sends to ADMIN_EMAIL only, escapes HTML, and forces unverified payment', async () => {
  clearDevSecurityStores();
  const deps = createMockDeps();
  const env = createProdEnv();

  const res = createMockRes();
  await handleNotifyBooking(
    createMockReq({
      body: createValidBody({
        stayLocationId: 'others',
        resortName: 'Coorg <script>alert(1)</script>',
      }),
    }),
    res,
    env,
    deps
  );

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.paymentStatus, AUTHORITATIVE_PAYMENT_STATUS);
  assert.match(res.body.bookingRef, /^PKW-[A-Z0-9]{8}$/);

  assert.equal(deps.sentEmails.length, 1);
  const sent = deps.sentEmails[0];
  assert.deepEqual(sent.to, ['admin@gmail.com']);
  assert.equal(sent.html.includes('<script>'), false);
  assert.equal(sent.html.includes('&lt;script&gt;'), true);
  assert.equal(sent.html.includes(AUTHORITATIVE_PAYMENT_STATUS), true);
  assert.equal(sent.html.includes('3'), true); // 3 nights computed server-side

  const text = buildBookingNotificationText(
    validateAndNormalizeBooking(createValidBody())
  );
  assert.equal(text.includes('Number of Nights: 3'), true);
  assert.equal(text.includes(AUTHORITATIVE_PAYMENT_STATUS), true);

  const html = buildBookingNotificationHtml(
    validateAndNormalizeBooking(createValidBody())
  );
  assert.equal(html.includes('tel:+919876543210'), true);
});

