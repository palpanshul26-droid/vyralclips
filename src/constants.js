export const UPI_CONFIG = {
  upiId: import.meta.env.VITE_UPI_ID || '6386084198@fam',
  payeeName: import.meta.env.VITE_UPI_PAYEE_NAME || 'Vyral',
};

export const PLANS = {
  free: {
    id: 'free',
    name: 'Free',
    shortName: 'FREE',
    priceInr: 0,
    amountFormatted: '0.00',
    dailyClipLimit: 5,
    exportQuality: '1080p',
    qualityLabel: '1080p (Watermark)',
    watermark: true,
    allowedTiers: ['free'],
    availableQualities: ['1080p'],
    features: [
      '5 AI viral clips / day',
      '1080p export (VyralClipper watermark)',
      'AI 9:16 Face Reframe',
      'Basic AI Audio Enhance (-14 LUFS)',
      '4 Free Animated Caption Styles',
    ],
  },
  pro_299: {
    id: 'pro_299',
    name: 'Pro Pack',
    shortName: 'PRO_299',
    priceInr: 299,
    amountFormatted: '299.00',
    dailyClipLimit: 20,
    exportQuality: '4k',
    qualityLabel: 'Up to 4K (No Watermark)',
    watermark: false,
    allowedTiers: ['free', 'pro'],
    availableQualities: ['1080p', '4k'],
    popular: true,
    features: [
      '20 AI viral clips / day',
      'Up to 4K export · No Watermark',
      'Full AI Reframe + Studio Voice Enhance',
      'Pro Animations (Hormozi, Neon, Kinetic...)',
      'Priority zero-fee UPI unlock',
    ],
  },
  studio_1200: {
    id: 'studio_1200',
    name: 'Studio Membership',
    shortName: 'STUDIO_1200',
    priceInr: 1200,
    amountFormatted: '1200.00',
    dailyClipLimit: 100,
    exportQuality: '4k60',
    qualityLabel: '4K 60fps (No Watermark)',
    watermark: false,
    allowedTiers: ['free', 'pro', 'studio'],
    availableQualities: ['1080p', '4k', '4k60'],
    features: [
      '100 AI viral clips / day',
      '4K 60fps Ultra-Crisp · No Watermark',
      'All Pro + 5 Studio Premium Animations',
      'Priority Queue & Batch Export Ready',
      'Custom Editorial Font Preset',
    ],
  },
};

export const PLAN_LIST = [PLANS.free, PLANS.pro_299, PLANS.studio_1200];

export function canUseTier(userPlanId, requiredTier) {
  const plan = PLANS[userPlanId] || PLANS.free;
  return plan.allowedTiers.includes(requiredTier);
}

export const WHISPER_MODELS = [
  { id: 'tiny', name: 'Whisper Tiny', hint: 'Fastest · Low RAM' },
  { id: 'base', name: 'Whisper Base', hint: 'Higher Accuracy' },
];

