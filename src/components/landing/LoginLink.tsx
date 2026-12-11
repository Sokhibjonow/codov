"use client";

import { LogIn } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";

const signedIn = () => /(?:^|; )codov_in=1/.test(document.cookie);
const noSubscribe = () => () => {};

/**
 * «Kirish» on the static public pages, «Kabinet» for a signed-in visitor (the codov_in marker, see session-token).
 * Both go to /login, which sends a signed-in user straight to the cabinet without the password.
 */
export function LoginLink({ login, cabinet }: { login: string; cabinet: string }) {
  const inside = useSyncExternalStore(noSubscribe, signedIn, () => false);
  const label = inside ? cabinet : login;
  return (
    <Link href="/login" prefetch={false} className="btn min-h-11 rounded-full border border-border px-4 text-sm hover:border-foreground/40" aria-label={label}>
      <LogIn size={16} />
      <span className="hidden sm:inline">{label}</span>
    </Link>
  );
}
