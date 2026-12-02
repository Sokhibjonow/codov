"use client";

import { usePathname } from "next/navigation";
import Script from "next/script";
import { useEffect, useRef } from "react";
import { METRIKA_ID } from "@/lib/analytics";

/**
 * Yandex Metrica on the public pages (NEXT_PUBLIC_YANDEX_METRIKA_ID). Loaded after the page is idle so it never
 * slows the first screen; no Webvisor (no screen recording). Moving between pages inside the site counts as a hit.
 */
export function YandexMetrika() {
  const pathname = usePathname();
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.ym?.(Number(METRIKA_ID), "hit", window.location.href);
  }, [pathname]);

  if (!METRIKA_ID) return null;
  return (
    <Script id="yandex-metrika" strategy="lazyOnload">
      {`(function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};m[i].l=1*new Date();
for (var j = 0; j < document.scripts.length; j++) {if (document.scripts[j].src === r) { return; }}
k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})
(window, document, "script", "https://mc.yandex.ru/metrika/tag.js", "ym");
ym(${Number(METRIKA_ID)}, "init", { clickmap: true, trackLinks: true, accurateTrackBounce: true, webvisor: false });`}
    </Script>
  );
}
