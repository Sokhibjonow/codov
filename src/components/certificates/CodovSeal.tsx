/** The round codov seal on certificates: the four-shape symbol inside a ring of text. */
export function CodovSeal({ text, className = "" }: { text: string; className?: string }) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true" className={className}>
      <defs>
        <path id="codov-seal-ring" d="M60 60m-47 0a47 47 0 1 1 94 0a47 47 0 1 1 -94 0" />
      </defs>
      <circle cx="60" cy="60" r="57" fill="none" stroke="#D9502A" strokeWidth="2.6" />
      <circle cx="60" cy="60" r="53.5" fill="none" stroke="#D9502A" strokeWidth="0.8" />
      <circle cx="60" cy="60" r="38" fill="none" stroke="#D9502A" strokeWidth="0.8" />
      <text fill="#D9502A" fontSize="8.4" fontWeight="800" letterSpacing="1.1">
        <textPath href="#codov-seal-ring" textLength="292" lengthAdjust="spacing">
          {text}
        </textPath>
      </text>
      {/* the brand symbol: square, two quarter circles, circle */}
      <g transform="translate(60 60) scale(0.105) translate(-512 -512)">
        <rect x="302" y="302" width="200" height="200" rx="20" fill="#141B2D" />
        <path d="M522 502 A200 200 0 0 1 722 302 L722 502 Z" fill="#D9502A" />
        <path d="M302 522 L502 522 L502 722 A200 200 0 0 1 302 522 Z" fill="#D9502A" />
        <rect x="522" y="522" width="200" height="200" rx="100" fill="#141B2D" />
      </g>
    </svg>
  );
}
