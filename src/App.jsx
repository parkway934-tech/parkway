import { ScrollProgressBar } from './components/ScrollAnimations';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import BookingSection from './components/BookingSection';

export default function App() {
  const scrollToBooking = () => {
    document.getElementById('booking')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-sand-50 text-obsidian-900">
      <ScrollProgressBar />

      <Navbar onScrollToBooking={scrollToBooking} />

      <main className="relative">
        {/* Sticky stationary hero */}
        <Hero onScrollToBooking={scrollToBooking} />

        {/* Foreground sheet that scrolls up over the stationary hero */}
        <div className="relative z-20 isolate [transform:translate3d(0,0,0)] bg-sand-100 rounded-t-[2.25rem] sm:rounded-t-[3rem] shadow-[0_-24px_60px_-15px_rgba(16,36,24,0.18)] overflow-hidden">
          <BookingSection />
        </div>
      </main>

      <footer className="relative z-20 [transform:translate3d(0,0,0)] bg-obsidian-900 text-sand-200 py-14 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full overflow-hidden bg-white ring-1 ring-sand-400/50 shrink-0">
              <img
                src="/parkway-logo.jpg"
                alt="Parkway Holidays"
                className="w-full h-full object-cover scale-110"
              />
            </div>
            <div>
              <span className="font-serif text-xl tracking-[0.06em] text-white block leading-none">
                Parkway Holidays
              </span>
              <span className="text-[9px] uppercase tracking-[0.24em] text-sand-300 mt-1 block">
                Explore • Dream • Discover
              </span>
            </div>
          </div>
          <p className="text-xs text-sand-200/60 text-center">
            © {new Date().getFullYear()} Parkway Holidays. Wayanad • Kakkadampoyil • Vagamon • Munnar.
          </p>
          <div className="flex gap-6 text-xs text-sand-200/70">
            <a href="#booking" className="hover:text-white transition-colors">
              Reserve
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
