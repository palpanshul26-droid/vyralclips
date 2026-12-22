import React, { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';

export const AD_TARGET_URL = (
  import.meta.env.VITE_AD_BANNER_URL || 'https://anpmoney.vercel.app'
).trim();

export const AD_SLIDES = [
  {
    src: '/ad-banner.jpg',
    alt: 'ANP Money — Play, Earn, Grow · Your Ultimate Earning Hub',
  },
  {
    src: '/ad-banner-2.jpg',
    alt: 'ANP Money — Try Out Now · Click Here',
  },
];

const SLIDE_INTERVAL_MS = 5500;

export default function AdBanner({ className = '' }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return undefined;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % AD_SLIDES.length);
    }, SLIDE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [paused]);

  return (
    <section
      aria-label="Featured sponsor slideshow"
      className={`mx-auto w-full max-w-3xl ${className}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="glass-card overflow-hidden p-1.5 sm:p-2 transition hover:shadow-glass-lg">
        {/* Top bar (never overlaps banner artwork) */}
        <div className="flex items-center justify-between gap-2 px-2 pb-1.5 pt-0.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Sponsored
          </span>

          {/* Slide indicator dots */}
          <div className="flex items-center gap-1.5" role="tablist" aria-label="Ad slides">
            {AD_SLIDES.map((slide, idx) => (
              <button
                key={slide.src}
                type="button"
                role="tab"
                aria-selected={activeIndex === idx}
                aria-label={`Show banner ${idx + 1}`}
                onClick={() => setActiveIndex(idx)}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  activeIndex === idx
                    ? 'w-5 bg-indigo-600'
                    : 'w-1.5 bg-slate-300 hover:bg-slate-400'
                }`}
              />
            ))}
          </div>

          <a
            href={AD_TARGET_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-600 hover:text-indigo-700"
          >
            <span>anpmoney.vercel.app</span>
            <ExternalLink className="h-2.5 w-2.5" />
          </a>
        </div>

        {/* Smooth looping slideshow viewport */}
        <div className="overflow-hidden rounded-[14px]">
          <div
            className="flex transition-transform duration-700 ease-in-out will-change-transform"
            style={{ transform: `translateX(-${activeIndex * 100}%)` }}
          >
            {AD_SLIDES.map((slide) => (
              <a
                key={slide.src}
                href={AD_TARGET_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full shrink-0 block focus:outline-none focus:ring-2 focus:ring-indigo-400"
              >
                <img
                  src={slide.src}
                  alt={slide.alt}
                  className="block w-full h-auto object-contain"
                />
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
