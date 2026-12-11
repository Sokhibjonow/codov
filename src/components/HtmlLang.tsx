"use client";

import { useEffect } from "react";
import type { Locale } from "@/i18n/config";

/**
 * Keeps <html lang> right on the static public pages. They are built ahead with the shared layout, which can't see
 * the address, so it writes "uz"; the inline theme script fixes /ru on the first load and this component after a
 * move inside the site (/ru → / keeps the same <html>).
 */
export function HtmlLang({ locale }: { locale: Locale }) {
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  return null;
}
