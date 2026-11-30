import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import {
  validateAndNormalizeBooking,
  buildBookingNotificationHtml,
  buildBookingNotificationText,
  AUTHORITATIVE_PAYMENT_STATUS,
} from '../lib/bookingEmail.js';
import { handleNotifyBooking } from '../lib/notifyHandler.js';

function createValidBody(overrides = {}) {
  return {
    resortName: 'Wayanad',
    customerName: 'Amina Rahman',
    customerPhone: '+91 98765 43210',
    checkIn: '2026-12-10',
    checkOut: '2026-12-13',
    adults: 2,
    childrenCount: 1,
    childAges: [7],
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
} = {}) {
  const normalizedHeaders = {
    'content-type': 'application/json',
    ...headers,
  };

  if (rawBody !== undefined) {
    const stream = Readable.from([Buffer.from(rawBody, 'utf8')]);
    stream.method = method;
    stream.headers = normalizedHeaders;
    return stream;
  }

  return {
    method,
    headers: normalizedHeaders,
    body,
  };
}

function createEnv(overrides = {}) {
  return {
    RESEND_API_KEY: 're_test_mock_key_12345',
    ADMIN_EMAIL: 'admin@gmail.com',
    EMAIL_FROM: 'Parkway Holidays <bookings@example.com>',
    ...overrides,
  };
}

function createMockResend({ resendError = null } = {}) {
  const sentEmails = [];
  return {
    sentEmails,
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

test('Validation: rejects missing required fields', () => {
  assert.throws(() => validateAndNormalizeBooking({}), { statusCode: 400 });
});

test('Validation: rejects invalid phone numbers and impossible dates', () => {
  assert.throws(
    () => validateAndNormalizeBooking(createValidBody({ customerPhone: 'abc' })),
    { statusCode: 400 }
  );
  assert.throws(
    () => validateAndNormalizeBooking(createValidBody({ checkIn: '2026-02-31' })),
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

test('Validation: rejects invalid guest counts and child ages > 12', () => {
  assert.throws(
    () => validateAndNormalizeBooking(createValidBody({ adults: 0 })),
    { statusCode: 400 }
  );
  assert.throws(
    () => validateAndNormalizeBooking(createValidBody({ childrenCount: 1, childAges: [13] })),
    { statusCode: 400 }
  );
  assert.throws(
    () => validateAndNormalizeBooking(createValidBody({ childrenCount: 2, childAges: [5] })),
    { statusCode: 400 }
  );
});

test('Validation: ignores client-submitted paymentStatus and computes nights', () => {
  const normalized = validateAndNormalizeBooking(
    createValidBody({ paymentStatus: 'PAID IN FULL', totalAmount: '$1' })
  );
  assert.equal(normalized.nights, 3);
  assert.equal(normalized.paymentStatus, AUTHORITATIVE_PAYMENT_STATUS);
});

test('API: rejects non-POST, invalid Content-Type, malformed JSON, and > 16 KB body', async () => {
  const env = createEnv();

  const resMethod = createMockRes();
  await handleNotifyBooking(createMockReq({ method: 'GET' }), resMethod, env);
  assert.equal(resMethod.statusCode, 405);

  const resType = createMockRes();
  await handleNotifyBooking(
    createMockReq({ headers: { 'content-type': 'text/plain' }, body: {} }),
    resType,
    env
  );
  assert.equal(resType.statusCode, 415);

  const resJson = createMockRes();
  await handleNotifyBooking(createMockReq({ rawBody: '{bad-json' }), resJson, env);
  assert.equal(resJson.statusCode, 400);

  const resBig = createMockRes();
  await handleNotifyBooking(
    createMockReq({ body: createValidBody({ customerName: 'X'.repeat(20000) }) }),
    resBig,
    env
  );
  assert.equal(resBig.statusCode, 413);
});

test('API: returns 503 when server email env vars are missing, and 502 on Resend failure', async () => {
  const resNoEnv = createMockRes();
  await handleNotifyBooking(
    createMockReq({ body: createValidBody() }),
    resNoEnv,
    createEnv({ RESEND_API_KEY: '' }),
    createMockResend()
  );
  assert.equal(resNoEnv.statusCode, 503);

  const resFail = createMockRes();
  await handleNotifyBooking(
    createMockReq({ body: createValidBody() }),
    resFail,
    createEnv(),
    createMockResend({ resendError: { name: 'provider_error', message: 'internal detail' } })
  );
  assert.equal(resFail.statusCode, 502);
  assert.equal(resFail.body.ok, false);
  assert.equal(resFail.body.error.includes('internal detail'), false);
});

test('Functional: valid booking sends to ADMIN_EMAIL only, escapes HTML, and omits unnecessary fields', async () => {
  const { sentEmails, resendClient } = createMockResend();
  const res = createMockRes();

  await handleNotifyBooking(
    createMockReq({
      body: createValidBody({ resortName: 'Coorg <script>alert(1)</script>' }),
    }),
    res,
    createEnv(),
    { resendClient }
  );

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.paymentStatus, AUTHORITATIVE_PAYMENT_STATUS);
  assert.equal(res.body.bookingRef, undefined);
  assert.equal(res.body.emailId, undefined);

  assert.equal(sentEmails.length, 1);
  assert.deepEqual(sentEmails[0].to, ['admin@gmail.com']);
  assert.equal(sentEmails[0].html.includes('<script>'), false);
  assert.equal(sentEmails[0].html.includes('&lt;script&gt;'), true);
  assert.equal(sentEmails[0].html.includes('Not collected'), false);
  assert.equal(sentEmails[0].html.includes('Booking Reference'), false);

  const html = buildBookingNotificationHtml(validateAndNormalizeBooking(createValidBody()));
  const text = buildBookingNotificationText(validateAndNormalizeBooking(createValidBody()));
  assert.equal(html.includes('tel:+919876543210'), true);
  assert.equal(text.includes('Nights: 3'), true);
});
