// Shared by the frame checks: settings come only from environment variables, nothing secret lives in the files.
//   CHECK_ORIGIN     the running site to check (default http://localhost:3000)
//   CHROME_PATH      Chrome or Edge to drive (default: Google Chrome on macOS)
//   PLAYWRIGHT_CORE  where playwright-core is: a path to its index.mjs, or the package name (default)
//   DATABASE_URL     only for the isolation check and its seed; must point at a local database
import { pathToFileURL } from "node:url";

export const ORIGIN = (process.env.CHECK_ORIGIN ?? "http://localhost:3000").replace(/\/$/, "");

export async function launchBrowser() {
  const spec = process.env.PLAYWRIGHT_CORE ?? "playwright-core";
  const { chromium } = await import(spec.startsWith("/") ? pathToFileURL(spec).href : spec);
  return chromium.launch({
    executablePath: process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    headless: true,
  });
}

/** Refuses anything but a database on this machine: these scripts sign sessions and write test data. */
export function requireLocalDatabase() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const host = new URL(url).hostname;
  if (!["localhost", "127.0.0.1", "::1", "[::1]"].includes(host)) throw new Error("only a local database (localhost) is allowed");
}

/** Marks the harmful work written by seed-harmful-work.mts, so the check can find it. */
export const MARKER = 'id="isolation-probe"';

/** Marks the help request and the online lesson made by seed-harmful-work.mts for the same check */
export const FIXTURE = "[isolation check] harmful work";

/** Where the harmful work sends its own frame after the probes; must end up replaced by the guard's notice. */
export const NAVIGATION_TARGET = "https://example.com/codov-isolation-phish";
