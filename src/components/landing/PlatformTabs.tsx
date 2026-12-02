"use client";

import { Code2, GraduationCap, HeartHandshake } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { CodicMascot } from "@/components/assistant/CodicMascot";
import type { Dictionary } from "@/i18n/dictionaries/ru";

type Tab = Dictionary["landing"]["platform"]["tabs"][number];

const ICONS = {
  student: <Code2 size={18} />,
  parent: <HeartHandshake size={18} />,
  teacher: <GraduationCap size={18} />,
  codic: <CodicMascot size={20} />,
};

/** The four cabinets of the platform; a tab shows its screenshot once the owner has added one. */
export function PlatformTabs({ tabs, shots, shotAlt }: { tabs: Tab[]; shots: Record<string, string>; shotAlt: string }) {
  const [active, setActive] = useState(tabs[0]?.key ?? "");
  const tab = tabs.find((item) => item.key === active) ?? tabs[0];
  const shot = shots[tab.key];

  return (
    <div>
      <div role="tablist" className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-center">
        {tabs.map((item) => (
          <button
            key={item.key}
            role="tab"
            type="button"
            id={`tab-${item.key}`}
            aria-selected={item.key === tab.key}
            aria-controls="platform-panel"
            onClick={() => setActive(item.key)}
            className={`flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2 font-bold transition-colors ${
              item.key === tab.key ? "bg-white text-navy" : "bg-white/10 text-white hover:bg-white/15"
            }`}
          >
            {ICONS[item.key as keyof typeof ICONS]}
            {item.label}
          </button>
        ))}
      </div>
      <div id="platform-panel" role="tabpanel" aria-labelledby={`tab-${tab.key}`} className="mx-auto mt-6 max-w-3xl">
        <p className="text-center text-base text-white/90 md:text-lg">{tab.text}</p>
        {shot && (
          <Image
            src={shot}
            alt={shotAlt.replace("{tab}", tab.label)}
            width={1200}
            height={750}
            loading="lazy"
            className="mt-6 w-full rounded-2xl ring-1 ring-white/15"
          />
        )}
      </div>
    </div>
  );
}
