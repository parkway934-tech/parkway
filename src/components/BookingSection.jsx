import { useState, useMemo, useRef } from 'react';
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
} from 'lucide-react';
import { STAY_LOCATIONS } from '../data/resorts';
import { RevealOnScroll } from './ScrollAnimations';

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
  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const [emailStatus, setEmailStatus] = useState('idle'); // 'idle' | 'sending' | 'sent' | 'error'
  const [emailError, setEmailError] = useState('');
  const notifiedRefs = useRef(new Set());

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

  const sendAdminNotification = async (booking) => {
    if (notifiedRefs.current.has(booking.id)) {
      return;
    }
    notifiedRefs.current.add(booking.id);
    setEmailStatus('sending');
    setEmailError('');

    try {
      const response = await fetch('/api/notify-booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookingRef: booking.id,
          customerName: booking.name,
          customerPhone: booking.phone,
          customerEmail: booking.email || null,
          resortName: booking.locationName,
          roomType: booking.roomType || null,
          checkIn: booking.checkIn,
          checkOut: booking.checkOut,
          nights: booking.nights,
          adults: booking.adults,
          childrenCount: booking.childrenCount,
          childAges: booking.childAges,
          totalGuests: booking.adults + booking.childrenCount,
          totalAmount: booking.totalAmount || null,
          paymentStatus: booking.paymentStatus || 'Confirmed (Pay at Resort / Pending)',
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ok) {
        throw new Error(data.error || `Notification failed (${response.status})`);
      }

      setEmailStatus('sent');
    } catch (err) {
      notifiedRefs.current.delete(booking.id);
      setEmailStatus('error');
      setEmailError(err.message || 'Unable to deliver admin email notification.');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const booking = {
      id: `PKW-${Math.floor(10000 + Math.random() * 90000)}`,
      name,
      phone,
      checkIn,
      checkOut,
      nights,
      adults: Number(adults),
      childrenCount: Number(childrenCount),
      childAges: childAges.slice(0, childrenCount),
      locationName: displayLocationName,
      locationRegion: selectedLocation.region,
      locationImage: selectedLocation.image,
    };

    setConfirmedBooking(booking);
    void sendAdminNotification(booking);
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
            confirm your resort booking right away.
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
                Reservation Confirmed • {confirmedBooking.id}
              </span>
              <h3 className="font-serif text-3xl sm:text-4xl text-obsidian-900 mt-2">
                Thank you, {confirmedBooking.name}.
              </h3>
              <p className="text-obsidian-700/75 mt-3 max-w-lg mx-auto text-sm sm:text-base">
                Your booking for <strong>{confirmedBooking.locationName}</strong>{' '}
                has been recorded. Our team will reach out shortly on{' '}
                <span className="font-semibold text-obsidian-900">
                  {confirmedBooking.phone}
                </span>
                .
              </p>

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

              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmedBooking(null);
                    setEmailStatus('idle');
                    setEmailError('');
                  }}
                  className="px-6 py-3 rounded-full bg-obsidian-900 hover:bg-sage-700 text-sand-50 text-sm font-medium transition-colors"
                >
                  Make Another Booking
                </button>
              </div>

              {emailStatus !== 'idle' && (
                <div className="mt-5 flex items-center justify-center gap-2 text-xs">
                  {emailStatus === 'sending' && (
                    <span className="text-obsidian-700/70">
                      Sending booking notification to Parkway Holidays...
                    </span>
                  )}
                  {emailStatus === 'sent' && (
                    <span className="inline-flex items-center gap-1.5 text-sage-700 font-medium">
                      <Mail className="w-3.5 h-3.5" />
                      Admin email notification delivered.
                    </span>
                  )}
                  {emailStatus === 'error' && (
                    <span className="inline-flex items-center gap-1.5 text-red-700 font-medium">
                      <AlertCircle className="w-3.5 h-3.5" />
                      Admin email notification failed: {emailError}
                    </span>
                  )}
                </div>
              )}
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
                          {[0, 1, 2, 3, 4, 5, 6].map((n) => (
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

                  <button
                    type="submit"
                    className="w-full py-4 rounded-full bg-sand-400 hover:bg-sand-300 text-obsidian-900 font-semibold text-sm flex items-center justify-center gap-2 transition-colors shadow-lg"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Confirm Reservation</span>
                  </button>

                  <div className="flex items-center justify-center gap-2 pt-1 text-[11px] text-sand-200/70">
                    <ShieldCheck className="w-3.5 h-3.5 text-sand-300" />
                    <span>Instant confirmation by Parkway Holidays</span>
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
