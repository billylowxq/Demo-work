'use client'

/* Layered paper-cut KL skyline.

   Built as stacked SVG paths rather than an image so it stays crisp at
   any density and weighs nothing. Each depth layer drifts at its own
   rate — the parallax is what sells the layers as separate sheets of
   stock rather than one flat picture. All motion is transform-only. */

export default function PaperHero({ className = 'h-[208px]' }: { className?: string }) {
  return (
    <div
      className={`relative w-full overflow-hidden ${className}`}
      aria-hidden
    >
      <svg viewBox="0 0 390 208" preserveAspectRatio="xMidYMax slice" className="h-full w-full">
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#12294d" />
            <stop offset="100%" stopColor="#2b568e" />
          </linearGradient>
          <filter id="soft" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#12294d" floodOpacity="0.28" />
          </filter>
          <filter id="softer" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#12294d" floodOpacity="0.2" />
          </filter>
        </defs>

        {/* sky */}
        <rect width="390" height="208" fill="url(#sky)" />

        {/* far clouds */}
        <g className="drift-far" opacity="0.85">
          <path
            d="M-10 44c14-16 34-12 42-2 6-12 26-14 34-2 10-4 22 2 24 12 0 0-104 4-100-8z"
            fill="#e7dbc2"
            opacity="0.5"
          />
          <path
            d="M262 30c12-14 30-11 37-2 6-10 23-12 30-2 9-4 20 2 21 11 0 0-92 4-88-7z"
            fill="#e7dbc2"
            opacity="0.42"
          />
        </g>

        {/* near clouds */}
        <g className="drift">
          <path
            d="M60 68c10-12 26-9 32-1 5-9 20-10 26-1 7-3 17 1 18 9 0 0-79 3-76-7z"
            fill="#f1e7d3"
            opacity="0.55"
            filter="url(#softer)"
          />
        </g>

        {/* skyline — Petronas towers, KL Tower, blocks */}
        <g filter="url(#soft)">
          <path d="M0 150h390v58H0z" fill="#12294d" opacity="0" />

          {/* left blocks */}
          <path d="M6 126h26v34H6z" fill="#0e2245" />
          <path d="M36 112h20v48H36z" fill="#13294c" />
          <path d="M60 132h30v28H60z" fill="#0e2245" />

          {/* KL Tower */}
          <path d="M108 62l3 34h-6z" fill="#0e2245" />
          <path d="M100 96h22l-4 14h-14z" fill="#13294c" />
          <path d="M106 110h10v50h-10z" fill="#0e2245" />

          {/* Petronas twin towers */}
          <g fill="#13294c">
            <path d="M170 44l2 12h-4z" />
            <path d="M164 56h14v14h-14z" />
            <path d="M161 70h20v18h-20z" />
            <path d="M158 88h26v72h-26z" />
            <path d="M214 44l2 12h-4z" />
            <path d="M208 56h14v14h-14z" />
            <path d="M205 70h20v18h-20z" />
            <path d="M202 88h26v72h-26z" />
          </g>
          {/* skybridge */}
          <path d="M184 104h18v6h-18z" fill="#0e2245" />

          {/* right blocks */}
          <path d="M238 118h24v42h-24z" fill="#0e2245" />
          <path d="M266 134h20v26h-20z" fill="#13294c" />
          <path d="M292 108h26v52h-26z" fill="#0e2245" />
          <path d="M322 128h28v32h-28z" fill="#13294c" />
          <path d="M354 140h34v20h-34z" fill="#0e2245" />
        </g>

        {/* lit windows */}
        <g fill="#e0b877" opacity="0.75">
          <rect x="163" y="98" width="3" height="4" />
          <rect x="171" y="112" width="3" height="4" />
          <rect x="176" y="130" width="3" height="4" />
          <rect x="207" y="104" width="3" height="4" />
          <rect x="215" y="124" width="3" height="4" />
          <rect x="220" y="142" width="3" height="4" />
          <rect x="298" y="120" width="3" height="4" />
          <rect x="308" y="138" width="3" height="4" />
          <rect x="42" y="124" width="3" height="4" />
          <rect x="245" y="130" width="3" height="4" />
        </g>

        {/* mid layer — blue paper ridge */}
        <path
          d="M0 150c46-14 84 6 128-2s70-20 116-10 100 26 146 14v56H0z"
          fill="#3d6fa8"
          filter="url(#soft)"
        />

        {/* sand ridge — the shelf the bowl rests on */}
        <path
          d="M0 170c52-12 88 8 136 2s76-16 122-8 88 18 132 10v34H0z"
          fill="#d9c29b"
          filter="url(#softer)"
        />

        {/* steaming bowl, seated on the sand ridge */}
        <g className="bob" style={{ transformOrigin: '195px 180px' }}>
          {/* steam */}
          <path d="M180 150c4-9 12-9 8-19" stroke="#f1e7d3" strokeWidth="2.6" fill="none" opacity="0.5" strokeLinecap="round" />
          <path d="M195 146c4-10 13-10 9-21" stroke="#f1e7d3" strokeWidth="2.6" fill="none" opacity="0.62" strokeLinecap="round" />
          <path d="M210 150c4-9 12-9 8-19" stroke="#f1e7d3" strokeWidth="2.6" fill="none" opacity="0.45" strokeLinecap="round" />
          {/* noodles peeking over the rim */}
          <path d="M172 170c8-7 16-3 23-7s16-2 23 7z" fill="#e0b877" />
          {/* bowl */}
          <path d="M168 168h54l-7 22a10 10 0 01-10 7h-20a10 10 0 01-10-7z" fill="#fdf9f0" filter="url(#soft)" />
          <path d="M168 168h54v5h-54z" fill="#c0392b" />
          <path d="M180 182h30l-3 9h-24z" fill="#efe4cd" />
          {/* chopsticks */}
          <path d="M206 160l22-14" stroke="#b1743c" strokeWidth="3" strokeLinecap="round" />
          <path d="M210 164l22-14" stroke="#c8935a" strokeWidth="3" strokeLinecap="round" />
        </g>

        {/* foreground leaf ridge */}
        <path
          d="M0 194c58-10 96 6 150 0s84-12 128-6 78 12 112 8v12H0z"
          fill="#2e7d4f"
          opacity="0.92"
        />
      </svg>
    </div>
  )
}
