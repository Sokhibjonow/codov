import { OFERTA_TEXT, OFERTA_UPDATED } from "@/content/oferta";
import type { Locale } from "@/i18n/config";

export const OFERTA_PATHS: Record<Locale, string> = { uz: "/oferta", ru: "/ru/oferta" };

export type OfertaBlock = { kind: "heading"; text: string } | { kind: "paragraph"; text: string } | { kind: "list"; items: string[] };
export type Oferta = { title: string; updated: string; blocks: OfertaBlock[] };

const DEFAULT_TITLE: Record<Locale, string> = { uz: "Ommaviy oferta", ru: "Публичная оферта" };
const UPDATED_LABEL: Record<Locale, string> = { uz: "Tahrir sanasi", ru: "Редакция от" };

/** The plain text of src/content/oferta.ts as headings, paragraphs and lists (see the rules there). */
export function parseOferta(text: string, fallbackTitle: string) {
  let title = fallbackTitle;
  const blocks: OfertaBlock[] = [];
  let paragraph: string[] = [];
  let list: string[] = [];
  const flush = () => {
    if (paragraph.length) blocks.push({ kind: "paragraph", text: paragraph.join(" ") });
    if (list.length) blocks.push({ kind: "list", items: list });
    paragraph = [];
    list = [];
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) {
      flush();
    } else if (line.startsWith("## ")) {
      flush();
      blocks.push({ kind: "heading", text: line.slice(3).trim() });
    } else if (line.startsWith("# ")) {
      flush();
      title = line.slice(2).trim();
    } else if (line.startsWith("- ")) {
      if (paragraph.length) flush();
      list.push(line.slice(2).trim());
    } else {
      if (list.length) flush();
      paragraph.push(line);
    }
  }
  flush();
  return { title, blocks };
}

/** The offer in this language, or null while its text hasn't been pasted in (the page is then a 404). */
export function getOferta(locale: Locale): Oferta | null {
  const text = OFERTA_TEXT[locale].trim();
  if (!text) return null;
  const { title, blocks } = parseOferta(text, DEFAULT_TITLE[locale]);
  if (!blocks.length) return null;
  return { title, updated: OFERTA_UPDATED ? `${UPDATED_LABEL[locale]}: ${OFERTA_UPDATED}` : "", blocks };
}
