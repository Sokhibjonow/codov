"use client";

import { Check, Link2, Printer } from "lucide-react";
import { useState } from "react";
import type { Dictionary } from "@/i18n/dictionaries/ru";

/** Print (the browser saves it as PDF too) and copy the public check link. */
export function CertificateActions({ t, verifyUrl }: { t: Dictionary["certificates"]; verifyUrl: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(verifyUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt(t.copyLink, verifyUrl);
    }
  };
  return (
    <div className="flex flex-col items-center gap-2 print:hidden">
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" onClick={() => window.print()} className="btn btn-primary px-4 py-2.5">
          <Printer size={18} />
          {t.print}
        </button>
        <button type="button" onClick={copy} className="btn border border-border bg-surface px-4 py-2.5">
          {copied ? <Check size={18} className="text-success" /> : <Link2 size={18} />}
          {copied ? t.copied : t.copyLink}
        </button>
      </div>
      <p className="text-center text-xs text-muted">{t.shareHint}</p>
    </div>
  );
}
