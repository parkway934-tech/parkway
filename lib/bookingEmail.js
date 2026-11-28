import { Resend } from 'resend';

const DEDUP_TTL_MS = 15 * 60 * 1000;
const recentBookings = new Map();

function pruneExpiredRefs(now) {
  for (const [ref, timestamp] of recentBookings.entries()) {
    if (now - timestamp > DEDUP_TTL_MS) {
      recentBookings.delete(ref);
    }
  }
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function validateBookingPayload(body) {
  if (!body || typeof body !== 'object') {
    return 'Request body must be a JSON object.';
  }

  const required = [
    ['bookingRef', 'Booking reference'],
    ['customerName', 'Customer name'],
    ['customerPhone', 'Customer phone'],
    ['resortName', 'Resort name'],
    ['checkIn', 'Check-in date'],
    ['checkOut', 'Check-out date'],
  ];

  for (const [key, label] of required) {
    if (!body[key] || String(body[key]).trim() === '') {
      return `${label} (${key}) is required.`;
    }
  }

  return null;
}

export function buildBookingNotificationHtml(data) {
  const adults = Number(data.adults) || 0;
  const childrenCount = Number(data.childrenCount) || 0;
  const totalGuests = Number(data.totalGuests) || adults + childrenCount;
  const childAgesText =
    childrenCount > 0 && Array.isArray(data.childAges) && data.childAges.length > 0
      ? `${childrenCount} (Ages: ${data.childAges.map(escapeHtml).join(', ')})`
      : childrenCount > 0
        ? String(childrenCount)
        : 'None';

  const rows = [
    ['Booking Reference', escapeHtml(data.bookingRef)],
    ['Customer Name', escapeHtml(data.customerName)],
    [
      'Customer Phone',
      `<a href="tel:${escapeHtml(data.customerPhone)}" style="color:#102418;text-decoration:underline;">${escapeHtml(data.customerPhone)}</a>`,
    ],
    ['Customer Email', data.customerEmail ? escapeHtml(data.customerEmail) : 'Not collected'],
    ['Resort / Location', escapeHtml(data.resortName)],
    ['Room Type', data.roomType ? escapeHtml(data.roomType) : 'To be assigned / Custom inquiry'],
    ['Check-In Date', escapeHtml(data.checkIn)],
    ['Check-Out Date', escapeHtml(data.checkOut)],
    ['Number of Nights', escapeHtml(data.nights ?? '—')],
    [
      'Number of Guests',
      `${escapeHtml(totalGuests)} Total (${escapeHtml(adults)} ${adults === 1 ? 'Adult' : 'Adults'}, Children: ${childAgesText})`,
    ],
    ['Total Amount', data.totalAmount ? escapeHtml(data.totalAmount) : 'Quote on confirmation'],
    ['Payment Status', data.paymentStatus ? escapeHtml(data.paymentStatus) : 'Confirmed (Pay at Resort / Pending)'],
  ];

  const rowsHtml = rows
    .map(
      ([label, value], index) => `
      <tr style="background-color:${index % 2 === 0 ? '#FAF9F6' : '#FFFFFF'};">
        <td style="padding:12px 16px;font-size:13px;font-weight:600;color:#475569;border-bottom:1px solid #E4E0D5;width:40%;vertical-align:top;">
          ${label}
        </td>
        <td style="padding:12px 16px;font-size:14px;font-weight:500;color:#102418;border-bottom:1px solid #E4E0D5;vertical-align:top;">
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
    <title>New Booking: ${escapeHtml(data.bookingRef)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#F2F0EA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#102418;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F2F0EA;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E4E0D5;">
            <!-- Header -->
            <tr>
              <td style="background-color:#102418;padding:28px 24px;text-align:left;">
                <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#E5BE73;font-weight:700;margin-bottom:6px;">
                  Parkway Holidays &bull; Admin Notification
                </div>
                <h1 style="margin:0;font-size:24px;line-height:1.25;color:#FFFFFF;font-weight:700;">
                  New Resort Booking Confirmed
                </h1>
                <p style="margin:8px 0 0 0;font-size:14px;color:#E4E0D5;">
                  Reference <strong style="color:#E5BE73;">${escapeHtml(data.bookingRef)}</strong> &mdash; ${escapeHtml(data.resortName)}
                </p>
              </td>
            </tr>

            <!-- Details Table -->
            <tr>
              <td style="padding:24px;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #E4E0D5;border-radius:10px;overflow:hidden;border-collapse:collapse;">
                  ${rowsHtml}
                </table>
              </td>
            </tr>

            <!-- Footer -->
            <tr>
              <td style="padding:0 24px 24px 24px;font-size:12px;line-height:1.5;color:#64748B;">
                Sent automatically from your Parkway Holidays booking platform. This notification is delivered only to your configured admin Gmail address.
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
  const adults = Number(data.adults) || 0;
  const childrenCount = Number(data.childrenCount) || 0;
  const totalGuests = Number(data.totalGuests) || adults + childrenCount;
  const childAgesText =
    childrenCount > 0 && Array.isArray(data.childAges) && data.childAges.length > 0
      ? `${childrenCount} (Ages: ${data.childAges.join(', ')})`
      : String(childrenCount);

  return [
    `New Resort Booking — Parkway Holidays`,
    `Booking Reference: ${data.bookingRef}`,
    `Customer Name: ${data.customerName}`,
    `Customer Phone: ${data.customerPhone}`,
    `Customer Email: ${data.customerEmail || 'Not collected'}`,
    `Resort / Location: ${data.resortName}`,
    `Room Type: ${data.roomType || 'To be assigned / Custom inquiry'}`,
    `Check-In: ${data.checkIn}`,
    `Check-Out: ${data.checkOut}`,
    `Number of Nights: ${data.nights ?? '—'}`,
    `Number of Guests: ${totalGuests} (Adults: ${adults}, Children: ${childAgesText})`,
    `Total Amount: ${data.totalAmount || 'Quote on confirmation'}`,
    `Payment Status: ${data.paymentStatus || 'Confirmed (Pay at Resort / Pending)'}`,
  ].join('\n');
}

export async function sendBookingNotification(payload) {
  const validationError = validateBookingPayload(payload);
  if (validationError) {
    const err = new Error(validationError);
    err.statusCode = 400;
    throw err;
  }

  const apiKey = process.env.RESEND_API_KEY;
  const adminEmail = process.env.ADMIN_EMAIL;
  const emailFrom = process.env.EMAIL_FROM || 'Parkway Holidays <onboarding@resend.dev>';

  if (!apiKey || !adminEmail) {
    const err = new Error(
      'Server email configuration missing (RESEND_API_KEY and ADMIN_EMAIL are required).'
    );
    err.statusCode = 500;
    throw err;
  }

  const now = Date.now();
  pruneExpiredRefs(now);

  const refKey = String(payload.bookingRef).trim();
  if (recentBookings.has(refKey)) {
    return { ok: true, deduplicated: true, bookingRef: refKey };
  }

  const resend = new Resend(apiKey);
  const { data, error } = await resend.emails.send({
    from: emailFrom,
    to: [adminEmail],
    subject: `New Booking ${refKey} — ${payload.resortName} (${payload.customerName})`,
    html: buildBookingNotificationHtml(payload),
    text: buildBookingNotificationText(payload),
  });

  if (error) {
    const err = new Error(error.message || 'Resend API failed to send notification.');
    err.statusCode = 502;
    throw err;
  }

  recentBookings.set(refKey, now);
  return { ok: true, deduplicated: false, emailId: data?.id || null, bookingRef: refKey };
}
