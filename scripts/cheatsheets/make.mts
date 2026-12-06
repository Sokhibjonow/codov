// Prints the four direction cheat sheets (AI, Code, Kids, Office) in Uzbek and Russian to public/sovga:
// codov-shpargalka-<direction>-<uz|ru>.pdf, one A4 page each. The bot sends them (src/lib/cheatsheets.ts).
//
//   PLAYWRIGHT_CORE=<path to playwright-core/index.mjs> npx tsx scripts/cheatsheets/make.mts
//   (CHROME_PATH: another Chrome or Edge; PREVIEW=1 also writes a PNG of each sheet next to this file)
//
// Stops with an error, writing nothing more, when a sheet runs past its page, a font or the logo didn't load,
// or a QR code doesn't read back as its link. The text is in sheets.mjs; the logo files are copied unchanged
// from the brand kit (codov-brand-kit-v2/1-logo) into brand/.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import QRCode from "qrcode";
import { cheatsheetFile } from "../../src/lib/cheatsheets";
import { DIRECTIONS, directionPath, type DirectionSlug } from "../../src/lib/landing/directions";
import { CONTACTS, SITE_URL } from "../../src/lib/site";
import { FOOTER, SHEETS } from "./sheets.mjs";

type Locale = "uz" | "ru";
type Card = {
  wide?: boolean;
  title: Record<Locale, string>;
  list?: Record<Locale, string[]>;
  rows?: Record<Locale, [string, string][]>;
  code?: Record<Locale, string>;
  note?: Record<Locale, string>;
};

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(here, "../../public/sovga");
const LOCALES: Locale[] = ["uz", "ru"];

const escapeCode = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const host = SITE_URL.replace(/^https?:\/\/(www\.)?/, "");

