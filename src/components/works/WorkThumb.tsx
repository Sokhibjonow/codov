"use client";

import { useFrameCsp } from "@/components/code/useFrameCsp";
import { buildPreviewDocument, VIEW_SANDBOX } from "@/lib/preview";

/**
 * A live, shrunken copy of a page a student built: scripts run in a sandbox, nothing can be clicked.
 * Text answers are shown as their first lines. The parent fills its box (relative, overflow hidden).
 */
export function WorkThumb({
  html,
  css,
  js,
  answer,
  text = false,
}: {
  html: string;
  css: string;
  js: string;
  answer?: string | null;
  text?: boolean;
}) {
  const csp = useFrameCsp();
  if (text) return <p className="line-clamp-6 h-full whitespace-pre-wrap p-3 text-xs leading-relaxed text-muted">{answer}</p>;
  if (!csp) return null;
  return (
    <iframe
      title=""
      aria-hidden="true"
      tabIndex={-1}
      loading="lazy"
      sandbox={VIEW_SANDBOX}
      srcDoc={buildPreviewDocument({ html, css, js }, {}, csp)}
      className="pointer-events-none h-[250%] w-[250%] origin-top-left scale-[0.4] border-0 bg-white"
    />
  );
}
