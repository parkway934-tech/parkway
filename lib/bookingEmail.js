import { Resend } from 'resend';

export const AUTHORITATIVE_PAYMENT_STATUS = 'Booking Inquiry — Payment Not Verified';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const PHONE_REGEX = /^[+\d\s()-]{7,20}$/;

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function stripCrLf(value) {
  return String(value ?? '').replace(/[\r\n\u2028\u2029]+/g, ' ').trim();
}

export function sanitizeTelHref(phone) {
  return String(phone ?? '').replace(/[^\d+]/g, '');
}

export function isValidCalendarDate(dateStr) {
  if (typeof dateStr !== 'string' || !DATE_REGEX.test(dateStr)) return false;
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function computeNights(checkIn, checkOut) {
  const [y1, m1, d1] = checkIn.split('-').map(Number);
  const [y2, m2, d2] = checkOut.split('-').map(Number);
  const start = Date.UTC(y1, m1 - 1, d1);
  const end = Date.UTC(y2, m2 - 1, d2);
  return Math.round((end - start) / (1000 * 60 * 60 * 24));
}

function badRequest(message) {
  const err = new Error(message);
  err.statusCode = 400;
  return err;
}

export function validateAndNormalizeBooking(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw badRequest('Request body must be a JSON object.');
  }

  const customerName = stripCrLf(body.customerName);
  if (!customerName || customerName.length > 100) {
    throw badRequest('Customer name is required (max 100 characters).');
  }

  const customerPhone = stripCrLf(body.customerPhone);
  if (!PHONE_REGEX.test(customerPhone) || customerPhone.replace(/\D/g, '').length < 7) {
    throw badRequest('A valid customer phone number is required.');
  }

  const resortName = stripCrLf(body.resortName);
  if (!resortName || resortName.length < 2 || resortName.length > 80) {
    throw badRequest('Stay location is required (2–80 characters).');
  }

  const checkIn = typeof body.checkIn === 'string' ? body.checkIn.trim() : '';
  const checkOut = typeof body.checkOut === 'string' ? body.checkOut.trim() : '';
  if (!isValidCalendarDate(checkIn) || !isValidCalendarDate(checkOut)) {
    throw badRequest('Valid check-in and check-out dates (YYYY-MM-DD) are required.');
  }

  const nights = computeNights(checkIn, checkOut);
  if (nights < 1) {
    throw badRequest('Check-out date must be after check-in date.');
  }
  if (nights > 90) {
    throw badRequest('Stay duration cannot exceed 90 nights.');
  }

  const adults = Number(body.adults);
  if (!Number.isInteger(adults) || adults < 1 || adults > 10) {
    throw badRequest('Number of adults must be between 1 and 10.');
  }

  const childrenCount = body.childrenCount === undefined ? 0 : Number(body.childrenCount);
  if (!Number.isInteger(childrenCount) || childrenCount < 0 || childrenCount > 8) {
    throw badRequest('Number of children must be between 0 and 8.');
  }

  const rawAges = Array.isArray(body.childAges) ? body.childAges : [];
  if (rawAges.length !== childrenCount) {
    throw badRequest('Child ages must match the number of children.');
  }

  const childAges = rawAges.map((a) => {
    const age = Number(a);
    if (!Number.isInteger(age) || age < 1 || age > 12) {
      throw badRequest('Each child age must be between 1 and 12.');
    }
    return age;
  });

  return {
    customerName,
    customerPhone,
    customerPhoneHref: sanitizeTelHref(customerPhone),
    resortName,
    checkIn,
    checkOut,
    nights,
    adults,
    childrenCount,
    childAges,
    // Never trust client-submitted paymentStatus
    paymentStatus: AUTHORITATIVE_PAYMENT_STATUS,
  };
}

