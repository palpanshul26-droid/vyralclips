import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, X, Clock } from 'lucide-react';
import { AD_SLIDES, AD_TARGET_URL } from './AdBanner';

export default function AdPopupModal({ open, onClose }) {
  const [slideIndex, setSlideIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    setSlideIndex(Math.floor(Math.random() * AD_SLIDES.length));
    setElapsed(0);

    const interval = setInterval(() => {
      setElapsed((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [open]);

  useEffect(() => {
    if (open && elapsed >= 10) {
      onCloseRef.current?.();
    }
  }, [open, elapsed]);

  if (!open) return null;

  const slide = AD_SLIDES[slideIndex] || AD_SLIDES[0];
  const waitSeconds = Math.max(0, 5 - elapsed);
  const canClose = elapsed >= 5;
  const autoCloseSeconds = Math.max(0, 10 - elapsed);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sponsored advertisement"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-4 backdrop-blur-md"
    >
      <div className="glass-card-lg relative w-full max-w-lg overflow-hidden p-4 sm:p-5">
        {/* Header Bar with Countdown / Close Button */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-indigo-700 border border-indigo-100">
            Sponsored Ad · Exporting your Free clip
          </span>

          {!canClose ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1 text-xs font-bold text-white">
              <Clock className="h-3.5 w-3.5 text-sky-300" />
              Close in {waitSeconds}s
            </span>
          ) : (
            <button
              type="button"
              onClick={() => onCloseRef.current?.()}
              className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-slate-800 active:scale-[0.98]"
            >
              <X className="h-3.5 w-3.5" />
              Close ({autoCloseSeconds}s)
            </button>
          )}
        </div>

        {/* Clickable Random Ad Banner */}
        <a
          href={AD_TARGET_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="block overflow-hidden rounded-[16px] border border-white/80 shadow-md transition hover:brightness-105"
        >
          <img
            src={slide.src}
            alt={slide.alt}
            className="block w-full h-auto object-contain"
          />
        </a>

        {/* Progress & Visit CTA */}
        <div className="mt-3 space-y-2.5">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all duration-700"
              style={{
                width: `${canClose ? 100 : (elapsed / 5) * 100}%`,
              }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-600">
              {!canClose
                ? `Your clip is rendering in the background · Close unlocks in ${waitSeconds}s`
                : `Auto-closing in ${autoCloseSeconds}s · Upgrade to Pro to skip ads`}
            </span>
            <a
              href={AD_TARGET_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
            >
              Visit Site
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
