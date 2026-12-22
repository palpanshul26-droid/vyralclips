import React from 'react';

export function HeroReframeVisual() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 800 440"
      role="img"
      aria-label="16:9 horizontal video reframed automatically into a 9:16 vertical short with AI face tracking and captions"
      className="block w-full h-auto rounded-2xl"
    >
      <defs>
        <linearGradient id="heroBgGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#EEF2FF" />
          <stop offset="50%" stopColor="#E0F2FE" />
          <stop offset="100%" stopColor="#F5F3FF" />
        </linearGradient>
        <linearGradient id="heroScreen16" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id="heroScreen9" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#312E81" />
          <stop offset="55%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#020617" />
        </linearGradient>
        <linearGradient id="heroPill" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#0EA5E9" />
        </linearGradient>
      </defs>

      <rect width="800" height="440" rx="28" fill="url(#heroBgGrad)" />

      {/* Left 16:9 Horizontal Video */}
      <rect x="34" y="88" width="350" height="210" rx="20" fill="url(#heroScreen16)" stroke="#FFFFFF" strokeWidth="4" />
      <rect x="54" y="108" width="310" height="170" rx="12" fill="#1E293B" />
      <circle cx="152" cy="184" r="32" fill="#334155" />
      <path d="M108 265 C108 228 196 228 196 265" fill="#475569" />
      {/* Active Speaker + Face Track Box */}
      <circle cx="268" cy="176" r="30" fill="#FDBA74" />
      <path d="M222 265 C222 222 314 222 314 265" fill="#6366F1" />
      <rect x="218" y="128" width="100" height="122" rx="12" fill="none" stroke="#38BDF8" strokeWidth="3" strokeDasharray="7 4" />
      <rect x="224" y="114" width="88" height="20" rx="10" fill="#0EA5E9" />
      <text x="268" y="128" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="10" fontWeight="700" fill="#FFFFFF">
        FACE TRACK
      </text>

      <rect x="34" y="314" width="160" height="30" rx="15" fill="#FFFFFF" />
      <text x="114" y="333" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="12" fontWeight="700" fill="#334155">
        16:9 Long Video
      </text>

      {/* Center AI Arrow & Badges */}
      <path d="M402 193 L472 193" stroke="url(#heroPill)" strokeWidth="6" strokeLinecap="round" />
      <polygon points="468,181 492,193 468,205" fill="#0EA5E9" />
      <rect x="394" y="140" width="104" height="30" rx="15" fill="url(#heroPill)" />
      <text x="446" y="159" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="12" fontWeight="700" fill="#FFFFFF">
        AI Reframe
      </text>
      <rect x="394" y="218" width="104" height="28" rx="14" fill="#FFFFFF" stroke="#C7D2FE" strokeWidth="1.5" />
      <text x="446" y="236" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="11" fontWeight="700" fill="#4338CA">
        -14 LUFS Voice
      </text>

      {/* Right 9:16 Vertical Phone Short */}
      <rect x="524" y="30" width="222" height="380" rx="34" fill="#0F172A" stroke="#FFFFFF" strokeWidth="6" />
      <rect x="536" y="42" width="198" height="356" rx="26" fill="url(#heroScreen9)" />
      <rect x="605" y="50" width="60" height="10" rx="5" fill="#020617" />
      <circle cx="635" cy="175" r="44" fill="#FDBA74" />
      <path d="M565 315 C565 245 705 245 705 315" fill="#6366F1" />

      <rect x="550" y="74" width="114" height="24" rx="12" fill="url(#heroPill)" />
      <text x="607" y="90" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="11" fontWeight="800" fill="#FFFFFF">
        94/100 VIRAL
      </text>
      <rect x="670" y="74" width="50" height="24" rx="12" fill="#10B981" />
      <text x="695" y="90" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="10" fontWeight="800" fill="#FFFFFF">
        9:16
      </text>

      <rect x="554" y="318" width="162" height="44" rx="12" fill="#020617" fillOpacity="0.72" />
      <text x="635" y="338" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="15" fontWeight="900" fill="#FACC15">
        THIS HOOK
      </text>
      <text x="635" y="355" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="14" fontWeight="900" fill="#4ADE80">
        WENT VIRAL
      </text>
    </svg>
  );
}

