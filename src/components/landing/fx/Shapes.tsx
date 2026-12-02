// The four shapes of the codov logo as loose pieces: the site's illustrations are built from them.

type ShapeProps = { size?: number; color?: string; className?: string; rotate?: number };

export function Square({ size = 40, color = "#F6F3EC", className = "", rotate = 0 }: ShapeProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} style={{ rotate: `${rotate}deg` }} aria-hidden="true">
      <rect x="0" y="0" width="100" height="100" rx="12" fill={color} />
    </svg>
  );
}

/** Quarter circle: the two coral pieces of the logo */
export function Quarter({ size = 40, color = "#D9502A", className = "", rotate = 0 }: ShapeProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} style={{ rotate: `${rotate}deg` }} aria-hidden="true">
      <path d="M0 100 A100 100 0 0 1 100 0 L100 100 Z" fill={color} />
    </svg>
  );
}

export function Circle({ size = 40, color = "#F6F3EC", className = "" }: ShapeProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} aria-hidden="true">
      <circle cx="50" cy="50" r="50" fill={color} />
    </svg>
  );
}

const PIECES = [Square, Quarter, Circle, Quarter] as const;
const COLORS = ["#F07A57", "#D9502A", "#F6F3EC", "#141B2D"];

/** Shapes flying out of a point (see .burst in landing.css); deterministic, so server and browser agree */
export function Burst({ count = 14, spread = 160, dark = false }: { count?: number; spread?: number; dark?: boolean }) {
  return (
    <span className="burst" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.3;
        const distance = spread * (0.55 + ((i * 37) % 45) / 100);
        const Piece = PIECES[i % PIECES.length];
        const color = COLORS[(i + (dark ? 0 : 1)) % (dark ? 3 : 4)];
        return (
          <span
            key={i}
            style={
              {
                "--dx": `${Math.round(Math.cos(angle) * distance)}px`,
                "--dy": `${Math.round(Math.sin(angle) * distance)}px`,
                "--r": `${(i % 2 ? 1 : -1) * (90 + i * 25)}deg`,
                "--d": `${(i % 4) * 30}ms`,
              } as React.CSSProperties
            }
          >
            <Piece size={10 + (i % 3) * 6} color={color} />
          </span>
        );
      })}
    </span>
  );
}
