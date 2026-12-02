// Goals of the public site. One place to connect the visit counter once the owner picks one
// (Yandex Metrica, Google Analytics…): until then the calls do nothing.

export type AnalyticsEvent = "cta_click" | "lead_submit" | "telegram_click";

export function track(event: AnalyticsEvent, params: Record<string, string> = {}) {
  void event;
  void params;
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