export const CAPTION_LANGUAGES = [
  { code: 'en', name: 'English', nativeName: 'English' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी' },
  { code: 'es', name: 'Spanish', nativeName: 'Español' },
  { code: 'fr', name: 'French', nativeName: 'Français' },
  { code: 'de', name: 'German', nativeName: 'Deutsch' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語' },
  { code: 'ko', name: 'Korean', nativeName: '한국어' },
  { code: 'zh', name: 'Chinese', nativeName: '中文' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский' },
  { code: 'id', name: 'Indonesian', nativeName: 'Bahasa Indonesia' },
];

export const CAPTION_STYLES = [
  // Free Tier (4)
  {
    id: 'classic_clean',
    name: 'Classic Clean',
    tier: 'free',
    badge: 'Free',
    description: 'Crisp white subtitles with balanced outline',
    previewClass: 'text-white font-bold drop-shadow-[0_2px_4px_rgba(15,23,42,0.9)]',
  },
  {
    id: 'pop_in_bold',
    name: 'Pop-In Bold',
    tier: 'free',
    badge: 'Free',
    description: 'Punchy uppercase words that scale in on cue',
    previewClass: 'text-white font-extrabold uppercase tracking-wide anim-pop-bounce drop-shadow-[0_3px_0_#0f172a]',
  },
  {
    id: 'minimalist_glass',
    name: 'Minimalist Glass',
    tier: 'free',
    badge: 'Free',
    description: 'Translucent slate pill backing with clean sans type',
    previewClass: 'text-white font-semibold bg-slate-900/65 backdrop-blur-md px-3 py-1 rounded-full border border-white/25',
  },
  {
    id: 'karaoke_highlight',
    name: 'Karaoke Highlight',
    tier: 'free',
    badge: 'Free',
    description: 'Word-by-word golden highlight synced to speech',
    previewClass: 'text-yellow-300 font-extrabold drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]',
  },

  // Pro ₹299 Tier (5)
  {
    id: 'hormozi_bounce',
    name: 'Hormozi Bounce',
    tier: 'pro',
    badge: 'Pro ₹299',
    description: 'High-retention green/yellow emphasis with spring bounce',
    previewClass: 'text-yellow-300 font-black uppercase anim-pop-bounce drop-shadow-[0_4px_0_#000]',
  },
  {
    id: 'neon_glow',
    name: 'Neon Glow',
    tier: 'pro',
    badge: 'Pro ₹299',
    description: 'Electric cyan glow outline for punchy hooks',
    previewClass: 'text-cyan-100 font-extrabold uppercase drop-shadow-[0_0_12px_rgba(34,211,238,0.95)]',
  },
  {
    id: 'kinetic_slide',
    name: 'Kinetic Slide',
    tier: 'pro',
    badge: 'Pro ₹299',
    description: 'Smooth upward slide-in with rapid fade transition',
    previewClass: 'text-white font-bold anim-slide-up drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]',
  },
  {
    id: 'typewriter_pulse',
    name: 'Typewriter Pulse',
    tier: 'pro',
    badge: 'Pro ₹299',
    description: 'Sequential word reveal with rhythmic cursor pulse',
    previewClass: 'font-mono text-white font-bold drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]',
  },
  {
    id: 'word_zoom',
    name: 'Word-by-Word Zoom',
    tier: 'pro',
    badge: 'Pro ₹299',
    description: 'Single-word spotlight zoom for fast-paced hooks',
    previewClass: 'text-white text-xl font-black uppercase anim-pop-bounce drop-shadow-[0_3px_0_#000]',
  },

  // Studio ₹1,200 Tier (5)
  {
    id: 'floating_3d_shadow',
    name: '3D Floating Shadow',
    tier: 'studio',
    badge: 'Studio ₹1200',
    description: 'Deep layered 3D drop shadow with lift motion',
    previewClass: 'text-white font-black anim-slide-up drop-shadow-[0_6px_0_rgba(15,23,42,0.95)]',
  },
  {
    id: 'glitch_cyber',
    name: 'Glitch Cyber',
    tier: 'studio',
    badge: 'Studio ₹1200',
    description: 'RGB split-flash impact styling for tech & gaming',
    previewClass: 'text-white font-black uppercase anim-cyber',
  },
  {
    id: 'split_color_viral',
    name: 'Split-Color Viral',
    tier: 'studio',
    badge: 'Studio ₹1200',
    description: 'Alternating coral & mint emphasis per keyword',
    previewClass: 'font-black uppercase text-rose-400 drop-shadow-[0_3px_0_#0f172a]',
  },
  {
    id: 'elastic_wave',
    name: 'Elastic Wave',
    tier: 'studio',
    badge: 'Studio ₹1200',
    description: 'Elastic overshoot bounce synced to cadence',
    previewClass: 'text-white font-extrabold anim-elastic drop-shadow-[0_3px_4px_rgba(0,0,0,0.9)]',
  },
  {
    id: 'custom_font_clean',
    name: 'Custom Font & No Watermark',
    tier: 'studio',
    badge: 'Studio ₹1200',
    description: 'Editorial serif-bold hybrid with clean frame',
    previewClass: 'font-serif text-amber-50 font-bold tracking-wide drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]',
  },
];
