"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isLocale, LOCALE_COOKIE } from "./config";

const PUBLIC_PATHS = new Set(["/", "/ru", "/oferta", "/ru/oferta", ...["kids", "code", "ai", "office"].flatMap((slug) => [`/${slug}`, `/ru/${slug}`])]);

export async function setLocale(formData: FormData) {
  const locale = formData.get("locale");
  if (!isLocale(locale)) return;

  (await cookies()).set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });

  // On the public site each language has its own address; only the site's own pages are accepted
  if (formData.get("public")) {
    const path = formData.get(`path_${locale}`);
    const safe = typeof path === "string" && PUBLIC_PATHS.has(path) ? path : null;
    redirect(safe ?? (locale === "ru" ? "/ru" : "/"));
  }
}
