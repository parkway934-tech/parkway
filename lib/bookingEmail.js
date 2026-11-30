import { Resend } from 'resend';
import { stripCrLf, validateAndNormalizeBooking } from './bookingSchema.js';

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildBookingNotificationHtml(data) {
  const childAgesText =
    data.childrenCount > 0 && Array.isArray(data.childAges) && data.childAges.length > 0
      ? `${data.childrenCount} (Ages: ${data.childAges.map(escapeHtml).join(', ')})`
      : data.childrenCount > 0
        ? String(data.childrenCount)
        : 'None';

  const phoneHref = data.customerPhoneHref || '';
  const phoneCell = phoneHref
    ? `<a href="tel:${escapeHtml(phoneHref)}" style="color:#102418;text-decoration:underline;">${escapeHtml(data.customerPhone)}</a>`
    : escapeHtml(data.customerPhone);

  const rows = [
    ['Booking Reference', escapeHtml(data.bookingRef)],
    ['Customer Name', escapeHtml(data.customerName)],
    ['Customer Phone', phoneCell],
    ['Customer Email', data.customerEmail ? escapeHtml(data.customerEmail) : 'Not collected'],
    ['Resort / Location', escapeHtml(data.resortName)],
    ['Room Type', data.roomType ? escapeHtml(data.roomType) : 'To be assigned / Custom inquiry'],
    ['Check-In Date', escapeHtml(data.checkIn)],
    ['Check-Out Date', escapeHtml(data.checkOut)],
    ['Number of Nights', escapeHtml(data.nights)],
    [
      'Number of Guests',
      `${escapeHtml(data.totalGuests)} Total (${escapeHtml(data.adults)} ${data.adults === 1 ? 'Adult' : 'Adults'}, Children: ${childAgesText})`,
    ],
    ['Total Amount', escapeHtml(data.totalAmount)],
    ['Payment Status', escapeHtml(data.paymentStatus)],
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
    <title>New Booking Inquiry: ${escapeHtml(data.bookingRef)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#F2F0EA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#102418;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F2F0EA;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E4E0D5;">
            <tr>
              <td style="background-color:#102418;padding:28px 24px;text-align:left;">
                <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#E5BE73;font-weight:700;margin-bottom:6px;">
                  Parkway Holidays &bull; Admin Notification
                </div>
                <h1 style="margin:0;font-size:24px;line-height:1.25;color:#FFFFFF;font-weight:700;">
                  New Resort Booking Inquiry
                </h1>
                <p style="margin:8px 0 0 0;font-size:14px;color:#E4E0D5;">
                  Reference <strong style="color:#E5BE73;">${escapeHtml(data.bookingRef)}</strong> &mdash; ${escapeHtml(data.resortName)}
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
                Sent automatically from your Parkway Holidays booking platform. Delivered only to your configured admin Gmail address.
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
  const childAgesText =
    data.childrenCount > 0 && Array.isArray(data.childAges) && data.childAges.length > 0
      ? `${data.childrenCount} (Ages: ${data.childAges.join(', ')})`
      : String(data.childrenCount);

  return [
    `New Resort Booking Inquiry — Parkway Holidays`,
    `Booking Reference: ${data.bookingRef}`,
    `Customer Name: ${data.customerName}`,
    `Customer Phone: ${data.customerPhone}`,
    `Customer Email: ${data.customerEmail || 'Not collected'}`,
    `Resort / Location: ${data.resortName}`,
    `Room Type: ${data.roomType || 'To be assigned / Custom inquiry'}`,
    `Check-In: ${data.checkIn}`,
    `Check-Out: ${data.checkOut}`,
    `Number of Nights: ${data.nights}`,
    `Number of Guests: ${data.totalGuests} (Adults: ${data.adults}, Children: ${childAgesText})`,
    `Total Amount: ${data.totalAmount}`,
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
    `New Booking Inquiry ${validatedData.bookingRef} — ${validatedData.resortName} (${validatedData.customerName})`
  ).slice(0, 180);

  const html = buildBookingNotificationHtml(validatedData);
  const text = buildBookingNotificationText(validatedData);

  if (html.length > 32768 || text.length > 8192) {
    const err = new Error('Email payload exceeded safe size limit.');
    err.statusCode = 400;
    throw err;
  }

  const resend = deps.resendClient || new Resend(apiKey);
  const { data, error } = await resend.emails.send({
    from: emailFrom,
    to: [adminEmail],
    subject: safeSubject,
    html,
    text,
  });

  if (error) {
    console.error('[bookingEmail] Resend provider rejected email:', error.name || 'unknown_error');
    const err = new Error('Unable to deliver notification email at this time.');
    err.statusCode = 502;
    throw err;
  }

  return {
    ok: true,
    deduplicated: false,
    emailId: data?.id || null,
    bookingRef: validatedData.bookingRef,
    paymentStatus: validatedData.paymentStatus,
  };
}

export { validateAndNormalizeBooking };
