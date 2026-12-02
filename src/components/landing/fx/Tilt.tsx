"use client";

import type { ReactNode } from "react";

/** Leans its card a few degrees toward the pointer (mouse only; see .tilt in landing.css). */
export function Tilt({ className = "", children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={`tilt ${className}`}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse") return;
        const box = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--tx", String(((e.clientX - box.left) / box.width - 0.5) * 2));
        e.currentTarget.style.setProperty("--ty", String(((e.clientY - box.top) / box.height - 0.5) * 2));
      }}
      onPointerLeave={(e) => {
        e.currentTarget.style.setProperty("--tx", "0");
        e.currentTarget.style.setProperty("--ty", "0");
      }}
    >
      {children}
    </div>
  );
}
