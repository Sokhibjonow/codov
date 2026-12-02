"use client";

import type { ReactNode } from "react";
import { track, type AnalyticsEvent } from "@/lib/analytics";

type Props = {
  href: string;
  event: AnalyticsEvent;
  place: string;
  className?: string;
  children: ReactNode;
  external?: boolean;
  id?: string;
};

/** A link that reports a goal (sign-up button, Telegram) to the analytics wrapper when pressed. */
export function TrackedLink({ href, event, place, className, children, external = false, id }: Props) {
  return (
    <a
      id={id}
      href={href}
      className={className}
      onClick={() => track(event, { place })}
      {...(external && { target: "_blank", rel: "noopener noreferrer" })}
    >
      {children}
    </a>
  );
}
