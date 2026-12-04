"use client";

import { CheckCircle2, Send } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { addLeadDetails, submitLead, type LeadFormState } from "@/app/lead-actions";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import { readAttribution, track } from "@/lib/analytics";
import { maskUzPhone } from "@/lib/phone";
import { PRIVACY_PATH } from "@/lib/site";
import { Burst } from "./fx/Shapes";

type Option = { value: string; label: string };

type LeadFormProps = {
  t: Dictionary["leadForm"];
  locale: Locale;
  /** Every direction plus «Hali bilmayman»; ignored when `fixed` is set */
  directions: Option[];
  /** On a direction page the direction is already chosen and shown as one line */
  fixed?: Option;
  telegram: string;
};

const choice = (active: boolean) =>
  `min-h-11 rounded-xl border px-3 py-2 text-base font-bold transition-colors ${
    active ? "border-foreground bg-foreground text-background" : "border-border bg-surface hover:border-foreground/40"
  }`;

/** Four-field trial lesson request; after it, an optional second step with format and time. */
export function LeadForm({ t, locale, directions, fixed, telegram }: LeadFormProps) {
  const [state, action, pending] = useActionState(async (prev: LeadFormState, formData: FormData) => {
    // utm tags and referrer only exist in the browser: they ride along with the request
    if (formData.get("consent") !== "on") return { ok: false, error: "consent" } satisfies LeadFormState;
    for (const [key, value] of Object.entries(readAttribution())) formData.set(key, value);
    try {
      return await submitLead(prev, formData);
    } catch {
      return { ok: false, error: "network" } satisfies LeadFormState;
    }
  }, undefined);
  // Controlled fields: React resets uncontrolled ones after every submit, even a failed one
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [age, setAge] = useState("");
  const [direction, setDirection] = useState("UNKNOWN");
  const [forWhom, setForWhom] = useState<"CHILD" | "SELF" | "">("");
  const [agreed, setAgreed] = useState(false);

  // Remember where the visit came from before the visitor moves to another page of the site
  useEffect(() => void readAttribution(), []);
  useEffect(() => {
    if (state?.ok) track("lead_submit", { direction: fixed?.value ?? "" });
  }, [state, fixed]);

  if (state?.ok) return <Thanks t={t} token={state.token} telegram={telegram} />;

  const error = state && !state.ok ? t.errors[state.error] : null;

  return (
    <form action={action} className="space-y-3 md:space-y-4" noValidate>
      <input type="hidden" name="locale" value={locale} />
      {/* Bots fill every field; people never see this one */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

      <label className="block">
        <span className="mb-1.5 block text-sm font-bold">{t.name}</span>
        <input
          name="name"
          required
          maxLength={80}
          autoComplete="given-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="input min-h-11"
        />
      </label>

      <label className="block">
        <span className="mb-1.5 block text-sm font-bold">{t.phone}</span>
        <input
          name="phone"
          type="tel"
          inputMode="tel"
          required
          autoComplete="tel"
          placeholder="+998 (90) 123-45-67"
          value={phone}
          onChange={(e) => setPhone(maskUzPhone(e.target.value))}
          className="input min-h-11 font-mono"
        />
      </label>

      <fieldset>
        <legend className="mb-1.5 text-sm font-bold">{t.forWhom}</legend>
        <input type="hidden" name="forWhom" value={forWhom} />
        <div className="grid grid-cols-2 gap-2">
          <button type="button" aria-pressed={forWhom === "CHILD"} onClick={() => setForWhom("CHILD")} className={choice(forWhom === "CHILD")}>
            {t.forChild}
          </button>
          <button type="button" aria-pressed={forWhom === "SELF"} onClick={() => setForWhom("SELF")} className={choice(forWhom === "SELF")}>
            {t.forSelf}
          </button>
        </div>
        {/* The age field slides in only for a child */}
        <div className={`grid transition-[grid-template-rows] duration-300 ${forWhom === "CHILD" ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
          <div className="overflow-hidden">
            <label className="block pt-3">
              <span className="mb-1.5 block text-sm font-bold">{t.age}</span>
              <input
                name="childAge"
                type="number"
                inputMode="numeric"
                min={4}
                max={18}
                disabled={forWhom !== "CHILD"}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="input min-h-11 w-28"
              />
            </label>
          </div>
        </div>
      </fieldset>

      {fixed ? (
        <p className="text-sm">
          <input type="hidden" name="direction" value={fixed.value} />
          <span className="font-bold">{t.direction}:</span> {fixed.label}
        </p>
      ) : (
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold">{t.direction}</span>
          <select name="direction" value={direction} onChange={(e) => setDirection(e.target.value)} className="input min-h-11">
            {directions.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
      )}

      <label className="flex cursor-pointer items-start gap-2.5 text-sm">
        <input
          type="checkbox"
          name="consent"
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
          aria-invalid={state?.ok === false && state.error === "consent"}
          className="mt-0.5 size-5 shrink-0 cursor-pointer accent-primary"
        />
        <span className={state?.ok === false && state.error === "consent" && !agreed ? "text-danger" : "text-muted"}>
          {t.consentBefore}
          {/* A new tab, so what was typed in the form stays */}
          <Link href={PRIVACY_PATH} target="_blank" className="font-bold underline underline-offset-2 hover:text-foreground">
            {t.consentLink}
          </Link>
          {t.consentAfter}
        </span>
      </label>

      {error && (
        <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm font-bold text-danger">
          {error}
        </p>
      )}

      <button type="submit" disabled={pending} className="cta w-full">
        {pending ? t.sending : t.submit}
      </button>
    </form>
  );
}

function Thanks({ t, token, telegram }: { t: Dictionary["leadForm"]; token: string; telegram: string }) {
  const [state, action, pending] = useActionState(addLeadDetails, undefined);
  const [format, setFormat] = useState("");
  const [times, setTimes] = useState<string[]>([]);
  const toggle = (key: string) => setTimes((list) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]));

  return (
    <div className="space-y-5" role="status">
      <div className="flex items-start gap-3">
        {/* a little burst of the logo's shapes: the request is in */}
        <span className="relative mt-0.5 shrink-0">
          <CheckCircle2 size={28} className="text-success" />
          <Burst count={16} spread={120} />
        </span>
        <div>
          <p className="text-xl font-extrabold">{t.thanksTitle}</p>
          <p className="mt-1 text-muted">{t.thanksText}</p>
        </div>
      </div>
      {telegram && (
        <a
          href={`https://t.me/${telegram}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => track("telegram_click", { place: "thanks" })}
          className="btn min-h-11 border border-border bg-surface px-5"
        >
          <Send size={18} />
          {t.telegram}
        </a>
      )}

      {token &&
        (state?.ok ? (
          <p className="flex items-center gap-2 font-bold text-success">
            <CheckCircle2 size={18} />
            {t.detailsSaved}
          </p>
        ) : (
          <form action={action} className="space-y-3 border-t border-border pt-5">
            <p className="font-bold">{t.detailsTitle}</p>
            <input type="hidden" name="token" value={token} />
            <input type="hidden" name="format" value={format} />
            {times.map((time) => (
              <input key={time} type="hidden" name="time" value={time} />
            ))}
            <div>
              <p className="mb-1.5 text-sm font-bold">{t.format}</p>
              <div className="grid grid-cols-2 gap-2">
                {(["GROUP", "INDIVIDUAL"] as const).map((value) => (
                  <button key={value} type="button" aria-pressed={format === value} onClick={() => setFormat(value)} className={choice(format === value)}>
                    {value === "GROUP" ? t.group : t.individual}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-1.5 text-sm font-bold">{t.time}</p>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(t.times) as (keyof typeof t.times)[]).map((key) => (
                  <button key={key} type="button" aria-pressed={times.includes(key)} onClick={() => toggle(key)} className={choice(times.includes(key))}>
                    {t.times[key]}
                  </button>
                ))}
              </div>
            </div>
            <button type="submit" disabled={pending || (!format && times.length === 0)} className="btn btn-primary min-h-11 px-5">
              {t.detailsSave}
            </button>
          </form>
        ))}
    </div>
  );
}
