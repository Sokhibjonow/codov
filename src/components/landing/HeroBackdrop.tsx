"use client";

import { useEffect, useRef } from "react";

// The first screen's background: a mosaic of the logo's pieces. A few tiles slowly turn or breathe, and on
// computers a soft light follows the pointer and brings the tiles under it forward. Colours come from the
// theme (.hero-* variables in landing.css), so light and dark each get their own look.

const COLS = 20;
const ROWS = 12;
const CELL = 64;

type Tile = { x: number; y: number; kind: "square" | "quarter" | "circle"; rotate: number; tone: "a" | "b"; motion: "" | "turn" | "breathe"; delay: number };

/** Same pattern on the server and in the browser: a small deterministic hash instead of Math.random */
function tiles(): Tile[] {
  const out: Tile[] = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const h = (col * 73856093) ^ (row * 19349663);
      const pick = Math.abs(h) % 10;
      if (pick < 3) continue; // empty cells keep it airy
      const kind = pick < 5 ? "square" : pick < 8 ? "quarter" : "circle";
      const motionPick = Math.abs(h >> 4) % 7;
      out.push({
        x: col * CELL,
        y: row * CELL,
        kind,
        rotate: (Math.abs(h >> 2) % 4) * 90,
        tone: Math.abs(h >> 6) % 3 === 0 ? "b" : "a",
        motion: motionPick === 0 ? (kind === "circle" ? "breathe" : "turn") : "",
        delay: Math.abs(h >> 8) % 9,
      });
    }
  }
  return out;
}

const TILES = tiles();

function Piece({ t }: { t: Tile }) {
  const pad = 10;
  const size = CELL - pad * 2;
  const style = { "--d": `${t.delay}s` } as React.CSSProperties;
  const cls = `hero-tile tone-${t.tone} ${t.motion ? `tile-${t.motion}` : ""}`;
  const at = { transform: `translate(${t.x + pad}px, ${t.y + pad}px)` };
  if (t.kind === "square") {
    return (
      <g style={at}>
        <rect className={cls} style={style} width={size} height={size} rx={8} />
      </g>
    );
  }
  if (t.kind === "circle") {
    return (
      <g style={at}>
        <circle className={cls} style={style} cx={size / 2} cy={size / 2} r={size / 2} />
      </g>
    );
  }
  return (
    <g style={at}>
      <g style={{ transform: `rotate(${t.rotate}deg)`, transformOrigin: `${size / 2}px ${size / 2}px` }}>
        <path className={cls} style={style} d={`M0 ${size} A${size} ${size} 0 0 1 ${size} 0 L${size} ${size} Z`} />
      </g>
    </g>
  );
}

function Mosaic({ className }: { className: string }) {
  return (
    <svg className={className} viewBox={`0 0 ${COLS * CELL} ${ROWS * CELL}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {TILES.map((t, i) => (
        <Piece key={i} t={t} />
      ))}
    </svg>
  );
}

export function HeroBackdrop() {
  const ref = useRef<HTMLDivElement>(null);

  // The light under the pointer (computers only)
  useEffect(() => {
    const el = ref.current;
    if (!el || !window.matchMedia("(pointer: fine)").matches) return;
    const section = el.parentElement;
    if (!section) return;
    let frame = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = section.getBoundingClientRect();
        el.style.setProperty("--px", `${e.clientX - box.left}px`);
        el.style.setProperty("--py", `${e.clientY - box.top}px`);
        el.dataset.lit = "";
      });
    };
    const leave = () => delete el.dataset.lit;
    section.addEventListener("pointermove", move, { passive: true });
    section.addEventListener("pointerleave", leave);
    return () => {
      section.removeEventListener("pointermove", move);
      section.removeEventListener("pointerleave", leave);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={ref} className="hero-backdrop pointer-events-none absolute inset-0" aria-hidden="true">
      <Mosaic className="hero-mosaic absolute inset-0 size-full" />
      <Mosaic className="hero-mosaic-lit absolute inset-0 size-full" />
    </div>
  );
}
