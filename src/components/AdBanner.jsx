import React from 'react';
import { ExternalLink } from 'lucide-react';

const AD_TARGET_URL = (import.meta.env.VITE_AD_BANNER_URL || '').trim();

export default function AdBanner({ className = '' }) {
  const content = (
    <div className="glass-card overflow-hidden p-1.5 sm:p-2 transition hover:shadow-glass-lg">
      <div className="flex items-center justify-between px-2 pb-1.5 pt-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
        <span>Sponsored</span>
        {AD_TARGET_URL && (
          <span className="inline-flex items-center gap-1 text-indigo-600">
            Visit <ExternalLink className="h-2.5 w-2.5" />
          </span>
        )}
      </div>
      <img
        src="/ad-banner.jpg"
        alt="ANP Money — Play, Earn, Grow"
        loading="lazy"
        className="block w-full h-auto rounded-[14px] object-contain"
      />
    </div>
  );

  return (
    <section aria-label="Featured sponsor" className={`mx-auto w-full max-w-3xl ${className}`}>
      {AD_TARGET_URL ? (
        <a
          href={AD_TARGET_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="block focus:outline-none focus:ring-2 focus:ring-indigo-400 rounded-[20px]"
        >
          {content}
        </a>
      ) : (
        content
      )}
    </section>
  );
}