export function CaptionCardVisual({ variant }) {
  if (variant === 'hormozi') {
    return (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 480" className="block w-full h-auto rounded-xl">
        <defs>
          <linearGradient id="cBg1" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1E1B4B" />
            <stop offset="55%" stopColor="#312E81" />
            <stop offset="100%" stopColor="#090D16" />
          </linearGradient>
        </defs>
        <rect width="360" height="480" rx="24" fill="url(#cBg1)" />
        <circle cx="180" cy="175" r="60" fill="#FDBA74" />
        <path d="M92 350 C92 260 268 260 268 350" fill="#4F46E5" />
        <rect x="18" y="18" width="144" height="28" rx="14" fill="#FACC15" />
        <text x="90" y="36" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="11" fontWeight="800" fill="#0F172A">
          HORMOZI BOUNCE
        </text>
        <text x="180" y="378" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="32" fontWeight="900" stroke="#000000" strokeWidth="6" paintOrder="stroke" fill="#FACC15">
          STOP SCROLLING
        </text>
        <text x="180" y="420" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="32" fontWeight="900" stroke="#000000" strokeWidth="6" paintOrder="stroke" fill="#4ADE80">
          WATCH THIS!
        </text>
      </svg>
    );
  }

  if (variant === 'neon') {
    return (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 480" className="block w-full h-auto rounded-xl">
        <defs>
          <linearGradient id="cBg2" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#042F2E" />
            <stop offset="55%" stopColor="#0F172A" />
            <stop offset="100%" stopColor="#020617" />
          </linearGradient>
        </defs>
        <rect width="360" height="480" rx="24" fill="url(#cBg2)" />
        <circle cx="180" cy="175" r="60" fill="#FED7AA" />
        <path d="M92 350 C92 260 268 260 268 350" fill="#0D9488" />
        <rect x="18" y="18" width="118" height="28" rx="14" fill="#22D3EE" />
        <text x="77" y="36" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="11" fontWeight="800" fill="#0F172A">
          NEON GLOW
        </text>
        <text x="180" y="378" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="32" fontWeight="900" fill="#ECFEFF" stroke="#06B6D4" strokeWidth="4" paintOrder="stroke">
          GROW 10X
        </text>
        <text x="180" y="420" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="30" fontWeight="900" fill="#22D3EE">
          ON SHORTS
        </text>
      </svg>
    );
  }

  if (variant === 'karaoke') {
    return (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 480" className="block w-full h-auto rounded-xl">
        <defs>
          <linearGradient id="cBg3" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1E293B" />
            <stop offset="60%" stopColor="#334155" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
        </defs>
        <rect width="360" height="480" rx="24" fill="url(#cBg3)" />
        <circle cx="180" cy="175" r="60" fill="#FDE68A" />
        <path d="M92 350 C92 260 268 260 268 350" fill="#0284C7" />
        <rect x="18" y="18" width="160" height="28" rx="14" fill="#10B981" />
        <text x="98" y="36" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="11" fontWeight="800" fill="#FFFFFF">
          KARAOKE HIGHLIGHT
        </text>
        <text x="180" y="378" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="30" fontWeight="900" stroke="#0F172A" strokeWidth="5" paintOrder="stroke">
          <tspan fill="#FACC15">ZERO COST </tspan>
          <tspan fill="#FFFFFF">AI</tspan>
        </text>
        <text x="180" y="418" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="30" fontWeight="900" stroke="#0F172A" strokeWidth="5" paintOrder="stroke" fill="#FFFFFF">
          VIRAL CLIPS
        </text>
      </svg>
    );
  }

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 480" className="block w-full h-auto rounded-xl">
      <defs>
        <linearGradient id="cBg4" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#3B0764" />
          <stop offset="55%" stopColor="#1E1B4B" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
      </defs>
      <rect width="360" height="480" rx="24" fill="url(#cBg4)" />
      <circle cx="180" cy="175" r="60" fill="#FDBA74" />
      <path d="M92 350 C92 260 268 260 268 350" fill="#7C3AED" />
      <rect x="18" y="18" width="156" height="28" rx="14" fill="#FFFFFF" fillOpacity="0.92" />
      <text x="96" y="36" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="11" fontWeight="800" fill="#1E1B4B">
        HINDI &amp; 11 MORE
      </text>
      <rect x="28" y="346" width="304" height="82" rx="18" fill="#0F172A" fillOpacity="0.82" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="2" />
      <text x="180" y="382" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="22" fontWeight="800" fill="#FFFFFF">
        यह वीडियो वायरल होगा!
      </text>
      <text x="180" y="410" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="13" fontWeight="700" fill="#38BDF8">
        EN · HI · ES · FR · AR · JA +6
      </text>
    </svg>
  );
}
