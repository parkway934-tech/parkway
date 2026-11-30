import { useState, useMemo, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2,
  Calendar,
  Users,
  Baby,
  Phone,
  User,
  MapPin,
  Sparkles,
  ShieldCheck,
  Mail,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { STAY_LOCATIONS } from '../data/resorts';
import { RevealOnScroll } from './ScrollAnimations';

const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || '';

export default function BookingSection() {
  const today = new Date();
  const defaultIn = new Date(today);
  defaultIn.setDate(today.getDate() + 2);
  const defaultOut = new Date(today);
  defaultOut.setDate(today.getDate() + 4);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [checkIn, setCheckIn] = useState(defaultIn.toISOString().split('T')[0]);
  const [checkOut, setCheckOut] = useState(defaultOut.toISOString().split('T')[0]);
  const [adults, setAdults] = useState(2);
  const [childrenCount, setChildrenCount] = useState(0);
  const [childAges, setChildAges] = useState([]);
  const [locationId, setLocationId] = useState(STAY_LOCATIONS[0].id);
  const [customLocation, setCustomLocation] = useState('');

  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileError, setTurnstileError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  const turnstileContainerRef = useRef(null);
  const turnstileWidgetIdRef = useRef(null);
  const pendingIdempotencyKeyRef = useRef(null);

  const selectedLocation = useMemo(
    () => STAY_LOCATIONS.find((l) => l.id === locationId) || STAY_LOCATIONS[0],
    [locationId]
  );

  const displayLocationName =
    locationId === 'others'
      ? customLocation.trim() || 'Custom Location'
      : selectedLocation.name;

  const nights = useMemo(() => {
    const start = new Date(checkIn);
    const end = new Date(checkOut);
    const diff = Math.round((end - start) / (1000 * 60 * 60 * 24));
    return diff > 0 ? diff : 1;
  }, [checkIn, checkOut]);

  // Load and render Cloudflare Turnstile widget when VITE_TURNSTILE_SITE_KEY is configured
  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || confirmedBooking) return undefined;

    let cancelled = false;

    const renderWidget = () => {
      if (cancelled || !turnstileContainerRef.current || !window.turnstile) return;
      if (turnstileWidgetIdRef.current !== null) return;

      turnstileWidgetIdRef.current = window.turnstile.render(turnstileContainerRef.current, {
        sitekey: TURNSTILE_SITE_KEY,
        action: 'booking_inquiry',
        theme: 'dark',
        callback: (token) => {
          setTurnstileToken(token);
          setTurnstileError('');
        },
        'expired-callback': () => {
          setTurnstileToken('');
          setTurnstileError('Verification expired. Please verify again.');
        },
        'error-callback': () => {
          setTurnstileToken('');
          setTurnstileError('Verification challenge failed. Please retry.');
        },
      });
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      const existingScript = document.querySelector('script[data-turnstile-script="true"]');
      if (!existingScript) {
        const script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.defer = true;
        script.dataset.turnstileScript = 'true';
        script.onload = renderWidget;
        document.head.appendChild(script);
      } else {
        existingScript.addEventListener('load', renderWidget);
      }
    }

    return () => {
      cancelled = true;
      if (window.turnstile && turnstileWidgetIdRef.current !== null) {
        try {
          window.turnstile.remove(turnstileWidgetIdRef.current);
        } catch {
          // ignore cleanup errors
        }
        turnstileWidgetIdRef.current = null;
      }
    };
  }, [confirmedBooking]);

  const resetTurnstile = () => {
    setTurnstileToken('');
    if (window.turnstile && turnstileWidgetIdRef.current !== null) {
      try {
        window.turnstile.reset(turnstileWidgetIdRef.current);
      } catch {
        // ignore reset errors
      }
    }
  };

  const handleChildrenChange = (count) => {
    const num = Math.max(0, Math.min(8, Number(count)));
    setChildrenCount(num);
    setChildAges((prev) => {
      const next = [...prev];
      while (next.length < num) next.push('5');
      return next.slice(0, num);
    });
  };

  const handleChildAgeChange = (index, value) => {
    setChildAges((prev) => prev.map((age, i) => (i === index ? value : age)));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    setSubmitError('');

    if (nights < 1) {
      setSubmitError('Check-out date must be after check-in date.');
      return;
    }

    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setTurnstileError('Please complete the verification challenge before submitting.');
      return;
    }

    setIsSubmitting(true);

    if (!pendingIdempotencyKeyRef.current) {
      pendingIdempotencyKeyRef.current =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `pkw-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    }

    const payload = {
      stayLocationId: locationId,
      resortName: displayLocationName,
      customerName: name.trim(),
      customerPhone: phone.trim(),
      checkIn,
      checkOut,
      adults: Number(adults),
      childrenCount: Number(childrenCount),
      childAges: childAges.slice(0, childrenCount).map(Number),
      idempotencyKey: pendingIdempotencyKeyRef.current,
      ...(turnstileToken ? { turnstileToken } : {}),
    };

    try {
      const response = await fetch('/api/notify-booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ok) {
        throw new Error(data.error || 'Unable to submit booking inquiry. Please try again.');
      }

      setConfirmedBooking({
        id: data.bookingRef,
        paymentStatus: data.paymentStatus || 'Booking Inquiry — Payment Not Verified',
        name: payload.customerName,
        phone: payload.customerPhone,
        checkIn: payload.checkIn,
        checkOut: payload.checkOut,
        nights,
        adults: payload.adults,
        childrenCount: payload.childrenCount,
        childAges: payload.childAges,
        locationName: payload.resortName,
      });

      pendingIdempotencyKeyRef.current = null;
      resetTurnstile();
    } catch (err) {
      setSubmitError(err.message || 'Unable to submit booking inquiry.');
      resetTurnstile();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section id="booking" className="py-20 sm:py-28 bg-sand-100/80">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <RevealOnScroll className="max-w-2xl mb-12">
          <p className="text-xs uppercase tracking-[0.25em] text-sand-500 font-semibold mb-3">
            Direct Reservation
          </p>
          <h2 className="font-serif text-4xl sm:text-5xl text-obsidian-900 font-normal">
            Reserve Your Resort
          </h2>
          <p className="mt-3 text-obsidian-700/75 text-sm sm:text-base">
            Share your stay details below and our Parkway Holidays team will
            review availability and reach out to confirm your booking.
          </p>
        </RevealOnScroll>

        <AnimatePresence mode="wait">
          {confirmedBooking ? (
            <motion.div
              key="confirmation"
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="bg-white rounded-3xl p-8 sm:p-12 border border-sand-200 shadow-xl max-w-3xl mx-auto text-center"
            >
              <div className="w-16 h-16 rounded-full bg-sage-600/15 text-sage-700 flex items-center justify-center mx-auto mb-6">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <span className="text-xs uppercase tracking-[0.25em] text-sand-500 font-semibold">
                Inquiry Received • {confirmedBooking.id}
              </span>
              <h3 className="font-serif text-3xl sm:text-4xl text-obsidian-900 mt-2">
                Thank you, {confirmedBooking.name}.
              </h3>
              <p className="text-obsidian-700/75 mt-3 max-w-lg mx-auto text-sm sm:text-base">
                Your booking inquiry for <strong>{confirmedBooking.locationName}</strong>{' '}
                has been sent to our team. We will contact you shortly on{' '}
                <span className="font-semibold text-obsidian-900">
                  {confirmedBooking.phone}
                </span>
                .
              </p>

              <div className="mt-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sand-100 text-obsidian-800 text-xs font-medium">
                <span>Status: {confirmedBooking.paymentStatus}</span>
              </div>

              <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-4 text-left bg-sand-50 rounded-2xl p-5 border border-sand-200">
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-obsidian-700/60 block">
                    Stay Location
                  </span>
                  <span className="font-semibold text-sm text-obsidian-900">
                    {confirmedBooking.locationName}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-obsidian-700/60 block">
                    Check-In → Out
                  </span>
                  <span className="font-medium text-xs sm:text-sm text-obsidian-900">
                    {confirmedBooking.checkIn} to {confirmedBooking.checkOut} ({confirmedBooking.nights}n)
                  </span>
                </div>
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-obsidian-700/60 block">
                    Adults
                  </span>
                  <span className="font-medium text-sm text-obsidian-900">
                    {confirmedBooking.adults} {confirmedBooking.adults === 1 ? 'Adult' : 'Adults'}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-obsidian-700/60 block">
                    Children
                  </span>
                  <span className="font-medium text-sm text-obsidian-900">
                    {confirmedBooking.childrenCount === 0
                      ? 'None'
                      : `${confirmedBooking.childrenCount} (Ages: ${confirmedBooking.childAges.join(', ')})`}
                  </span>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-center gap-1.5 text-xs text-sage-700 font-medium">
                <Mail className="w-3.5 h-3.5" />
                <span>Admin email notification delivered to Parkway Holidays.</span>
              </div>

              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmedBooking(null);
                    setSubmitError('');
                  }}
                  className="px-6 py-3 rounded-full bg-obsidian-900 hover:bg-sage-700 text-sand-50 text-sm font-medium transition-colors"
                >
                  Make Another Inquiry
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.form
              key="form"
              onSubmit={handleSubmit}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start"
            >
              {/* Left Form Fields */}
              <div className="lg:col-span-7 bg-white rounded-3xl p-6 sm:p-10 border border-sand-200/90 shadow-sm space-y-8">
                {/* 1. Guest Name & Phone */}
                <div>
                  <h3 className="font-serif text-2xl text-obsidian-900 mb-4 flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-full bg-sand-100 text-obsidian-900 text-xs font-sans font-semibold flex items-center justify-center">
                      1
                    </span>
                    Guest Details
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs uppercase tracking-wider text-obsidian-700/70 font-semibold mb-1.5">
                        Name *
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-sand-500 absolute left-3.5 top-3.5 pointer-events-none" />
                        <input
                          type="text"
                          required
                          maxLength={100}
                          placeholder="Your full name"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          className="w-full rounded-xl border border-sand-200 bg-sand-50/60 pl-10 pr-4 py-3 text-sm text-obsidian-900 focus:outline-none focus:border-obsidian-900"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs uppercase tracking-wider text-obsidian-700/70 font-semibold mb-1.5">
                        Phone No. *
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-sand-500 absolute left-3.5 top-3.5 pointer-events-none" />
                        <input
                          type="tel"
                          required
                          maxLength={20}
                          placeholder="+91 98765 43210"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="w-full rounded-xl border border-sand-200 bg-sand-50/60 pl-10 pr-4 py-3 text-sm text-obsidian-900 focus:outline-none focus:border-obsidian-900"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. Stay Location */}
                <div className="pt-6 border-t border-sand-100">
                  <h3 className="font-serif text-2xl text-obsidian-900 mb-4 flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-full bg-sand-100 text-obsidian-900 text-xs font-sans font-semibold flex items-center justify-center">
                      2
                    </span>
                    Stay Location
                  </h3>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {STAY_LOCATIONS.map((loc) => {
                      const active = loc.id === locationId;
                      return (
                        <button
                          type="button"
                          key={loc.id}
                          onClick={() => setLocationId(loc.id)}
                          className={`p-3.5 rounded-2xl border text-left transition-all min-w-0 ${
                            active
                              ? 'border-obsidian-900 bg-obsidian-900 text-white shadow-md'
                              : 'border-sand-200 bg-sand-50/60 text-obsidian-900 hover:border-sand-400'
                          }`}
                        >
                          <MapPin
                            className={`w-4 h-4 mb-1.5 shrink-0 ${
                              active ? 'text-sand-300' : 'text-sand-500'
                            }`}
                          />
                          <p className="text-sm font-semibold truncate">{loc.name}</p>
                        </button>
                      );
                    })}
                  </div>

                  {locationId === 'others' && (
                    <div className="mt-4">
                      <label className="block text-xs uppercase tracking-wider text-obsidian-700/70 font-semibold mb-1.5">
                        Preferred Stay Location *
                      </label>
                      <div className="relative">
                        <MapPin className="w-4 h-4 text-sand-500 absolute left-3.5 top-3.5 pointer-events-none" />
                        <input
                          type="text"
                          required
                          maxLength={80}
                          placeholder="e.g. Alleppey, Coorg, Ooty, Kovalam..."
                          value={customLocation}
                          onChange={(e) => setCustomLocation(e.target.value)}
                          className="w-full rounded-xl border border-sand-200 bg-sand-50/60 pl-10 pr-4 py-3 text-sm text-obsidian-900 focus:outline-none focus:border-obsidian-900"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* 3. Check-In & Check-Out */}
                <div className="pt-6 border-t border-sand-100">
                  <h3 className="font-serif text-2xl text-obsidian-900 mb-4 flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-full bg-sand-100 text-obsidian-900 text-xs font-sans font-semibold flex items-center justify-center">
                      3
                    </span>
                    Check-In &amp; Check-Out
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs uppercase tracking-wider text-obsidian-700/70 font-semibold mb-1.5">
                        Check-In *
                      </label>
                      <div className="relative">
                        <Calendar className="w-4 h-4 text-sand-500 absolute left-3.5 top-3.5 pointer-events-none" />
                        <input
                          type="date"
                          value={checkIn}
                          onChange={(e) => setCheckIn(e.target.value)}
                          required
                          className="w-full rounded-xl border border-sand-200 bg-sand-50/60 pl-10 pr-3 py-3 text-sm text-obsidian-900 focus:outline-none focus:border-obsidian-900"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs uppercase tracking-wider text-obsidian-700/70 font-semibold mb-1.5">
                        Check-Out *
                      </label>
                      <div className="relative">
                        <Calendar className="w-4 h-4 text-sand-500 absolute left-3.5 top-3.5 pointer-events-none" />
                        <input
                          type="date"
                          value={checkOut}
                          min={checkIn}
                          onChange={(e) => setCheckOut(e.target.value)}
                          required
                          className="w-full rounded-xl border border-sand-200 bg-sand-50/60 pl-10 pr-3 py-3 text-sm text-obsidian-900 focus:outline-none focus:border-obsidian-900"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* 4. Adults & Children with Ages */}
                <div className="pt-6 border-t border-sand-100">
                  <h3 className="font-serif text-2xl text-obsidian-900 mb-4 flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-full bg-sand-100 text-obsidian-900 text-xs font-sans font-semibold flex items-center justify-center">
                      4
                    </span>
                    Adults &amp; Children
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs uppercase tracking-wider text-obsidian-700/70 font-semibold mb-1.5">
                        No. of Adults *
                      </label>
                      <div className="relative">
                        <Users className="w-4 h-4 text-sand-500 absolute left-3.5 top-3.5 pointer-events-none" />
                        <select
                          value={adults}
                          onChange={(e) => setAdults(Number(e.target.value))}
                          className="w-full rounded-xl border border-sand-200 bg-sand-50/60 pl-10 pr-3 py-3 text-sm text-obsidian-900 focus:outline-none focus:border-obsidian-900"
                        >
                          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                            <option key={n} value={n}>
                              {n} {n === 1 ? 'Adult' : 'Adults'}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs uppercase tracking-wider text-obsidian-700/70 font-semibold mb-1.5">
                        No. of Children
                      </label>
                      <div className="relative">
                        <Baby className="w-4 h-4 text-sand-500 absolute left-3.5 top-3.5 pointer-events-none" />
                        <select
                          value={childrenCount}
                          onChange={(e) => handleChildrenChange(e.target.value)}
                          className="w-full rounded-xl border border-sand-200 bg-sand-50/60 pl-10 pr-3 py-3 text-sm text-obsidian-900 focus:outline-none focus:border-obsidian-900"
                        >
                          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                            <option key={n} value={n}>
                              {n === 0
                                ? 'No Children'
                                : `${n} ${n === 1 ? 'Child' : 'Children'}`}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Dynamic Child Age Inputs (1–12 years) */}
                  {childrenCount > 0 && (
                    <div className="mt-4 p-4 rounded-2xl bg-sand-50 border border-sand-200">
                      <p className="text-xs uppercase tracking-wider text-obsidian-700/70 font-semibold mb-3">
                        Age of Each Child *{' '}
                        <span className="normal-case font-normal text-obsidian-700/60">
                          (1–12 years; above 12 is counted as Adult)
                        </span>
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {childAges.map((age, idx) => (
                          <div key={idx}>
                            <label className="block text-[11px] font-medium text-obsidian-700 mb-1">
                              Child {idx + 1} Age
                            </label>
                            <select
                              value={age}
                              onChange={(e) => handleChildAgeChange(idx, e.target.value)}
                              className="w-full rounded-xl border border-sand-200 bg-white px-3 py-2 text-sm text-obsidian-900 focus:outline-none focus:border-obsidian-900"
                            >
                              {Array.from({ length: 12 }, (_, i) => i + 1).map((yr) => (
                                <option key={yr} value={String(yr)}>
                                  {yr} {yr === 1 ? 'Year' : 'Years'}
                                </option>
                              ))}
                            </select>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Sticky Summary Card */}
              <div className="lg:col-span-5 lg:sticky lg:top-24 bg-obsidian-900 text-sand-50 rounded-3xl overflow-hidden shadow-2xl border border-white/10">
                <div className="relative h-56 overflow-hidden">
                  <img
                    src={selectedLocation.image}
                    alt={selectedLocation.name}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-obsidian-900 via-obsidian-900/30 to-transparent" />
                  <div className="absolute bottom-4 left-6 right-6">
                    <div className="flex items-center gap-1.5 text-xs text-sand-300 uppercase tracking-wider">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>{selectedLocation.region}</span>
                    </div>
                    <h4 className="font-serif text-3xl text-white mt-0.5">
                      {displayLocationName}
                    </h4>
                  </div>
                </div>

                <div className="p-6 sm:p-8 space-y-5">
                  <p className="text-sm text-sand-100/80 leading-relaxed">
                    {selectedLocation.tagline}
                  </p>

                  <div className="space-y-3 text-sm border-t border-white/10 pt-4">
                    <div className="flex justify-between text-sand-100/80">
                      <span>Check-In</span>
                      <span className="font-medium text-white">{checkIn}</span>
                    </div>
                    <div className="flex justify-between text-sand-100/80">
                      <span>Check-Out</span>
                      <span className="font-medium text-white">
                        {checkOut} ({nights} {nights === 1 ? 'Night' : 'Nights'})
                      </span>
                    </div>
                    <div className="flex justify-between text-sand-100/80">
                      <span>Adults</span>
                      <span className="font-medium text-white">{adults}</span>
                    </div>
                    <div className="flex justify-between text-sand-100/80">
                      <span>Children</span>
                      <span className="font-medium text-white">
                        {childrenCount === 0
                          ? 'None'
                          : `${childrenCount} (Ages: ${childAges.join(', ')})`}
                      </span>
                    </div>
                  </div>

                  {TURNSTILE_SITE_KEY && (
                    <div className="pt-1 flex flex-col items-center">
                      <div ref={turnstileContainerRef} className="min-h-[65px]" />
                      {turnstileError && (
                        <p className="mt-2 text-xs text-red-300 text-center">
                          {turnstileError}
                        </p>
                      )}
                    </div>
                  )}

                  {submitError && (
                    <div
                      role="alert"
                      className="rounded-2xl bg-red-500/15 border border-red-400/30 px-4 py-3 text-xs text-red-200 flex items-start gap-2"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-300" />
                      <span>{submitError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-4 rounded-full bg-sand-400 hover:bg-sand-300 disabled:opacity-60 disabled:cursor-not-allowed text-obsidian-900 font-semibold text-sm flex items-center justify-center gap-2 transition-colors shadow-lg"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Submitting Inquiry...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Submit Booking Inquiry</span>
                      </>
                    )}
                  </button>

                  <div className="flex items-center justify-center gap-2 pt-1 text-[11px] text-sand-200/70">
                    <ShieldCheck className="w-3.5 h-3.5 text-sand-300" />
                    <span>Inquiry reviewed directly by Parkway Holidays</span>
                  </div>
                </div>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
