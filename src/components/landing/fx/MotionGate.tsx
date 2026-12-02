"use client";

import { useEffect } from "react";

/**
 * Pauses every animation inside a [data-motion] block while it is off screen, so the page does no
 * work for what nobody sees (see [data-paused] in landing.css).
 */
export function MotionGate() {
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const blocks = document.querySelectorAll<HTMLElement>("[data-motion]");
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) entry.target.toggleAttribute("data-paused", !entry.isIntersecting);
      },
      { rootMargin: "100px 0px" },
    );
    blocks.forEach((block) => observer.observe(block));
    return () => observer.disconnect();
  }, []);
  return null;
}
