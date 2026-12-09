"use client";

import { Check, Code2, GraduationCap, HeartHandshake, Play, Sparkles } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { CodicMascot } from "@/components/assistant/CodicMascot";
import type { Dictionary } from "@/i18n/dictionaries/ru";

type Platform = Dictionary["landing"]["platform"];
type Key = "student" | "parent" | "teacher" | "codic";

const ICONS: Record<Key, React.ReactNode> = {
  student: <Code2 size={18} />,
  parent: <HeartHandshake size={18} />,
  teacher: <GraduationCap size={18} />,
  codic: <CodicMascot size={20} />,
};

const AUTO_MS = 6500;
const step = (i: number) => ({ "--i": i }) as React.CSSProperties;

function StudentScene({ m }: { m: Platform["mock"]["student"] }) {
  return (
    <div className="grid h-full gap-3 sm:grid-cols-[1.2fr_1fr]">
      <div className="scene-in space-y-2 rounded-xl bg-[#1b2236] p-4 font-mono text-[12px] leading-6 text-[#d4d4d4]">
        <p style={step(0)}><span className="text-[#f5957a]">&lt;h1&gt;</span>codov<span className="text-[#f5957a]">&lt;/h1&gt;</span></p>
        <p style={step(1)}><span className="text-[#f5957a]">&lt;button</span> <span className="text-[#9cdcfe]">class</span>=<span className="text-[#ce9178]">&quot;btn&quot;</span><span className="text-[#f5957a]">&gt;</span>OK<span className="text-[#f5957a]">&lt;/button&gt;</span></p>
        <p style={step(2)}><span className="text-[#9cdcfe]">.btn</span> {"{ "}<span className="text-[#9cdcfe]">background</span>: <span className="text-[#ce9178]">coral</span>; {"}"}</p>
      </div>
      <div className="scene-in flex flex-col gap-2">
        {m.tests.map((test, i) => (
          <p key={test} style={step(i + 2)} className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm font-bold text-[#141B2D]">
            <span className="flex size-5 items-center justify-center rounded-full bg-[#15803d] text-white">
              <Check size={13} strokeWidth={3} />
            </span>
            {test}
          </p>
        ))}
        <p style={step(6)} className="flex items-start gap-2 rounded-xl bg-[#F07A57] px-3 py-2 text-sm font-bold text-[#141B2D]">
          <Sparkles size={16} className="mt-0.5 shrink-0" />
          {m.hint}
        </p>
      </div>
    </div>
  );
}

function ParentScene({ m }: { m: Platform["mock"]["parent"] }) {
  const grades = [72, 88, 64, 95, 90, 100];
  const days = [1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1];
  return (
    <div className="relative grid h-full gap-3 sm:grid-cols-2">
      <div className="scene-in rounded-xl bg-white p-4 text-[#141B2D]">
        <p style={step(0)} className="text-sm font-extrabold">{m.grades}</p>
        <div style={step(1)} className="mt-3 flex h-28 items-end gap-2">
          {grades.map((g, i) => (
            <span key={i} className="grow-bar flex-1 rounded-t-md bg-[#141B2D]" style={{ height: `${g}%`, ...step(i) }} />
          ))}
        </div>
      </div>
      <div className="scene-in rounded-xl bg-white p-4 text-[#141B2D]">
        <p style={step(1)} className="text-sm font-extrabold">{m.attendance}</p>
        <div style={step(2)} className="mt-3 grid grid-cols-6 gap-2">
          {days.map((present, i) => (
            <span key={i} className={`aspect-square rounded-full ${present ? "bg-[#15803d]" : "bg-[#D9502A]"}`} />
          ))}
        </div>
      </div>
      <p className="toast-in absolute -bottom-2 right-2 flex items-center gap-2 rounded-xl bg-[#D9502A] px-3 py-2 text-sm font-bold text-white shadow-xl">
        <span className="size-2 rounded-full bg-white" />
        {m.toast}
      </p>
    </div>
  );
}

function TeacherScene({ m }: { m: Platform["mock"]["teacher"] }) {
  return (
    <div className="scene-in flex h-full flex-col gap-3">
      <div style={step(0)} className="flex flex-wrap gap-2">
        <span className="rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-[#141B2D]">{m.time}</span>
        <span className="rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-[#141B2D]">{m.pasted}</span>
      </div>
      <div style={step(1)} className="flex items-center gap-3 rounded-xl bg-[#1b2236] p-3 text-white">
        <span className="flex size-8 items-center justify-center rounded-full bg-[#F07A57] text-[#141B2D]">
          <Play size={14} fill="currentColor" />
        </span>
        <div className="flex-1">
          <p className="text-xs font-bold text-white/80">{m.replay}</p>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/15">
            <span className="tab-progress block h-full bg-[#F07A57]" style={{ "--dur": "5s" } as React.CSSProperties} />
          </div>
        </div>
      </div>
      <p style={step(2)} className="rounded-2xl rounded-bl-sm bg-white p-3 text-sm font-semibold text-[#141B2D]">{m.comment}</p>
      <span style={step(3)} className="self-start rounded-xl bg-[#15803d] px-3 py-1.5 text-sm font-bold text-white">
        {m.accept}
      </span>
    </div>
  );
}

function CodicScene({ m }: { m: Platform["mock"]["codic"] }) {
  return (
    <div className="scene-in flex h-full flex-col gap-3">
      <p style={step(0)} className="max-w-[80%] self-end rounded-2xl rounded-br-sm bg-[#F07A57] px-3 py-2 text-sm font-bold text-[#141B2D]">{m.question}</p>
      <div style={step(1)} className="flex max-w-[88%] items-end gap-2">
        <span className="shrink-0 rounded-full bg-white p-1">
          <CodicMascot size={30} />
        </span>
        <p className="rounded-2xl rounded-bl-sm bg-white px-3 py-2 text-sm font-semibold text-[#141B2D]">{m.answer}</p>
      </div>
      <div style={step(3)} className="flex max-w-[88%] items-end gap-2">
        <span className="shrink-0 rounded-full bg-white p-1">
          <CodicMascot size={30} mood="happy" />
        </span>
        <p className="rounded-2xl rounded-bl-sm bg-[#15803d] px-3 py-2 text-sm font-bold text-white">{m.praise}</p>
      </div>
    </div>
  );
}

/**
 * The four cabinets as small living screens: the tabs go round once by themselves (or until the visitor picks one).
 * A screenshot added by the owner (showcase.ts) is shown under the scene.
 */
export function PlatformShowcase({ platform, shots }: { platform: Platform; shots: Record<string, string> }) {
  const tabs = platform.tabs as { key: Key; label: string; text: string }[];
  const [active, setActive] = useState<Key>(tabs[0].key);
  const [auto, setAuto] = useState(true);
  const [visible, setVisible] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.3 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!auto || !visible || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setTimeout(() => {
      const next = (tabs.findIndex((tab) => tab.key === active) + 1) % tabs.length;
      setActive(tabs[next].key);
      // One round through the tabs, back to the first one, then it stays put
      if (next === 0) setAuto(false);
    }, AUTO_MS);
    return () => window.clearTimeout(timer);
  }, [active, auto, visible, tabs]);

  const tab = tabs.find((item) => item.key === active) ?? tabs[0];
  const m = platform.mock;
  const shot = shots[tab.key];

  return (
    <div ref={box} className="grid grid-cols-[minmax(0,1fr)] items-center gap-4 md:gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div>
        <div role="tablist" className="grid grid-cols-2 gap-2">
          {tabs.map((item) => {
            const on = item.key === tab.key;
            return (
              <button
                key={item.key}
                role="tab"
                type="button"
                id={`tab-${item.key}`}
                aria-selected={on}
                aria-controls="platform-panel"
                onClick={() => {
                  setActive(item.key);
                  setAuto(false);
                }}
                className={`relative flex min-h-11 min-w-0 items-center sm:min-h-12 gap-2 overflow-hidden rounded-xl px-3 py-2 text-left text-sm leading-tight font-bold transition-colors sm:px-4 sm:text-base ${
                  on
                    ? "bg-foreground text-background dark:bg-white dark:text-navy"
                    : "border border-border bg-background text-foreground hover:border-foreground/40 dark:border-transparent dark:bg-white/[0.07] dark:text-white dark:hover:bg-white/[0.12]"
                }`}
              >
                {ICONS[item.key]}
                {item.label}
                {on && auto && visible && (
                  <span key={active} className="tab-progress absolute inset-x-0 bottom-0 h-0.5 bg-[#D9502A]" style={{ "--dur": `${AUTO_MS}ms` } as React.CSSProperties} />
                )}
              </button>
            );
          })}
        </div>
        <p key={tab.key} className="scene-in mt-3 text-base leading-relaxed text-foreground/85 md:mt-6 md:text-lg dark:text-white/90">
          <span>{tab.text}</span>
        </p>
      </div>

      {/* the device */}
      {/* data-nosnippet: the sample screen («codov.uz/student», code) must not become the text under the site in Google */}
      <div id="platform-panel" role="tabpanel" data-nosnippet="" aria-labelledby={`tab-${tab.key}`} className="rounded-[1.6rem] bg-foreground/[0.04] p-2 ring-1 ring-border dark:bg-white/[0.06] dark:ring-white/10">
        <div className="overflow-hidden rounded-[1.2rem] bg-[#E8E3D8]">
          <div className="flex items-center gap-1.5 bg-[#141B2D] px-4 py-2.5">
            <span className="size-2.5 rounded-full bg-white/30" />
            <span className="size-2.5 rounded-full bg-white/30" />
            <span className="size-2.5 rounded-full bg-white/30" />
            <span className="ml-3 rounded-md bg-white/10 px-2 py-0.5 font-mono text-xs text-white/70">{m[tab.key].url}</span>
            {/* an illustration, not a real account: no names, marked as a sample */}
            <span className="ml-auto rounded-md bg-[#F07A57] px-2 py-0.5 text-xs font-extrabold uppercase tracking-wide text-[#141B2D]">{platform.sample}</span>
          </div>
          <div key={tab.key} className="min-h-[11rem] p-3 sm:min-h-[15.5rem] sm:p-4" aria-hidden="true">
            {tab.key === "student" && <StudentScene m={m.student} />}
            {tab.key === "parent" && <ParentScene m={m.parent} />}
            {tab.key === "teacher" && <TeacherScene m={m.teacher} />}
            {tab.key === "codic" && <CodicScene m={m.codic} />}
          </div>
        </div>
        {shot && (
          <Image src={shot} alt={platform.shotAlt.replace("{tab}", tab.label)} width={1200} height={750} loading="lazy" className="mt-2 w-full rounded-[1.2rem]" />
        )}
      </div>
    </div>
  );
}