export function buildBookingNotificationHtml(data) {
  const childText =
    data.childrenCount > 0 && Array.isArray(data.childAges) && data.childAges.length > 0
      ? `${data.childrenCount} (Ages: ${data.childAges.map(escapeHtml).join(', ')})`
      : data.childrenCount > 0
        ? String(data.childrenCount)
        : 'None';

  const phoneHref = data.customerPhoneHref || '';
  const phoneCell = phoneHref
    ? `<a href="tel:${escapeHtml(phoneHref)}" style="color:#111110;text-decoration:underline;">${escapeHtml(data.customerPhone)}</a>`
    : escapeHtml(data.customerPhone);

  const rows = [
    ['Name', escapeHtml(data.customerName)],
    ['Phone No.', phoneCell],
    ['Stay Location', escapeHtml(data.resortName)],
    ['Check-In', escapeHtml(data.checkIn)],
    ['Check-Out', escapeHtml(data.checkOut)],
    ['Nights', `${escapeHtml(data.nights)} ${data.nights === 1 ? 'Night' : 'Nights'}`],
    ['Adults', escapeHtml(data.adults)],
    ['Children', childText],
    ['Payment Status', escapeHtml(data.paymentStatus)],
  ];

  const rowsHtml = rows
    .map(
      ([label, value], index) => `
      <tr style="background-color:${index % 2 === 0 ? '#FAF9F6' : '#FFFFFF'};">
        <td style="padding:12px 16px;font-size:13px;font-weight:600;color:#475569;border-bottom:1px solid #E4E0D5;width:38%;vertical-align:top;">
          ${label}
        </td>
        <td style="padding:12px 16px;font-size:14px;font-weight:500;color:#111110;border-bottom:1px solid #E4E0D5;vertical-align:top;">
          ${value}
        </td>
      </tr>`
    )
    .join('');

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1.0" />
    <title>New Booking Inquiry — ${escapeHtml(data.resortName)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#F2F0EA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111110;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F2F0EA;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E4E0D5;">
            <tr>
              <td style="background-color:#111110;padding:28px 24px;text-align:left;">
                <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#E5BE73;font-weight:700;margin-bottom:6px;">
                  Parkway Holidays
                </div>
                <h1 style="margin:0;font-size:24px;line-height:1.25;color:#FFFFFF;font-weight:700;">
                  New Resort Booking Inquiry
                </h1>
                <p style="margin:8px 0 0 0;font-size:14px;color:#E4E0D5;">
                  ${escapeHtml(data.resortName)} &mdash; ${escapeHtml(data.customerName)}
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:24px;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #E4E0D5;border-radius:10px;overflow:hidden;border-collapse:collapse;">
                  ${rowsHtml}
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:0 24px 24px 24px;font-size:12px;line-height:1.5;color:#64748B;">
                Sent automatically from your Parkway Holidays booking platform.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function buildBookingNotificationText(data) {
  const childText =
    data.childrenCount > 0 && Array.isArray(data.childAges) && data.childAges.length > 0
      ? `${data.childrenCount} (Ages: ${data.childAges.join(', ')})`
      : data.childrenCount > 0
        ? String(data.childrenCount)
        : 'None';

  return [
    `New Resort Booking Inquiry — Parkway Holidays`,
    `Name: ${data.customerName}`,
    `Phone No.: ${data.customerPhone}`,
    `Stay Location: ${data.resortName}`,
    `Check-In: ${data.checkIn}`,
    `Check-Out: ${data.checkOut}`,
    `Nights: ${data.nights}`,
    `Adults: ${data.adults}`,
    `Children: ${childText}`,
    `Payment Status: ${data.paymentStatus}`,
  ].join('\n');
}

export async function sendBookingEmail(validatedData, env = process.env, deps = {}) {
  const apiKey = env.RESEND_API_KEY;
  const adminEmail = env.ADMIN_EMAIL;
  const emailFrom = env.EMAIL_FROM || 'Parkway Holidays <onboarding@resend.dev>';

  if (!apiKey || !adminEmail) {
    console.error('[bookingEmail] Missing server email configuration.');
    const err = new Error('Notification service is temporarily unavailable.');
    err.statusCode = 503;
    throw err;
  }

  const safeSubject = stripCrLf(
    `New Booking Inquiry — ${validatedData.resortName} (${validatedData.customerName})`
  ).slice(0, 180);

  const html = buildBookingNotificationHtml(validatedData);
  const text = buildBookingNotificationText(validatedData);

  const resend = deps.resendClient || new Resend(apiKey);
  const { error } = await resend.emails.send({
    from: emailFrom,
    to: [adminEmail],
    subject: safeSubject,
    html,
    text,
  });

  if (error) {
    console.error('[bookingEmail] Resend error:', error.name || 'unknown_error');
    const err = new Error('Unable to deliver notification email at this time.');
    err.statusCode = 502;
    throw err;
  }

  return {
    ok: true,
    paymentStatus: validatedData.paymentStatus,
  };
}
