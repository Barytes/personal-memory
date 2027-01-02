// A small landscape for the empty chat, drawn in layers from the ridge to the meadow.
export function Landscape() {
  let seed = 41
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const tree = (x: number, y: number, h: number, c: string, key: number) => {
    const branches = [0, 1, 2, 3, 4, 5].map((i) => {
      const w = (i * 2 + 6) * (0.8 + next() * 0.3),
        top = i * 12
      return <path key={i} d={`M0 ${top} l${-w} ${17 + next() * 10} 4 -2 -5 6 11 -3 5 3 ${w - 6} -2 4 2 Z`} />
    })
    return (
      <g key={key} transform={`translate(${x} ${y - h}) scale(${h / 100})`} fill={c}>
        <path d="M-1 100V20H1L2 100Z" />
        {branches}
      </g>
    )
  }
  return (
    <svg viewBox="0 0 540 216" className="landscape" aria-hidden="true">
      <defs>
        <filter id="paper">
          <feTurbulence type="fractalNoise" baseFrequency=".49" numOctaves="3" stitchTiles="stitch" />
        </filter>
        <radialGradient id="fade">
          <stop offset=".52" stopColor="white" />
          <stop offset=".8" stopColor="white" stopOpacity=".82" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </radialGradient>
        <mask id="edges">
          <ellipse cx="270" cy="110" rx="267" ry="106" fill="url(#fade)" />
        </mask>
        <linearGradient id="sky" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#fef8dd" stopOpacity="0" />
          <stop offset=".8" stopColor="#ffdfa8" />
        </linearGradient>
      </defs>
      <g mask="url(#edges)">
        <path d="M5 10H535V160H5Z" fill="url(#sky)" />
        <circle cx="269" cy="70" r="38" fill="#eea15b" />
        <path fill="#fdf5d6" d="M100 68q18-6 37-5 22-17 47 0l65 6zm203 14 48-6q30-14 36-3 24-8 43 8Z" />
        <path
          fill="#d0d4bb"
          d="M0 91 50 72 93 80 131 57 171 76 191 73 231 94 284 87 335 53 358 62 373 58 421 79 467 56 540 101V180H0Z"
        />
        <path
          fill="#b0beab"
          d="M0 68 47 55 83 81 125 72 146 84 164 82 228 103 260 112 313 87 344 81 376 67 414 91 440 83 511 86 540 60V170H0Z"
        />
        <path
          fill="#849e8b"
          d="M0 72Q56 57 127 93L186 99 242 120Q313 108 363 91L405 94 481 72 540 69V175H0Z"
        />
        <path fill="#ecdfad" d="M128 131Q250 116 410 118L436 159H118Z" />
        {Array.from({ length: 95 }, (_, i) => {
          const x = 39 + next() * 464
          return tree(x, 125 + Math.sin(x / 31) * 7, 10 + next() * 22, '#698875', i)
        })}
        <path fill="#96a878" d="M-5 108Q48 82 145 121T327 134Q450 82 550 117V185H0Z" />
        <path fill="#d4cc83" d="M40 148Q227 109 319 141T509 120V186H0Z" />
        <path fill="#76905f" d="M229 156Q364 106 515 134L495 194 308 188Z" />
        {[94, 106, 135, 147, 165, 191, 201, 336, 364, 386, 398, 421, 459].map((x, i) =>
          tree(x, 136 + next() * 24, 34 + next() * 60, i % 3 ? '#395f4d' : '#54755b', i),
        )}
        <g transform="translate(229 96)">
          <path d="M2 21 22 3h47l16 19v25H2Z" fill="#fdf0cd" />
          <path d="M39 22h46v25H39Z" fill="#deb984" />
          <path d="M58 12V-3h8v16" fill="#844e36" />
          <path d="M-3 24 20 1H70l21 23H38L20 6 2 25Z" fill="#b25e35" />
          <path d="M-3 24 20 1l20 22h51" stroke="#6d4634" strokeWidth="3" fill="none" />
          <path fill="#4d5444" d="M15 47V29h10v18M48 28h9v10h-9zm18 0h9v10h-9zM17 14h6v6h-6z" />
          <path d="M61 -6q6-8-1-13t6-14" stroke="#faf5df" strokeWidth="3" fill="none" opacity=".85" />
        </g>
        <path fill="#9eae67" d="M71 172Q177 132 258 142Q314 148 417 165L373 234H97Z" />
        <path fill="#f3dfa1" d="M245 141Q285 154 253 163T258 200L307 211Q226 181 269 167T252 141" />
        <path fill="#4e7756" d="M0 164Q137 121 242 174L92 217H0ZM305 178Q461 121 540 155V223H305Z" />
        <path fill="#2f594a" d="M0 191Q108 107 252 208L209 230H0ZM288 217Q441 127 550 175V229Z" />
        {Array.from({ length: 165 }, (_, i) => {
          const x = 45 + next() * 450,
            y = 148 + next() * 55
          if (Math.abs(x - 270) < 37) return null
          return (
            <path
              key={i}
              stroke={i % 3 ? '#e1c578' : '#f6e8b7'}
              strokeWidth={1 + next() * 2}
              d={`M${x} ${y}l2 -3`}
            />
          )
        })}
        {[
          [166, 45],
          [186, 32],
          [208, 41],
          [322, 25],
        ].map(([x, y], i) => (
          <path
            key={i}
            d={`M${x} ${y}q6 0 8 4 3-6 9-7`}
            stroke="#415b4b"
            strokeWidth="1.8"
            strokeLinecap="round"
            fill="none"
          />
        ))}
        <path filter="url(#paper)" opacity=".32" d="M0 0H540V216H0Z" />
      </g>
    </svg>
  )
}
