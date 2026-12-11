// Goals of the public site, sent to Yandex Metrica when NEXT_PUBLIC_YANDEX_METRIKA_ID is set (YandexMetrika.tsx
// loads the counter). Goal names to create in Metrica: cta_click, lead_submit, telegram_click (type «JavaScript
// event»). The same moments go to the Meta Pixel (MetaPixel.tsx) as its standard events: a request is «Lead», a tap
// on Telegram is «Contact». Never the name or the phone: only that it happened.

export type AnalyticsEvent = "cta_click" | "lead_submit" | "telegram_click";

/** Inlined at build time; empty when the counter is not configured */
export const METRIKA_ID = process.env.NEXT_PUBLIC_YANDEX_METRIKA_ID ?? "";

/** Meta (Facebook/Instagram ads) pixel of codov: public, it is in every page's code anyway */
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "1897853228320199";

const META_EVENTS: Partial<Record<AnalyticsEvent, string>> = { lead_submit: "Lead", telegram_click: "Contact" };

declare global {
  interface Window {
    ym?: (id: number, method: string, ...args: unknown[]) => void;
    fbq?: (method: string, ...args: unknown[]) => void;
  }
}

export function track(event: AnalyticsEvent, params: Record<string, string> = {}) {
  if (typeof window === "undefined") return;
  if (METRIKA_ID) window.ym?.(Number(METRIKA_ID), "reachGoal", event, params);
  const meta = META_EVENTS[event];
  if (META_PIXEL_ID && meta) window.fbq?.("track", meta, params.direction ? { content_category: params.direction } : {});
}

/** utm_* tags and the referrer of the first visit in this tab, so they survive moving between pages */
export type Attribution = { utmSource: string; utmMedium: string; utmCampaign: string; utmContent: string; utmTerm: string; referrer: string };

const KEY = "codov_attribution";

export function readAttribution(): Attribution {
  const empty: Attribution = { utmSource: "", utmMedium: "", utmCampaign: "", utmContent: "", utmTerm: "", referrer: "" };
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl: Attribution = {
      utmSource: params.get("utm_source") ?? "",
      utmMedium: params.get("utm_medium") ?? "",
      utmCampaign: params.get("utm_campaign") ?? "",
      utmContent: params.get("utm_content") ?? "",
      utmTerm: params.get("utm_term") ?? "",
      // only an outside referrer says where the visit came from
      referrer: document.referrer && !document.referrer.startsWith(window.location.origin) ? document.referrer : "",
    };
    const stored = sessionStorage.getItem(KEY);
    if (fromUrl.utmSource || fromUrl.referrer || !stored) {
      sessionStorage.setItem(KEY, JSON.stringify(fromUrl));
      return fromUrl;
    }
    return { ...empty, ...(JSON.parse(stored) as Partial<Attribution>) };
  } catch {
    return empty;
  }
}
