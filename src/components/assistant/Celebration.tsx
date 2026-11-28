"use client";

import { CheckCircle2, Loader2, PartyPopper, X } from "lucide-react";
import { useEffect, type CSSProperties } from "react";

/** A celebration on the page (not in the chat): big when every check passed, small for a step forward. */
export type Cheer = { id: number; size: "big" | "small"; title: string; text: string; pending?: boolean };

const BIG_MS = 12_000;
const SMALL_MS = 5_000;
const COLORS = ["var(--color-primary)", "var(--color-accent)", "var(--color-success)", "#f07a57", "#5b8def"];

// Fixed pieces, spread around the circle: the same burst every time, no randomness during render
const CONFETTI = Array.from({ length: 30 }, (_, i) => {
  const angle = (i / 30) * Math.PI * 2 + (i % 4) * 0.17;
  const distance = 80 + ((i * 37) % 90);
  return {
    dx: `${Math.round(Math.cos(angle) * distance * 1.7)}px`,
    dy: `${Math.round(Math.sin(angle) * distance + 60)}px`,
    r: `${(i * 47) % 360 + 180}deg`,
    color: COLORS[i % COLORS.length],
    size: 6 + (i % 3) * 2,
    round: i % 3 === 0,
    delay: (i % 6) * 35,
  };
});

export function Celebration({ cheer, name, closeLabel, onClose }: { cheer: Cheer; name: string; closeLabel: string; onClose: () => void }) {
  // Closes by itself; a new text (the helper's own words arriving) gives it the full time again
  useEffect(() => {
    const timer = setTimeout(onClose, cheer.size === "big" ? BIG_MS : SMALL_MS);
    return () => clearTimeout(timer);
  }, [cheer.id, cheer.size, cheer.text, onClose]);

  if (cheer.size === "small") {
    return (
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-16 z-[60] flex justify-center px-4 print:hidden">
        <div
          key={cheer.id}
          className="codic-pop pointer-events-auto flex max-w-full items-center gap-2 rounded-full border border-success/40 bg-surface py-2 pl-3 pr-4 text-sm font-bold shadow-lg"
        >
          <CheckCircle2 size={18} className="shrink-0 text-success" />
          <span className="min-w-0">{cheer.text}</span>
          <span className="shrink-0 text-xs font-semibold text-muted">· {name}</span>
        </div>
      </div>
    );
  }

  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-16 z-[60] flex justify-center px-4 print:hidden">
      <div key={cheer.id} className="codic-pop pointer-events-auto relative w-full max-w-md rounded-2xl border-2 border-primary bg-surface p-5 shadow-2xl">
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-8">
          {CONFETTI.map((piece, i) => (
            <span
              key={i}
              className={`codic-confetti absolute block ${piece.round ? "rounded-full" : "rounded-sm"}`}
              style={
                {
                  width: piece.size,
                  height: piece.round ? piece.size : piece.size * 1.6,
                  background: piece.color,
                  animationDelay: `${piece.delay}ms`,
                  "--dx": piece.dx,
                  "--dy": piece.dy,
                  "--r": piece.r,
                } as CSSProperties
              }
            />
          ))}
        </div>
        <div className="relative flex items-start gap-3">
          <span className="codic-bounce grid size-12 shrink-0 place-items-center rounded-full bg-primary text-white">
            <PartyPopper size={24} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-lg font-extrabold leading-tight">{cheer.title}</p>
            <p className="mt-1.5 text-sm leading-relaxed">{cheer.text}</p>
            <p className="mt-2 flex items-center gap-1.5 text-xs font-extrabold text-primary">
              {cheer.pending && <Loader2 size={12} className="animate-spin" />}— {name}
            </p>
          </div>
          <button type="button" onClick={onClose} className="btn btn-ghost -m-1 p-1" aria-label={closeLabel} title={closeLabel}>
            <X size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
