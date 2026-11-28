import { useState, useEffect } from 'react';

export default function Navbar({ onScrollToBooking }) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setHidden(window.scrollY > 80);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`fixed top-5 inset-x-0 z-40 px-5 sm:px-8 transition-all duration-500 pointer-events-none ${
        hidden ? 'opacity-0 -translate-y-6' : 'opacity-100 translate-y-0'
      }`}
    >
      <div
        className={`max-w-7xl mx-auto flex items-center justify-between ${
          hidden ? 'pointer-events-none' : 'pointer-events-auto'
        }`}
      >
        <a href="#" className="flex items-center group shrink-0">
          <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-full overflow-hidden bg-white ring-2 ring-sand-400/60 shadow-xl shrink-0 transition-transform duration-300 group-hover:scale-105">
            <img
              src="/parkway-logo.jpg"
              alt="Parkway Holidays"
              className="w-full h-full object-cover scale-110"
            />
          </div>
        </a>

        <button
          onClick={onScrollToBooking}
          className="px-5 py-2.5 rounded-full text-xs font-semibold transition-colors bg-sand-400 hover:bg-sand-300 text-obsidian-900 shadow-md"
        >
          Book Resort
        </button>
      </div>
    </header>
  );
}
