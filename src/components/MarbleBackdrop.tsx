const PARTICLES = [
  { left: '5%', top: '16%', size: 6, delay: '0s', gold: false },
  { left: '14%', top: '68%', size: 5, delay: '1.1s', gold: true },
  { left: '28%', top: '24%', size: 5, delay: '2.1s', gold: false },
  { left: '44%', top: '82%', size: 6, delay: '0.6s', gold: true },
  { left: '62%', top: '12%', size: 5, delay: '1.8s', gold: false },
  { left: '76%', top: '62%', size: 6, delay: '2.8s', gold: true },
  { left: '89%', top: '28%', size: 6, delay: '0.9s', gold: false },
  { left: '94%', top: '79%', size: 4, delay: '1.5s', gold: true },
];

export function MarbleBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 overflow-hidden marble-canvas pointer-events-none select-none"
    >
      {/* Tactical subtle coordinate grid */}
      <div className="absolute inset-0 tactical-grid opacity-70" />

      {/* GPU-only subtle diagonal gold-magenta broadcast light sweep */}
      <div
        className="absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-[#D4AF37]/[0.09] to-transparent animate-light-sweep"
      />

      {/* Organic Carrara Marble Stone Clouds + Multi-layered Gold & Magenta Veins */}
      <svg
        className="absolute inset-0 w-full h-full opacity-75"
        viewBox="0 0 1920 1080"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id="goldVeinPrimary" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#D4AF37" stopOpacity="0" />
            <stop offset="28%" stopColor="#C89B3C" stopOpacity="0.34" />
            <stop offset="56%" stopColor="#E6007E" stopOpacity="0.18" />
            <stop offset="82%" stopColor="#D4AF37" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#D4AF37" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="goldVeinFine" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#C89B3C" stopOpacity="0" />
            <stop offset="45%" stopColor="#D4AF37" stopOpacity="0.3" />
            <stop offset="75%" stopColor="#E6007E" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#C89B3C" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="marbleShadowVein" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#B8A992" stopOpacity="0" />
            <stop offset="50%" stopColor="#B8A992" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#B8A992" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Soft stone fissures */}
        <path
          d="M-60 90 C 260 190, 520 40, 880 180 C 1240 310, 1520 110, 1980 230"
          fill="none"
          stroke="url(#marbleShadowVein)"
          strokeWidth="16"
        />
        <path
          d="M-80 740 C 310 610, 680 860, 1100 660 C 1460 490, 1740 750, 2020 590"
          fill="none"
          stroke="url(#marbleShadowVein)"
          strokeWidth="22"
        />

        {/* Metallic gold & magenta veins */}
        <path
          d="M-80 170 C 320 250, 560 80, 960 210 C 1340 330, 1580 110, 2020 230"
          fill="none"
          stroke="url(#goldVeinPrimary)"
          strokeWidth="3"
        />
        <path
          d="M-40 205 C 340 280, 590 120, 975 238 C 1350 350, 1600 140, 2000 255"
          fill="none"
          stroke="url(#goldVeinFine)"
          strokeWidth="1.2"
        />
        <path
          d="M-120 560 C 260 440, 620 710, 1020 530 C 1390 360, 1680 620, 2040 480"
          fill="none"
          stroke="url(#goldVeinFine)"
          strokeWidth="2.4"
        />
        <path
          d="M 140 1120 C 420 820, 740 880, 1140 690 C 1480 530, 1720 790, 1980 680"
          fill="none"
          stroke="url(#goldVeinPrimary)"
          strokeWidth="2"
        />
      </svg>

      {/* Corner broadcast HUD brackets */}
      <div className="hidden lg:block absolute top-2.5 left-2.5 w-9 h-9 border-t-2 border-l-2 border-[#E6007E]/45" />
      <div className="hidden lg:block absolute top-2.5 right-2.5 w-9 h-9 border-t-2 border-r-2 border-[#D4AF37]/55" />
      <div className="hidden lg:block absolute bottom-2.5 left-2.5 w-9 h-9 border-b-2 border-l-2 border-[#D4AF37]/55" />
      <div className="hidden lg:block absolute bottom-2.5 right-2.5 w-9 h-9 border-b-2 border-r-2 border-[#E6007E]/45" />

      {/* Subtle parachute silhouettes */}
      <svg
        className="absolute top-20 right-[5%] w-24 h-24 text-[#E6007E]/[0.09] animate-float-slow"
        viewBox="0 0 64 64"
        fill="currentColor"
      >
        <path d="M32 6C16.5 6 6 16.5 6 28h52C58 16.5 47.5 6 32 6zm-20 24l18 20v6h4v-6l18-20h-4l-14 15.5V30h-4v15.5L16 30h-4z" />
      </svg>
      <svg
        className="absolute bottom-24 left-[3%] w-16 h-16 text-[#C89B3C]/[0.16] animate-float-slow"
        style={{ animationDelay: '2.2s' }}
        viewBox="0 0 64 64"
        fill="currentColor"
      >
        <path d="M32 6C16.5 6 6 16.5 6 28h52C58 16.5 47.5 6 32 6zm-20 24l18 20v6h4v-6l18-20h-4l-14 15.5V30h-4v15.5L16 30h-4z" />
      </svg>

      {/* Floating pink and gold particles (compositor-only) */}
      {PARTICLES.map((p, idx) => (
        <span
          key={idx}
          className={`absolute rounded-full animate-float-slow ${
            p.gold ? 'bg-[#D4AF37]/35' : 'bg-[#E6007E]/30'
          }`}
          style={{
            left: p.left,
            top: p.top,
            width: `${p.size}px`,
            height: `${p.size}px`,
            animationDelay: p.delay,
          }}
        />
      ))}
    </div>
  );
}
