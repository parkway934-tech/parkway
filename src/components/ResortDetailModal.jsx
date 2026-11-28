import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, MapPin, Star, Check, ArrowRight } from 'lucide-react';

export default function ResortDetailModal({ resort, onClose, onBook }) {
  const [activePhoto, setActivePhoto] = useState(0);

  if (!resort) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-50 bg-obsidian-900/75 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      >
        <motion.div
          initial={{ opacity: 0, y: 30, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.97 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          onClick={(e) => e.stopPropagation()}
          className="bg-sand-50 rounded-3xl max-w-4xl w-full overflow-hidden shadow-2xl border border-sand-200 my-auto"
        >
          <div className="grid grid-cols-1 md:grid-cols-12">
            {/* Gallery Column */}
            <div className="md:col-span-6 bg-obsidian-900 relative flex flex-col justify-between min-h-[300px]">
              <img
                src={resort.gallery[activePhoto] || resort.image}
                alt={resort.name}
                className="w-full h-72 md:h-full object-cover"
              />
              <div className="absolute bottom-3 left-3 right-3 flex gap-2">
                {resort.gallery.map((img, i) => (
                  <button
                    key={i}
                    onClick={() => setActivePhoto(i)}
                    className={`h-14 flex-1 rounded-xl overflow-hidden border-2 transition-all ${
                      i === activePhoto ? 'border-sand-400 scale-[1.02]' : 'border-white/40 opacity-75'
                    }`}
                  >
                    <img src={img} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>

            {/* Content Column */}
            <div className="md:col-span-6 p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-sand-500 font-semibold">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>{resort.location}</span>
                    </div>
                    <h3 className="font-serif text-3xl text-obsidian-900 mt-1">
                      {resort.name}
                    </h3>
                  </div>
                  <button
                    onClick={onClose}
                    className="p-2 rounded-full bg-sand-100 hover:bg-sand-200 text-obsidian-900 transition-colors"
                    aria-label="Close modal"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2 mt-2 text-xs text-obsidian-700">
                  <Star className="w-3.5 h-3.5 fill-sand-400 text-sand-400" />
                  <span className="font-semibold">{resort.rating}</span>
                  <span className="text-obsidian-700/60">({resort.reviews} verified stays)</span>
                </div>

                <p className="mt-4 text-sm text-obsidian-700/85 leading-relaxed">
                  {resort.description}
                </p>

                <div className="mt-5">
                  <span className="text-xs uppercase tracking-wider text-obsidian-700/60 font-semibold block mb-2">
                    Included Signature Amenities
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {resort.amenities.map((a) => (
                      <div key={a} className="flex items-center gap-1.5 text-xs text-obsidian-900">
                        <Check className="w-3.5 h-3.5 text-sage-600 shrink-0" />
                        <span>{a}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-7 pt-5 border-t border-sand-200 flex items-center justify-between">
                <div>
                  <span className="text-xs text-obsidian-700/60 block">Starting from</span>
                  <span className="font-serif text-2xl font-semibold text-obsidian-900">
                    ${resort.pricePerNight.toLocaleString()}
                  </span>
                  <span className="text-xs text-obsidian-700/60"> / night</span>
                </div>

                <button
                  onClick={() => {
                    onBook(resort);
                    onClose();
                  }}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-obsidian-900 hover:bg-sage-700 text-sand-50 text-sm font-medium transition-colors"
                >
                  <span>Reserve This Sanctuary</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

