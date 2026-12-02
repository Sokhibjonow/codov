"use client";

import { useEffect, useRef } from "react";
import { Circle, Quarter, Square } from "./Shapes";

/**
 * Big logo shapes drifting behind a dark section. The pointer nudges them by a few pixels, each at its own
 * depth, which gives the flat page a little room. Phones don't get them at all (battery, focus).
 */
export function FloatingShapes({ variant = "hero" }: { variant?: "hero" | "page" }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !window.matchMedia("(pointer: fine)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        el.style.setProperty("--mx", String((e.clientX / window.innerWidth - 0.5) * 2));
        el.style.setProperty("--my", String((e.clientY / window.innerHeight - 0.5) * 2));
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, []);

  const place = (style: React.CSSProperties) => ({ ...style }) as React.CSSProperties;
  return (
    <div ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 hidden overflow-hidden md:block">
      <span className="fx-shape" style={place({ right: "-3rem", top: "-2.5rem", "--depth": "18px", "--float": "11s" } as React.CSSProperties)}>
        <Quarter size={variant === "hero" ? 260 : 200} color="rgba(217,80,42,0.22)" rotate={90} />
      </span>
      <span className="fx-shape hidden md:block" style={place({ right: "34%", top: "12%", "--depth": "-12px", "--float": "8s", "--spin": "-12deg" } as React.CSSProperties)}>
        <Square size={46} color="rgba(246,243,236,0.08)" rotate={12} />
      </span>
      <span className="fx-shape" style={place({ left: "-2.5rem", bottom: "-3rem", "--depth": "10px", "--float": "13s" } as React.CSSProperties)}>
        <Circle size={variant === "hero" ? 170 : 130} color="rgba(240,122,87,0.12)" />
      </span>
      <span className="fx-shape hidden md:block" style={place({ left: "46%", bottom: "10%", "--depth": "-20px", "--float": "10s", "--spin": "20deg" } as React.CSSProperties)}>
        <Quarter size={34} color="rgba(240,122,87,0.35)" />
      </span>
    </div>
  );
}
