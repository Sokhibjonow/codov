"use client";

import { useMemo, useRef } from "react";
import { FrameLeft } from "@/components/code/FrameLeft";
import { useFrameCsp } from "@/components/code/useFrameCsp";
import { useFrameGuard } from "@/components/code/useFrameGuard";
import { buildPreviewDocument, VIEW_SANDBOX } from "@/lib/preview";

/**
 * A student's page, alive, in a sandbox with scripts only (public portfolio, parent, thumbnails). Drawn in the
 * browser only; if the page goes to another address inside the frame, a notice takes its place (useFrameGuard).
 */
export function WorkFrame({ html, css, js, title, className }: { html: string; css: string; js: string; title: string; className: string }) {
  const csp = useFrameCsp();
  const frameRef = useRef<HTMLIFrameElement>(null);
  const guard = useFrameGuard(frameRef);
  const doc = useMemo(() => (csp && guard.nonce ? buildPreviewDocument({ html, css, js }, {}, csp, guard.nonce) : null), [csp, guard.nonce, html, css, js]);
  if (guard.left) return <FrameLeft compact={!title} className="h-full w-full" />;
  if (!doc) return null;
  return (
    <iframe
      ref={frameRef}
      title={title}
      aria-hidden={title ? undefined : true}
      tabIndex={title ? undefined : -1}
      loading="lazy"
      sandbox={VIEW_SANDBOX}
      srcDoc={doc}
      onLoad={guard.onLoad}
      className={className}
    />
  );
}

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
  if (text) return <p className="line-clamp-6 h-full whitespace-pre-wrap p-3 text-xs leading-relaxed text-muted">{answer}</p>;
  return (
    <WorkFrame
      html={html}
      css={css}
      js={js}
      title=""
      className="pointer-events-none h-[250%] w-[250%] origin-top-left scale-[0.4] border-0 bg-white"
    />
  );
}
