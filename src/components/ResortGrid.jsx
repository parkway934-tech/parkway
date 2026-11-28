import { useState } from 'react';
import { motion } from 'framer-motion';
import { Compass, ArrowRight, LayoutGrid } from 'lucide-react';
import { CATEGORIES, RESORTS } from '../data/resorts';
import { RevealOnScroll } from './ScrollAnimations';

export default function ResortGrid({ onSelectResort, onBookResort }) {
  const [activeCategory, setActiveCategory] = useState('All');

  const filteredResorts =
    activeCategory === 'All'
      ? RESORTS
      : RESORTS.filter((r) => r.category === activeCategory);

  return (
    <section id="collection" className="py-20 sm:py-28 bg-white">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        {/* Header matching fav_hiker Signature Hiker Trails */}
        <RevealOnScroll className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.22em] text-sage-600 font-bold mb-3">
              <Compass className="w-3.5 h-3.5" />
              <span>Curated Escapes</span>
            </div>
            <h2 className="font-sans font-extrabold text-4xl sm:text-5xl text-obsidian-900 leading-[1.06] tracking-tight">
              Signature Resort Escapes
              <span className="block text-sand-400">
                Choose Your Dream Journey
              </span>
            </h2>
          </div>

          <div className="max-w-sm space-y-4">
            <p className="text-obsidian-700/75 text-sm leading-relaxed">
              Hand-selected sanctuaries curated by Parkway Holidays to match your
              exact travel mood and architectural taste.
            </p>
            <button
              onClick={() => setActiveCategory('All')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-sage-600/40 hover:border-obsidian-900 text-xs font-bold uppercase tracking-wider text-obsidian-900 transition-colors"
            >
              <LayoutGrid className="w-3.5 h-3.5 text-sage-600" />
              <span>View All Resorts</span>
            </button>
          </div>
        </RevealOnScroll>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap gap-2 mb-10">
          {CATEGORIES.map((cat) => {
            const isActive = activeCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`relative px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-colors ${
                  isActive
                    ? 'text-white'
                    : 'text-obsidian-800 hover:text-obsidian-900 bg-sand-100'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="activeCategoryPill"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    className="absolute inset-0 bg-obsidian-900 rounded-full -z-0"
                  />
                )}
                <span className="relative z-10">{cat}</span>
              </button>
            );
          })}
        </div>

        {/* Tall Full-Bleed Portrait Cards (matching fav_hiker Screenshot 1) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredResorts.map((resort, idx) => (
            <RevealOnScroll key={resort.id} delay={idx * 0.06}>
              <article
                onClick={() => onSelectResort(resort)}
                className="group relative h-[430px] rounded-3xl overflow-hidden cursor-pointer shadow-md hover:shadow-2xl transition-all duration-500"
              >
                <img
                  src={resort.image}
                  alt={resort.name}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-obsidian-900/95 via-obsidian-900/35 to-black/10" />

                {/* Top-left Frosted Pill Badge */}
                <div className="absolute top-5 left-5 px-3.5 py-1.5 rounded-full bg-white/90 backdrop-blur-md text-obsidian-900 text-[11px] font-bold uppercase tracking-wider shadow-sm">
                  {resort.category}
                </div>

                {/* Top-right Price Tag */}
                <div className="absolute top-5 right-5 px-3 py-1.5 rounded-full bg-obsidian-900/75 backdrop-blur-md text-sand-300 text-xs font-bold">
                  ${resort.pricePerNight.toLocaleString()}/nt
                </div>

                {/* Bottom Overlay Content */}
                <div className="absolute inset-x-0 bottom-0 p-6 flex flex-col justify-end">
                  <span className="text-[11px] uppercase tracking-[0.2em] text-sand-400 font-bold mb-1">
                    {resort.location}
                  </span>
                  <h3 className="font-sans font-extrabold text-2xl text-white leading-tight group-hover:text-sand-300 transition-colors">
                    {resort.name}
                  </h3>
                  <p className="mt-2 text-xs sm:text-sm text-white/80 line-clamp-2 leading-relaxed">
                    {resort.tagline}
                  </p>

                  <div className="mt-5 flex items-center justify-between pt-3 border-t border-white/15">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onBookResort(resort);
                      }}
                      className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white hover:text-sand-300 transition-colors"
                    >
                      <span>Book Escape</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                    </button>
                    <span className="text-[11px] text-white/70 font-medium">
                      ★ {resort.rating} ({resort.reviews})
                    </span>
                  </div>
                </div>
              </article>
            </RevealOnScroll>
          ))}
        </div>
      </div>
    </section>
  );
}
