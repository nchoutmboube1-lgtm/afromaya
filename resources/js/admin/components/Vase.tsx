import { useId } from 'react'

const outline = 'M106 26Q160 40 214 26L206 62Q204 84 226 100C282 132 304 168 300 206C296 262 252 300 226 328L94 328C68 300 24 262 20 206C16 168 38 132 94 100Q116 84 114 62Z'

/** The pot from the logo, filled to `ratio` of the goal. */
export function Vase({ ratio, label }: { ratio: number; label: string }) {
  const clip = useId()
  const level = 330 - 285 * Math.max(0, Math.min(1, ratio))
  return (
    <svg className="vase" viewBox="0 0 320 340" role="img" aria-label={label}>
      <defs><clipPath id={clip}><path d={outline} /></clipPath></defs>
      <g clipPath={`url(#${clip})`}>
        <rect width="320" height="340" fill="#6e5230" />
        <g className="level" style={{ transform: `translateY(${level}px)` }}>
          <path className="wave" d="M0 8Q40-4 80 8T160 8T240 8T320 8T400 8T480 8V360H0Z" fill="#dba94f" />
        </g>
        <path d="M108 48Q160 60 212 48M110 66Q160 78 210 66M104 86Q160 100 216 86M70 108Q160 130 250 108M40 130Q160 158 280 130M10 226Q160 262 310 226M20 248Q160 284 300 248M34 270Q160 304 286 270M52 292Q160 322 268 292" fill="none" stroke="#2b1b0e" strokeWidth="4" />
        <path d="M10 150Q160 184 310 150V206Q160 240 10 206Z" fill="#2b1b0e" />
        <path d="M14 188L34 166L56 198L78 172L100 206L122 178L142 210L162 180L182 210L202 178L222 206L244 172L266 198L288 166L306 188" fill="none" stroke="#f0c878" strokeWidth="8" />
      </g>
      <path d={outline} fill="none" stroke="#2b1b0e" strokeWidth="7" strokeLinejoin="round" />
      <ellipse cx="160" cy="24" rx="57" ry="12" fill="#2b1b0e" stroke="#dba94f" strokeWidth="5" />
    </svg>
  )
}
