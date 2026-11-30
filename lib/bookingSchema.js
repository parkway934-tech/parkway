import crypto from 'node:crypto';
import { z } from 'zod';

export const ALLOWED_RESORTS = {
  wayanad: 'Wayanad',
  kakkadampoyil: 'Kakkadampoyil',
  vagamon: 'Vagamon',
  munnar: 'Munnar',
};

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const PHONE_REGEX = /^[+\d\s()-]{7,20}$/;
const BOOKING_REF_REGEX = /^PKW-[A-Z0-9]{5,12}$/;
const IDEMPOTENCY_REGEX = /^[A-Za-z0-9_-]{8,64}$/;
const CRLF_REGEX = /[\r\n\u2028\u2029]/;

export function stripCrLf(value) {
  return String(value ?? '').replace(/[\r\n\u2028\u2029]+/g, ' ').trim();
}

export function sanitizeTelHref(phone) {
  return String(phone ?? '').replace(/[^\d+]/g, '');
}

export function isValidCalendarDate(dateStr) {
  if (!DATE_REGEX.test(dateStr)) return false;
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

const noCrLfString = (maxLen, label) =>
  z
    .string({ required_error: `${label} is required.` })
    .trim()
    .min(1, `${label} is required.`)
    .max(maxLen, `${label} must be at most ${maxLen} characters.`)
    .refine((v) => !CRLF_REGEX.test(v), `${label} contains invalid line break characters.`);

const rawBookingSchema = z
  .object({
    stayLocationId: z.enum(['wayanad', 'kakkadampoyil', 'vagamon', 'munnar', 'others']).optional(),
    resortName: noCrLfString(80, 'Resort name'),
    customerName: noCrLfString(100, 'Customer name'),
    customerPhone: z
      .string({ required_error: 'Customer phone is required.' })
      .trim()
      .refine((v) => PHONE_REGEX.test(v), 'Customer phone format is invalid.')
      .refine((v) => v.replace(/\D/g, '').length >= 7, 'Customer phone must contain at least 7 digits.'),
    customerEmail: z
      .string()
      .trim()
      .email('Customer email is invalid.')
      .max(120, 'Customer email must be at most 120 characters.')
      .nullable()
      .optional(),
    roomType: noCrLfString(80, 'Room type').nullable().optional(),
    checkIn: z
      .string({ required_error: 'Check-in date is required.' })
      .trim()
      .refine(isValidCalendarDate, 'Check-in date must be a valid YYYY-MM-DD date.'),
    checkOut: z
      .string({ required_error: 'Check-out date is required.' })
      .trim()
      .refine(isValidCalendarDate, 'Check-out date must be a valid YYYY-MM-DD date.'),
    adults: z.number().int().min(1, 'At least 1 adult is required.').max(10, 'Maximum 10 adults allowed.'),
    childrenCount: z.number().int().min(0).max(8, 'Maximum 8 children allowed.'),
    childAges: z
      .array(z.coerce.number().int().min(1, 'Child age must be 1–12.').max(12, 'Guests above 12 are counted as adults.'))
      .max(8),
    bookingRef: z
      .string()
      .trim()
      .refine((v) => BOOKING_REF_REGEX.test(v), 'Invalid booking reference format.')
      .optional(),
    idempotencyKey: z
      .string()
      .trim()
      .refine((v) => IDEMPOTENCY_REGEX.test(v), 'Invalid idempotency key.')
      .optional(),
    turnstileToken: z.string().trim().max(4096).optional(),
  })
  .strict();

export const AUTHORITATIVE_PAYMENT_STATUS = 'Booking Inquiry — Payment Not Verified';
export const AUTHORITATIVE_TOTAL_AMOUNT = 'Quote on Confirmation (No Online Payment Collected)';

export function validateAndNormalizeBooking(body) {
  const parsed = rawBookingSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    const field = firstIssue.path.length > 0 ? `${firstIssue.path.join('.')}: ` : '';
    const err = new Error(`${field}${firstIssue.message}`);
    err.statusCode = 400;
    throw err;
  }

  const data = parsed.data;

  // Validate resortName against allowed resorts unless stayLocationId === 'others'
  if (data.stayLocationId && data.stayLocationId !== 'others') {
    const expected = ALLOWED_RESORTS[data.stayLocationId];
    if (data.resortName !== expected) {
      const err = new Error('Resort name does not match selected stay location.');
      err.statusCode = 400;
      throw err;
    }
  } else if (!data.stayLocationId) {
    // When stayLocationId is omitted, require at least 2 chars
    if (data.resortName.length < 2) {
      const err = new Error('Resort name must be at least 2 characters.');
      err.statusCode = 400;
      throw err;
    }
  }

  // Validate checkOut strictly after checkIn and reasonable stay length
  const nights = computeNights(data.checkIn, data.checkOut);
  if (nights < 1) {
    const err = new Error('Check-out date must be strictly after check-in date.');
    err.statusCode = 400;
    throw err;
  }
  if (nights > 90) {
    const err = new Error('Stay duration cannot exceed 90 nights.');
    err.statusCode = 400;
    throw err;
  }

  // Validate childAges length matches childrenCount
  if (data.childAges.length !== data.childrenCount) {
    const err = new Error('Child ages count must match number of children.');
    err.statusCode = 400;
    throw err;
  }

  const bookingRef =
    data.bookingRef || `PKW-${crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase()}`;
  const idempotencyKey = data.idempotencyKey || bookingRef;

  return {
    bookingRef,
    idempotencyKey,
    customerName: stripCrLf(data.customerName),
    customerPhone: stripCrLf(data.customerPhone),
    customerPhoneHref: sanitizeTelHref(data.customerPhone),
    customerEmail: data.customerEmail ? stripCrLf(data.customerEmail) : null,
    resortName: stripCrLf(data.resortName),
    roomType: data.roomType ? stripCrLf(data.roomType) : null,
    checkIn: data.checkIn,
    checkOut: data.checkOut,
    nights,
    adults: data.adults,
    childrenCount: data.childrenCount,
    childAges: data.childAges,
    totalGuests: data.adults + data.childrenCount,
    totalAmount: AUTHORITATIVE_TOTAL_AMOUNT,
    paymentStatus: AUTHORITATIVE_PAYMENT_STATUS,
    turnstileToken: data.turnstileToken || '',
  };
}

