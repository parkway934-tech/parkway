import { motion } from 'framer-motion';
import { ArrowRight, Award, Sparkles, Flame } from 'lucide-react';
import { RESORTS } from '../data/resorts';
import { RevealOnScroll } from './ScrollAnimations';

const TRENDING_CARDS = [
  {
    resort: RESORTS[0],
    badge: 'Guest Favorite',
    badgeClass: 'bg-sand-400 text-obsidian-900',
    icon: Award,
    title: 'Top Awarded Lagoons',
    subtitle: 'Maldives Private Villas 2026',
    count: '+4.2k',
  },
  {
    resort: RESORTS[1],
    badge: 'Parkway Pick',
    badgeClass: 'bg-sage-600 text-white',
    icon: Sparkles,
    title: 'Cliffside Coastal Stays',
    subtitle: 'Loved by Parkway travelers',
    count: '+3.8k',
  },
  {
    resort: RESORTS[3],
    badge: 'Wellness Escape',
    badgeClass: 'bg-amber-500 text-white',
    icon: Flame,
    title: 'Explore by Sanctuary',
    subtitle: 'Find resorts by landscape profile',
    count: '+5.1k',
  },
];

const AVATARS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=100&q=80',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=100&q=80',
];

export default function TrendingSection({ onSelectResort, onBookResort }) {
  return (
    <section id="trending" className="py-20 sm:py-28 bg-sand-50/70 border-t border-sand-200/70">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        {/* Header matching fav_hiker Screenshot 2 */}
        <RevealOnScroll className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-12">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-sage-600 font-bold mb-2">
              Curated Excellence
            </p>
            <h2 className="font-sans font-extrabold text-4xl sm:text-5xl text-obsidian-900 leading-[1.06] tracking-tight">
              Trending Resorts
              <span className="block relative w-fit">
                This Season
                <svg
                  viewBox="0 0 260 14"
                  fill="none"
                  className="w-full h-3.5 mt-1 text-sand-400"
                  preserveAspectRatio="none"
                >
                  <path
                    d="M2 10C65 3 175 2 258 9"
                    stroke="currentColor"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </h2>
          </div>

          <a
            href="#booking"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-white border border-sand-200 hover:border-obsidian-900 text-xs font-bold uppercase tracking-wider text-obsidian-900 shadow-sm transition-colors w-fit"
          >
            <span>Reserve Now</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </a>
        </RevealOnScroll>

        {/* 3-Column Cards with Frosted Glass Bottom Panel */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
          {TRENDING_CARDS.map((card, idx) => {
            const Icon = card.icon;
            return (
              <RevealOnScroll key={card.title} delay={idx * 0.08}>
                <motion.div
                  whileHover={{ y: -6 }}
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  onClick={() => onSelectResort(card.resort)}
                  className="group relative h-[460px] rounded-3xl overflow-hidden cursor-pointer shadow-lg hover:shadow-2xl transition-shadow duration-500"
                >
                  <img
                    src={card.resort.image}
                    alt={card.title}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/15" />

                  {/* Colored Top-Left Pill Badge */}
                  <div
                    className={`absolute top-5 left-5 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider shadow-md ${card.badgeClass}`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{card.badge}</span>
                  </div>

                  {/* Frosted Glass Bottom Card (matching fav_hiker) */}
                  <div className="absolute bottom-4 left-4 right-4 rounded-2xl bg-obsidian-900/60 backdrop-blur-xl border border-white/20 p-5 text-white shadow-xl">
                    <h3 className="font-sans font-extrabold text-xl leading-tight">
                      {card.title}
                    </h3>
                    <p className="text-xs text-white/80 mt-1">
                      {card.subtitle}
                    </p>

                    <div className="mt-4 flex items-center justify-between">
                      <div className="flex items-center">
                        <div className="flex -space-x-2">
                          {AVATARS.map((src, i) => (
                            <img
                              key={i}
                              src={src}
                              alt=""
                              className="w-7 h-7 rounded-full object-cover ring-2 ring-white/80"
                            />
                          ))}
                        </div>
                        <span className="ml-2 px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-bold text-white">
                          {card.count}
                        </span>
                      </div>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onBookResort(card.resort);
                        }}
                        aria-label={`Book ${card.resort.name}`}
                        className="w-10 h-10 rounded-full bg-sand-400 hover:bg-sand-300 text-obsidian-900 flex items-center justify-center shadow-md transition-transform group-hover:scale-105"
                      >
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              </RevealOnScroll>
            );
          })}
        </div>
      </div>
    </section>
  );
}

