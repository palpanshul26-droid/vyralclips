import React from 'react';
import {
  Sparkles,
  Mic,
  Subtitles,
  ScanFace,
  ShieldCheck,
  Languages,
  Zap,
  CheckCircle2,
  Crown,
} from 'lucide-react';
import AdBanner from './AdBanner';

const CAPTION_GALLERY = [
  {
    src: '/caption-hormozi.svg',
    title: 'Hormozi Bounce',
    subtitle: 'Bold yellow/green spring pop for high retention',
    badge: 'Pro ₹299',
  },
  {
    src: '/caption-neon.svg',
    title: 'Neon Glow',
    subtitle: 'Electric cyan glow that pops on dark footage',
    badge: 'Pro ₹299',
  },
  {
    src: '/caption-karaoke.svg',
    title: 'Karaoke Highlight',
    subtitle: 'Word-by-word golden sweep synced to speech',
    badge: 'Free',
  },
  {
    src: '/caption-hindi.svg',
    title: 'Hindi & 11 Languages',
    subtitle: 'Auto-translate transcripts & captions cleanly',
    badge: '12 Languages',
  },
];

const WHY_CHOOSE_US = [
  {
    icon: Sparkles,
    title: 'Gemini AI Viral Hook Finder',
    desc: 'Stop scrubbing 1-hour timelines. Our AI scans your transcript and picks the best 30–60s hooks with a 0–100 virality score and reason.',
  },
  {
    icon: ScanFace,
    title: 'Smooth 9:16 Speaker Face Reframe',
    desc: 'BlazeFace AI tracking with EMA smoothing keeps the active speaker centered inside vertical 9:16 frames with zero harsh camera shake.',
  },
  {
    icon: Mic,
    title: 'Broadcast -14 LUFS Studio Audio',
    desc: 'Automatically strips background fan hum and room noise, boosts vocal presence, and normalizes loudness for crisp mobile speakers.',
  },
  {
    icon: Languages,
    title: '12-Language Transcripts & Captions',
    desc: 'Create captions in English, Hindi (हिन्दी), Spanish, French, Arabic, Japanese, and 6 more languages—translated directly from your clip.',
  },
  {
    icon: Subtitles,
    title: '14 Animated Viral Caption Presets',
    desc: 'Word-level Faster-Whisper timestamps power Classic, Pop-In, Minimalist Glass, Karaoke, Hormozi Bounce, Glitch Cyber, and more.',
  },
  {
    icon: Zap,
    title: 'Zero-Cost Start · No Card Required',
    desc: 'Start immediately with 5 free AI clips every single day. Need 4K watermark-free exports? Unlock Pro (₹299) or Studio (₹1,200) via 0%-fee UPI.',
  },
];

function GoogleButton({ onClick, loading, label = 'Continue with Google' }) {
  return (
    <button
      type="button"
      disabled={loading}
      onClick={onClick}
      className="flex w-full items-center justify-center gap-3 rounded-2xl bg-slate-900 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-slate-900/15 transition hover:bg-slate-800 active:scale-[0.99] disabled:opacity-60"
    >
      <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#EA4335"
          d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.8 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
        />
      </svg>
      <span>{loading ? 'Connecting with Google...' : label}</span>
    </button>
  );
}

