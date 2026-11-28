import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { ArrowDownRight } from 'lucide-react';

export default function Hero({ onScrollToBooking }) {
  const heroRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });

  // Background stays completely stationary; subtle foreground fade as the sheet scrolls over it
  const textY = useTransform(scrollYProgress, [0, 1], ['0%', '-12%']);
  const textOpacity = useTransform(scrollYProgress, [0, 0.85], [1, 0.25]);

  return (
    <section
      ref={heroRef}
      className="sticky top-0 z-0 min-h-[100svh] flex flex-col justify-center pt-28 pb-16 overflow-hidden bg-obsidian-900"
    >
      {/* Stationary Full-Bleed Background + Left-Side Dark Smoky/Misty Fade */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none">
        <img
          src="https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=2000&q=85"
          alt="Parkway Holidays luxury resort overlooking the ocean"
          className="w-full h-full object-cover"
        />
        {/* Left-to-right dark forest smoky mist */}
        <div className="absolute inset-0 bg-gradient-to-r from-obsidian-900 via-obsidian-900/80 via-45% to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-obsidian-900/90 via-obsidian-900/25 to-obsidian-900/35" />
        {/* Soft volumetric dark smoke clouds on the left */}
        <div className="absolute -left-24 top-1/4 w-[520px] h-[520px] rounded-full bg-obsidian-900/80 blur-[110px]" />
        <div className="absolute left-16 bottom-0 w-[420px] h-[340px] rounded-full bg-obsidian-800/75 blur-[95px]" />
      </div>

      {/* Main Hero Copy */}
      <div className="relative z-10 max-w-7xl mx-auto w-full px-5 sm:px-8">
        <motion.div
          style={{ y: textY, opacity: textOpacity }}
          className="max-w-2xl"
        >
          {/* Minimal Editorial Line + Eyebrow */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="flex items-center gap-3 mb-5"
          >
            <span className="w-8 h-[1.5px] bg-sand-300 rounded-full" />
            <span className="text-[11px] uppercase tracking-[0.28em] text-sand-300 font-semibold">
              Parkway Holidays • Explore • Dream • Discover
            </span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="font-serif text-5xl sm:text-6xl lg:text-[4.75rem] text-white font-normal leading-[1.03] tracking-tight"
          >
            Where Silence Meets <br className="hidden sm:block" />
            <span className="italic text-sand-300">Uncharted Horizons</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="mt-5 text-sand-100/80 text-base sm:text-lg max-w-lg leading-relaxed font-light"
          >
            Reserve misty hill-station retreats across Wayanad, Kakkadampoyil,
            Vagamon, and Munnar—crafted for unhurried living.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="mt-8"
          >
            <button
              onClick={onScrollToBooking}
              className="px-7 py-3.5 rounded-full bg-sand-400 hover:bg-sand-300 text-obsidian-900 text-sm font-semibold inline-flex items-center gap-2 transition-colors shadow-lg"
            >
              <span>Reserve Your Resort</span>
              <ArrowDownRight className="w-4 h-4" />
            </button>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
