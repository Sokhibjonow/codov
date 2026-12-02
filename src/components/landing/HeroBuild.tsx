import { CheckCircle2 } from "lucide-react";
import { CodicMascot } from "@/components/assistant/CodicMascot";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import { Circle, Quarter, Square } from "./fx/Shapes";

const BURST = [
  { dx: "-70px", dy: "-46px", r: "-120deg", shape: <Quarter size={14} color="#D9502A" /> },
  { dx: "64px", dy: "-52px", r: "140deg", shape: <Square size={11} color="#141B2D" /> },
  { dx: "86px", dy: "10px", r: "90deg", shape: <Circle size={10} color="#F07A57" /> },
  { dx: "-84px", dy: "14px", r: "-80deg", shape: <Square size={9} color="#F07A57" /> },
  { dx: "-30px", dy: "-70px", r: "60deg", shape: <Circle size={8} color="#141B2D" /> },
  { dx: "28px", dy: "-74px", r: "-60deg", shape: <Quarter size={12} color="#F07A57" /> },
];

/**
 * The first screen's product demo: three lines of code type themselves on the left and the page builds up
 * on the right — the title, the button, its colour, the passing tests and Codic's praise. Pure CSS (landing.css).
 */
export function HeroBuild({ t }: { t: Dictionary["landing"]["hero"] }) {
  const l1 = `<h1>${t.previewTitle}</h1>`;
  const l2 = `<button>${t.previewButton}</button>`;
  const l3 = "button { background: coral; }";
  const n = (text: string) => ({ "--n": text.length }) as React.CSSProperties;

  return (
    <div className="relative mx-auto w-full max-w-xl sm:pb-32" aria-hidden="true">
      <div className="overflow-hidden rounded-2xl bg-[#1b2236] shadow-2xl ring-1 ring-white/10">
        <div className="flex items-center gap-1.5 border-b border-white/10 px-4 py-3">
          <span className="size-3 rounded-full bg-[#ff5f57]" />
          <span className="size-3 rounded-full bg-[#febc2e]" />
          <span className="size-3 rounded-full bg-[#28c840]" />
          <span className="ml-3 rounded-md bg-white/10 px-2 py-0.5 font-mono text-xs text-white/70">index.html</span>
          <span className="rounded-md px-2 py-0.5 font-mono text-xs text-white/40">style.css</span>
        </div>
        <div className="min-h-[8rem] sm:min-h-[14rem]">
          {/* code */}
          <pre className="overflow-hidden p-4 font-mono text-[13px] leading-7 text-[#d4d4d4] sm:p-6 sm:text-[15px] sm:leading-8">
            <span className="mr-3 select-none text-white/25">1</span>
            <span className="inline-block align-top">
              <span style={n(l1)} className="hb-line hb-l1">
                <span className="text-[#f5957a]">&lt;h1&gt;</span>
                {t.previewTitle}
                <span className="text-[#f5957a]">&lt;/h1&gt;</span>
              </span>
            </span>
            {"\n"}
            <span className="mr-3 select-none text-white/25">2</span>
            <span className="inline-block align-top">
              <span style={n(l2)} className="hb-line hb-l2">
                <span className="text-[#f5957a]">&lt;button&gt;</span>
                {t.previewButton}
                <span className="text-[#f5957a]">&lt;/button&gt;</span>
              </span>
            </span>
            {"\n"}
            <span className="mr-3 select-none text-white/25">3</span>
            <span className="inline-block align-top">
              <span style={n(l3)} className="hb-line hb-l3">
                <span className="text-[#9cdcfe]">button</span> {"{ "}
                <span className="text-[#9cdcfe]">background</span>: <span className="text-[#ce9178]">coral</span>
                {"; }"}
              </span>
            </span>
            <span className="hb-caret ml-0.5 text-white" />
          </pre>
        </div>
      </div>

      {/* the page being built */}
      <div className="relative -mt-12 ml-auto mr-2 flex w-64 flex-col items-start gap-2 rounded-2xl bg-[#F6F3EC] p-4 sm:gap-3 sm:p-5 text-[#141B2D] shadow-2xl ring-1 ring-black/5 sm:absolute sm:-right-8 sm:bottom-0 sm:mr-0 sm:mt-0">
        <span className="absolute left-3 top-2 font-mono text-[10px] text-[#141B2D]/40">codov.uz/preview</span>
        <p className="hb-step hb-title mt-3 text-xl font-extrabold leading-tight">{t.previewTitle}</p>
        <span className="relative">
          <span className="hb-step hb-btn inline-block">
            <span className="hb-btn-paint inline-block rounded-lg bg-[#e8e3d8] px-4 py-2 text-sm font-bold">{t.previewButton}</span>
          </span>
          <span className="hb-burst pointer-events-none absolute left-1/2 top-1/2">
            {BURST.map((b, i) => (
              <span
                key={i}
                className="absolute -translate-x-1/2 -translate-y-1/2 opacity-0"
                style={{ "--dx": b.dx, "--dy": b.dy, "--r": b.r } as React.CSSProperties}
              >
                {b.shape}
              </span>
            ))}
          </span>
        </span>
        <p className="hb-step hb-tests flex items-center gap-1.5 rounded-full bg-[#15803d]/10 px-2.5 py-1 text-xs font-bold text-[#15803d]">
          <CheckCircle2 size={14} />
          {t.previewTests}
        </p>
        {/* Codic comes out to praise the finished page */}
        <div className="hb-step hb-codic flex items-end gap-2">
          <span className="shrink-0 rounded-full bg-white p-1 shadow-md">
            <CodicMascot size={32} mood="happy" />
          </span>
          <span className="rounded-2xl rounded-bl-sm bg-white px-3 py-1.5 text-sm font-bold shadow-md">{t.previewPraise}</span>
        </div>
      </div>
    </div>
  );
}
