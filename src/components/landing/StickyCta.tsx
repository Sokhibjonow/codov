"use client";

import { useEffect, useState } from "react";
import { track } from "@/lib/analytics";

/**
 * Phones only: the sign-up button pinned to the bottom once the first screen's button has scrolled away,
 * hidden again while the form itself is on screen.
 */
export function StickyCta({ label, href }: { label: string; href: string }) {
  const [heroVisible, setHeroVisible] = useState(true);
  const [formVisible, setFormVisible] = useState(false);

  useEffect(() => {
    const hero = document.getElementById("hero-cta");
    const form = document.getElementById("yozilish");
    if (!("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === hero) setHeroVisible(entry.isIntersecting);
        if (entry.target === form) setFormVisible(entry.isIntersecting);
      }
    });
    if (hero) observer.observe(hero);
    if (form) observer.observe(form);
    return () => observer.disconnect();
  }, []);

  const shown = !heroVisible && !formVisible;
  return (
    <div
      aria-hidden={!shown}
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur transition-transform duration-200 md:hidden ${
        shown ? "translate-y-0" : "pointer-events-none translate-y-full"
      }`}
    >
      <a href={href} tabIndex={shown ? 0 : -1} onClick={() => track("cta_click", { place: "sticky" })} className="cta w-full">
        {label}
      </a>
    </div>
  );
}
