"use client";

import { ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";

/**
 * «Darsga kirish» for a Google Meet lesson: a plain link to the slot's Meet room in a new tab (a link, not a
 * script, so no browser blocks the tab). It shows itself when the way in opens (5 minutes before the start)
 * and goes once the lesson is over, without reloading the page; until then `waiting` is shown, if given.
 */
export function MeetButton({
  href,
  opensAt,
  closesAt,
  label,
  waiting,
  className = "btn btn-primary",
}: {
  href: string | null;
  opensAt: string;
  closesAt: string;
  label: string;
  waiting?: string;
  className?: string;
}) {
  const [now, setNow] = useState<number | null>(null);
  const opens = Date.parse(opensAt);
  const closes = Date.parse(closesAt);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const at = Date.now();
      setNow(at);
      // Wake up at the next change (open or close), checking at least every minute (a sleeping laptop)
      const next = at < opens ? opens - at : at < closes ? closes - at : null;
      if (next !== null) timer = setTimeout(tick, Math.min(next + 500, 60_000));
    };
    timer = setTimeout(tick, 0);
    return () => clearTimeout(timer);
  }, [opens, closes]);

  if (now === null || !href) return null;
  if (now < opens) return waiting ? <span className="text-sm text-muted">{waiting}</span> : null;
  if (now > closes) return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      <ExternalLink size={18} />
      {label}
    </a>
  );
}