export default function AuthScreen({ onGoogleSignIn, loading, error }) {
  return (
    <div className="min-h-screen px-3 sm:px-4 py-6 sm:py-10">
      <div className="mx-auto max-w-6xl space-y-8 sm:space-y-10">
        {/* HERO SECTION: Instant Google Sign-In + Visual 16:9->9:16 Showcase Image */}
        <section className="glass-card-lg p-5 sm:p-8 md:p-10">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-6">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50/90 px-3.5 py-1 text-xs font-bold text-indigo-600 border border-indigo-100">
                <Sparkles className="h-3.5 w-3.5" />
                VyralClipper · 100% Zero-Cost AI Video Studio
              </span>

              <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl lg:text-[42px] lg:leading-[1.15]">
                Turn long videos into{' '}
                <span className="bg-gradient-to-r from-indigo-600 to-sky-500 bg-clip-text text-transparent">
                  viral 9:16 shorts
                </span>{' '}
                in one click
              </h1>

              <p className="mt-3.5 text-sm sm:text-base leading-relaxed text-slate-600">
                Upload any podcast, interview, or tutorial (or paste a link). Our AI finds the most engaging viral moments, reframes speakers vertically, enhances studio audio, and burns animated captions in 12 languages.
              </p>

              <ul className="mt-4 space-y-2 text-xs sm:text-sm text-slate-700">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                  <span>5 free AI-edited clips every day—no credit card needed</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                  <span>14 animated caption presets in English, Hindi &amp; 10 more languages</span>
                </li>
              </ul>

              <div className="mt-6 max-w-md">
                <GoogleButton onClick={onGoogleSignIn} loading={loading} />
                <div className="mt-2.5 flex items-center justify-center sm:justify-start gap-1.5 text-xs text-slate-500">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                  <span>Instant Google Sign-In · Ready in 3 seconds</span>
                </div>

                {error && (
                  <p className="mt-3 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 border border-rose-200">
                    {error}
                  </p>
                )}
              </div>
            </div>

            {/* Hero Visual Image */}
            <div className="lg:col-span-6">
              <div className="rounded-3xl bg-white/75 p-2.5 sm:p-3 border border-white shadow-glass">
                <img
                  src="/showcase-reframe.svg"
                  alt="16:9 horizontal video reframed automatically into a 9:16 vertical short with AI face tracking and captions"
                  className="block w-full h-auto rounded-2xl"
                />
              </div>
            </div>
          </div>
        </section>

        {/* SPONSORED SLIDESHOW */}
        <AdBanner />

        {/* CAPTION STYLES VISUAL GALLERY */}
        <section className="glass-card-lg p-5 sm:p-8">
          <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1 text-[11px] font-bold text-sky-700 border border-sky-100">
                <Subtitles className="h-3.5 w-3.5" />
                14 Animated Subtitle Styles
              </span>
              <h2 className="mt-2.5 text-2xl font-extrabold text-slate-900">
                Studio-quality captions that keep viewers watching
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-600">
                Every caption is synced word-by-word with Faster-Whisper and burned crisply into your vertical MP4—even in Hindi, Arabic, and European scripts.
              </p>
            </div>
          </div>

          <div className="flex gap-3.5 overflow-x-auto pb-2 snap-x snap-mandatory sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:overflow-visible sm:pb-0">
            {CAPTION_GALLERY.map((item) => (
              <div
                key={item.title}
                className="min-w-[215px] snap-start sm:min-w-0 rounded-2xl bg-white/75 p-2.5 border border-white/90 shadow-sm transition hover:shadow-md"
              >
                <img
                  src={item.src}
                  alt={`${item.title} caption style example`}
                  loading="lazy"
                  className="block w-full h-auto rounded-xl"
                />
                <div className="mt-2.5 px-1 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                  <span className="shrink-0 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 border border-indigo-100">
                    {item.badge}
                  </span>
                </div>
                <p className="mt-1 px-1 pb-1 text-xs text-slate-600">{item.subtitle}</p>
              </div>
            ))}
          </div>
        </section>

        {/* WHY CHOOSE US */}
        <section className="glass-card-lg p-5 sm:p-8">
          <div className="text-center max-w-2xl mx-auto mb-7">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3.5 py-1 text-[11px] font-bold text-emerald-700 border border-emerald-100">
              <Crown className="h-3.5 w-3.5" />
              Why Choose VyralClipper
            </span>
            <h2 className="mt-3 text-2xl sm:text-3xl font-extrabold text-slate-900">
              Built for creators who want OpusClip results at zero cost
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-slate-600">
              No heavy timeline editing, no expensive monthly dollar subscriptions—just upload, pick your viral hook, choose a caption language, and export.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {WHY_CHOOSE_US.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-2xl bg-white/75 p-5 border border-white/90 shadow-sm"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-50 to-sky-50 text-indigo-600 border border-indigo-100/70">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-3 text-sm font-extrabold text-slate-900">{feat.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{feat.desc}</p>
                </div>
              );
            })}
          </div>

          {/* Bottom Conversion CTA */}
          <div className="mt-8 flex flex-col items-center rounded-2xl bg-white/70 p-5 sm:p-6 text-center border border-white">
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
              Ready to create your first 5 viral shorts today?
            </h3>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">
              Sign in with Google to open the AI Studio—takes less than 5 seconds.
            </p>
            <div className="mt-4 w-full max-w-sm">
              <GoogleButton
                onClick={onGoogleSignIn}
                loading={loading}
                label="Start Free with Google"
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
