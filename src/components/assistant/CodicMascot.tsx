/**
 * Codic, the helper's face: a small robot with a screen for a face. The eyes are the square and the
 * circle of the codov symbol. `happy` closes the eyes into smiling arcs (celebrations).
 */
export function CodicMascot({ size = 56, mood = "idle", className = "" }: { size?: number; mood?: "idle" | "happy"; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id="codic-head" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f58a63" />
          <stop offset="1" stopColor="#d9502a" />
        </linearGradient>
      </defs>
      {/* antenna */}
      <path d="M32 12V6" stroke="#d9502a" strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="5" r="3.6" fill="#f6f3ec" stroke="#d9502a" strokeWidth="2" />
      {/* ears */}
      <rect x="3" y="27" width="6" height="14" rx="3" fill="#b8411f" />
      <rect x="55" y="27" width="6" height="14" rx="3" fill="#b8411f" />
      {/* head and face screen */}
      <rect x="7" y="12" width="50" height="44" rx="15" fill="url(#codic-head)" />
      <rect x="13" y="19" width="38" height="29" rx="10" fill="#141b2d" />
      {mood === "happy" ? (
        <g stroke="#f6f3ec" strokeWidth="3" strokeLinecap="round" fill="none">
          <path d="M21 31q4-5 8 0" />
          <path d="M35 31q4-5 8 0" />
        </g>
      ) : (
        <g fill="#f6f3ec" className="codic-eyes">
          <rect x="21" y="26" width="7" height="7" rx="1.8" />
          <circle cx="40" cy="29.5" r="3.8" />
        </g>
      )}
      <path d={mood === "happy" ? "M26 38q6 6 12 0" : "M27 39q5 3.5 10 0"} stroke="#f07a57" strokeWidth="2.6" strokeLinecap="round" fill="none" />
    </svg>
  );
}
