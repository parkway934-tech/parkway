import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { STORY_CHAPTERS } from '../data/resorts';
import { RevealOnScroll } from './ScrollAnimations';

export default function StickyStory() {
  const [activeIndex, setActiveIndex] = useState(0);

  return (
    <section id="philosophy" className="py-24 sm:py-32 bg-obsidian-900 text-sand-50">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <RevealOnScroll className="max-w-2xl mb-16">
          <p className="text-xs uppercase tracking-[0.25em] text-sand-400 font-semibold mb-3">
            The Parkway Standard
          </p>
          <h2 className="font-serif text-4xl sm:text-5xl font-normal leading-tight">
            Crafted for travelers who seek{' '}
            <span className="italic text-sand-300">presence over spectacle</span>.
          </h2>
        </RevealOnScroll>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Left Sticky Visual Frame */}
          <div className="lg:col-span-6 lg:sticky lg:top-28">
            <div className="relative aspect-[4/5] rounded-3xl overflow-hidden bg-obsidian-800 shadow-2xl border border-white/10">
              <AnimatePresence mode="wait">
                <motion.img
                  key={STORY_CHAPTERS[activeIndex].image}
                  src={STORY_CHAPTERS[activeIndex].image}
                  alt={STORY_CHAPTERS[activeIndex].title}
                  initial={{ opacity: 0, scale: 1.06 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                  className="w-full h-full object-cover"
                />
              </AnimatePresence>
              <div className="absolute inset-0 bg-gradient-to-t from-obsidian-900/80 via-transparent to-transparent" />
              <div className="absolute bottom-6 left-6 right-6 flex items-end justify-between">
                <div>
                  <span className="text-xs uppercase tracking-widest text-sand-300">
                    Chapter {STORY_CHAPTERS[activeIndex].step}
                  </span>
                  <p className="font-serif text-2xl text-white mt-1">
                    {STORY_CHAPTERS[activeIndex].stat}
                  </p>
                </div>
                <div className="flex gap-1.5">
                  {STORY_CHAPTERS.map((_, i) => (
                    <span
                      key={i}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        i === activeIndex ? 'w-8 bg-sand-400' : 'w-2 bg-white/30'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right Scroll-Triggered Chapters */}
          <div className="lg:col-span-6 space-y-10 lg:py-8">
            {STORY_CHAPTERS.map((chapter, index) => {
              const isActive = index === activeIndex;
              return (
                <motion.div
                  key={chapter.step}
                  onViewportEnter={() => setActiveIndex(index)}
                  viewport={{ amount: 0.6 }}
                  onClick={() => setActiveIndex(index)}
                  className={`cursor-pointer rounded-2xl p-7 sm:p-9 border transition-all duration-500 ${
                    isActive
                      ? 'bg-obsidian-800/90 border-sand-400/50 shadow-xl'
                      : 'bg-obsidian-800/30 border-white/10 opacity-60 hover:opacity-90'
                  }`}
                >
                  <div className="flex items-center gap-3 mb-4">
                    <span className="text-xs font-mono tracking-widest px-2.5 py-1 rounded-full bg-sand-400/15 text-sand-300 border border-sand-400/25">
                      {chapter.step}
                    </span>
                    <span className="text-xs uppercase tracking-[0.2em] text-sand-300/80">
                      {chapter.subtitle}
                    </span>
                  </div>
                  <h3 className="font-serif text-2xl sm:text-3xl text-white mb-3">
                    {chapter.title}
                  </h3>
                  <p className="text-sand-100/75 leading-relaxed text-sm sm:text-base">
                    {chapter.description}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

