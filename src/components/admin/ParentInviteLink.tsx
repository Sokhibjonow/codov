"use client";

import { Check, Copy, Send } from "lucide-react";
import { useState } from "react";

type Props = {
  url: string;
  t: { parentInvite: string; parentInviteText: string; parentInviteNote: string; copy: string; copied: string };
};

/** The teacher's personal bot link for a student's parent: shown on request, copied with one click. */
export function ParentInviteLink({ url, t }: Props) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!open)
    return (
      <button type="button" className="btn border border-border bg-surface text-sm" onClick={() => setOpen(true)}>
        <Send size={18} className="text-[#229ED9]" />
        {t.parentInvite}
      </button>
    );

  const copy = async () => {
    await navigator.clipboard.writeText(url).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="w-full space-y-2 rounded-2xl border border-border bg-primary-soft/30 p-3 text-sm">
      <p className="flex items-center gap-2 font-bold">
        <Send size={16} className="text-[#229ED9]" />
        {t.parentInvite}
      </p>
      <p className="text-muted">{t.parentInviteText}</p>
      <div className="flex flex-wrap items-center gap-2">
        <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} className="input min-w-0 flex-1 font-mono text-xs" />
        <button type="button" className="btn btn-primary text-sm" onClick={copy}>
          {copied ? <Check size={16} /> : <Copy size={16} />}
          {copied ? t.copied : t.copy}
        </button>
      </div>
      <p className="text-xs text-muted">{t.parentInviteNote}</p>
    </div>
  );
}