function links(slug: DirectionSlug, locale: Locale) {
  const page = directionPath(slug, locale);
  return [
    {
      label: FOOTER.trialLabel[locale],
      shown: `${host}${page}`,
      url: `${SITE_URL}${page}?utm_source=pdf&utm_campaign=${slug}-${locale}#yozilish`,
    },
    { label: FOOTER.channelLabel[locale], shown: CONTACTS.channel.replace(/^https:\/\//, ""), url: CONTACTS.channel },
    { label: FOOTER.instagramLabel[locale], shown: `@${CONTACTS.instagram.split("/").filter(Boolean).pop()}`, url: CONTACTS.instagram },
  ];
}

function cardHtml(card: Card, locale: Locale) {
  let body = "";
  if (card.rows) body += `<table>${card.rows[locale].map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join("")}</table>`;
  if (card.list) body += `<ul>${card.list[locale].map((i) => `<li>${i}</li>`).join("")}</ul>`;
  if (card.code) body += `<pre>${escapeCode(card.code[locale])}</pre>`;
  if (card.note) body += `<p class="note">${card.note[locale]}</p>`;
  return `<section class="card${card.wide ? " wide" : ""}"><h2>${card.title[locale]}</h2>${body}</section>`;
}

/** Wide cards stand alone; the half-width ones between them are laid out in two columns in the browser. */
function groups(cards: Card[]) {
  const out: ({ wide: true; card: Card } | { wide: false; cards: Card[] })[] = [];
  for (const card of cards) {
    const last = out[out.length - 1];
    if (card.wide) out.push({ wide: true, card });
    else if (last && !last.wide) last.cards.push(card);
    else out.push({ wide: false, cards: [card] });
  }
  return out;
}

/** In the page: each card of a pair block goes to the shorter column, in order. */
function layoutColumns() {
  for (const pair of Array.from(document.querySelectorAll(".pair"))) {
    const cols = Array.from(pair.querySelectorAll<HTMLElement>(".col"));
    const pool = pair.querySelector(".pool")!;
    for (const card of Array.from(pool.children)) {
      const target = cols[0].offsetHeight <= cols[1].offsetHeight ? cols[0] : cols[1];
      target.appendChild(card);
    }
    pool.remove();
  }
}

async function sheetHtml(sheet: (typeof SHEETS)[number], locale: Locale) {
  const direction = DIRECTIONS.find((d) => d.slug === sheet.slug)!;
  const qrs = await Promise.all(
    links(sheet.slug as DirectionSlug, locale).map(async (l) => ({
      ...l,
      svg: await QRCode.toString(l.url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#141B2D", light: "#FFFFFF" } }),
    })),
  );
  return `<!doctype html>
<html lang="${locale}"><head><meta charset="utf-8"><title>${sheet.name} · ${FOOTER.tag[locale]}</title>
<link rel="stylesheet" href="fonts.css"><link rel="stylesheet" href="sheet.css"></head>
<body><div class="page">
  <header><img class="logo" src="brand/codov-color.svg" alt="codov"><span class="tag">${sheet.name} · ${FOOTER.tag[locale]}</span></header>
  <h1>${sheet.title[locale]}</h1>
  <p class="sub">${sheet.sub[locale]}</p>
  <div class="cards">${groups(sheet.cards as Card[]).map((g) => (g.wide ? cardHtml(g.card, locale) : `<div class="pair"><div class="col"></div><div class="col"></div><div class="pool">${g.cards.map((c) => cardHtml(c, locale)).join("")}</div></div>`)).join("")}</div>
  <footer class="cta">
    <div class="text">
      <img class="logo-white" src="brand/codov-white.svg" alt="codov">
      <p class="t">${FOOTER.cta[locale]}</p>
      <p class="d">${direction.trial[locale]} ${FOOTER.ctaText[locale]}</p>
    </div>
    ${qrs
      .map(
        (q) =>
          `<a class="qr" href="${q.url}" data-url="${q.url}"><img alt="" src="data:image/svg+xml;base64,${Buffer.from(q.svg).toString("base64")}"><b>${q.label}</b><span>${q.shown}</span></a>`,
      )
      .join("")}
  </footer>
</div></body></html>`;
}

const spec = process.env.PLAYWRIGHT_CORE ?? "playwright-core";
const { chromium } = await import(spec.startsWith("/") ? pathToFileURL(spec).href : spec);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" });
const page = await browser.newPage({ viewport: { width: 794, height: 1123 }, deviceScaleFactor: 2 });
fs.mkdirSync(outDir, { recursive: true });
const problems: string[] = [];

for (const sheet of SHEETS) {
  for (const locale of LOCALES) {
    const name = cheatsheetFile(sheet.slug as DirectionSlug, locale);
    // A file next to fonts.css and brand/, so the relative links work; removed after printing
    const html = path.join(here, `.render-${sheet.slug}-${locale}.html`);
    fs.writeFileSync(html, await sheetHtml(sheet, locale));
    try {
      await page.goto(pathToFileURL(html).href, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(layoutColumns);
      if (process.env.PREVIEW) await page.screenshot({ path: path.join(here, `.preview-${sheet.slug}-${locale}.png`), fullPage: true });
      const check = await page.evaluate(async () => {
        const out: string[] = [];
        if (!document.fonts.check("800 20px Poppins")) out.push("Poppins not loaded");
        if (!document.fonts.check("600 12px Montserrat")) out.push("Montserrat not loaded");
        for (const img of Array.from(document.querySelectorAll<HTMLImageElement>("img.logo, img.logo-white"))) {
          if (!img.complete || img.naturalWidth === 0) out.push(`logo not loaded: ${img.src}`);
        }
        const cards = document.querySelector(".cards")!.getBoundingClientRect();
        const cta = document.querySelector(".cta")!.getBoundingClientRect();
        const pageBox = document.querySelector(".page")!.getBoundingClientRect();
        if (cards.bottom > cta.top - 8) out.push(`cards run into the footer by ${Math.ceil(cards.bottom - cta.top + 8)}px`);
        if (cta.bottom > pageBox.bottom) out.push("footer runs past the page");
        for (const el of Array.from(document.querySelectorAll<HTMLElement>(".card, pre, td"))) {
          if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) out.push(`clipped: ${el.textContent!.slice(0, 40)}`);
        }
        // Each QR code read back from the image itself (Chrome's barcode reader)
        const Detector = (window as unknown as { BarcodeDetector?: new (o: object) => { detect(i: HTMLImageElement): Promise<{ rawValue: string }[]> } }).BarcodeDetector;
        if (!Detector) out.push("no BarcodeDetector in this browser: QR codes not verified");
        else {
          const detector = new Detector({ formats: ["qr_code"] });
          for (const a of Array.from(document.querySelectorAll<HTMLAnchorElement>("a.qr"))) {
            // Drawn large on white, as a phone camera would see it printed
            const img = a.querySelector("img")!;
            const canvas = document.createElement("canvas");
            canvas.width = canvas.height = 480;
            const ctx = canvas.getContext("2d")!;
            ctx.fillStyle = "#fff";
            ctx.fillRect(0, 0, 480, 480);
            ctx.drawImage(img, 40, 40, 400, 400);
            const found = await detector.detect(canvas as unknown as HTMLImageElement);
            if (found[0]?.rawValue !== a.dataset.url) out.push(`QR reads «${found[0]?.rawValue ?? "nothing"}», expected ${a.dataset.url}`);
          }
        }
        return out;
      });
      if (check.length) {
        problems.push(...check.map((c: string) => `${name}: ${c}`));
        continue;
      }
      const file = path.join(outDir, name);
      await page.pdf({ path: file, format: "A4", printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
      const pages = (fs.readFileSync(file, "latin1").match(/\/Type\s*\/Page[^s]/g) ?? []).length;
      if (pages !== 1) problems.push(`${name}: ${pages} pages in the PDF`);
      console.log(`${name}  ${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
    } finally {
      fs.rmSync(html, { force: true });
    }
  }
}
await browser.close();
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
