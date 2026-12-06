export type CodeFiles = { html: string; css: string; js: string };

export type PreviewMessage = {
  __cubick: true;
  level: "log" | "info" | "warn" | "error";
  args: string[];
};

// Runs inside the preview iframe: forwards console output and errors to the parent page.
// Kept on one line so the line numbers of the student's script can be computed.
const bridge = (scriptLineOffset: number) =>
  `<script>(function(){var O=${scriptLineOffset};function f(v){try{if(typeof v==="string")return v;if(v instanceof Error)return v.name+": "+v.message;if(typeof Element!=="undefined"&&v instanceof Element)return v.outerHTML.slice(0,300);if(typeof v==="function")return v.toString().slice(0,300);var s=JSON.stringify(v);return s===undefined?String(v):s}catch(e){return String(v)}}function send(l,a){try{parent.postMessage({__cubick:true,level:l,args:Array.prototype.map.call(a,f)},"*")}catch(e){}}["log","info","warn","error"].forEach(function(l){var o=console[l];console[l]=function(){send(l,arguments);o.apply(console,arguments)}});window.addEventListener("error",function(e){var line=e.lineno&&e.lineno>O?" ("+(e.lineno-O)+")":"";send("error",[(e.message||"Error")+line])});window.addEventListener("unhandledrejection",function(e){send("error",["Unhandled promise rejection: "+f(e.reason)])})})();</script>`;

/**
 * Relative image paths in students' pages ("img12.jpg", "img/img12.jpg") resolve to the shared
 * picture folder public/media, like files next to the page in a real project.
 */
export const MEDIA_BASE = '<base href="/media/">';

export type StorageItems = Record<string, string>;

export type StorageMessage = { __cubickStorage: true; items: StorageItems };

/** Upper bound for what a page may keep in its stand-in storage (characters of keys + values). */
export const MAX_STORAGE_CHARS = 200_000;

/**
 * A sandboxed frame without allow-same-origin can't use the real localStorage (it throws a
 * SecurityError), so lessons about it would break. This stand-in keeps the items in memory,
 * starting from `items`; with `persist` it posts every change to the parent, which can pass the
 * items into the next run — like data surviving a page reload.
 */
export function storageShim(items: StorageItems = {}, persist = false) {
  const initial = JSON.stringify(items).replace(/</g, "\\u003c");
  return `<script>(function(){try{window.localStorage.getItem("x");return}catch(e){}var M=${MAX_STORAGE_CHARS};function make(init,post){var d=Object.create(null);Object.keys(init).forEach(function(k){d[k]=String(init[k])});function size(){var n=0;for(var k in d)n+=k.length+d[k].length;return n}function save(){if(post)try{parent.postMessage({__cubickStorage:true,items:Object.assign({},d)},"*")}catch(e){}}function S(){}S.prototype.getItem=function(k){k=String(k);return k in d?d[k]:null};S.prototype.setItem=function(k,v){k=String(k);var old=d[k];d[k]=String(v);if(size()>M){if(old===undefined)delete d[k];else d[k]=old;throw new DOMException("The quota has been exceeded.","QuotaExceededError")}save()};S.prototype.removeItem=function(k){delete d[String(k)];save()};S.prototype.clear=function(){for(var k in d)delete d[k];save()};S.prototype.key=function(i){var ks=Object.keys(d);return i>=0&&i<ks.length?ks[i]:null};Object.defineProperty(S.prototype,"length",{get:function(){return Object.keys(d).length}});return new S()}try{Object.defineProperty(window,"localStorage",{value:make(${initial},${persist}),configurable:true});Object.defineProperty(window,"sessionStorage",{value:make({},false),configurable:true})}catch(e){}})();</script>`;
}

/** Everything a sandboxed example frame needs before the page itself: picture folder and storage. */
export const FRAME_HEAD = MEDIA_BASE + storageShim();

// Every frame that runs a student's page is sandboxed WITHOUT allow-same-origin: it gets an opaque origin
// ("null"), so it can't read the site's cookies, storage or pages, nor reach the page around it.
/**
 * The student's own editor: as WORK_SANDBOX, plus alert/confirm/prompt (the lessons use them) and links that open
 * a new tab (target="_blank" in the lessons).
 */
export const EDITOR_SANDBOX = "allow-scripts allow-modals allow-forms allow-popups";
/**
 * Someone else's work, opened to check or look at it (review, help, parent, task editor, online lesson): no new
 * windows and no alert/confirm/prompt, which would block the teacher's whole tab or ask them for something.
 */
export const WORK_SANDBOX = "allow-scripts allow-forms";
/** Where it is only looked at (public portfolio, thumbnails, autotests): scripts only. */
export const VIEW_SANDBOX = "allow-scripts";

/**
 * The policy inside every frame that runs a student's page (editor, review, parent, portfolio, autotests):
 * its own scripts and styles, pictures, sounds and fonts; requests only to the practice JSON of the fetch
 * lessons (/media/api/); no forms sent anywhere, no frames, no other base. `origin` is the site's own
 * address, e.g. https://www.codov.uz.
 */
export function frameCsp(origin: string) {
  return [
    "default-src 'none'",
    "script-src 'unsafe-inline'",
    `style-src 'unsafe-inline' ${origin} https://fonts.googleapis.com`,
    `font-src ${origin} https://fonts.gstatic.com data:`,
    `img-src ${origin} https: data: blob:`,
    `media-src ${origin} https: data: blob:`,
    `connect-src ${origin}/media/api/`,
    "form-action 'none'",
    `base-uri ${origin}`,
  ].join("; ");
}

/** The policy as a <meta> tag, right after the charset. */
export function cspMeta(csp: string) {
  return `<meta http-equiv="Content-Security-Policy" content="${csp.replace(/"/g, "&quot;")}">`;
}

/** Sent by the frame guard when the student's page is parsed: `{ __codovFrame: <nonce> }`. */
export type FrameGuardMessage = { __codovFrame: string };

/** A fresh secret for one frame (32 hex characters). Browser only. */
export function newFrameNonce() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * The frame guard, the first script of the page: a sandboxed frame can't take the page around it anywhere, but it
 * can load another site INSIDE itself (location.href, <meta refresh>, a link) — a fake «sign in again» on a codov
 * page. The guard tells the page around it «still the student's own page» with a secret the student's code can't
 * read (the script removes itself and keeps the secret in a closure), every time this document is parsed, reloads
 * included. A load without that message is another document: useFrameGuard then takes the frame away.
 */
const frameGuard = (nonce: string) =>
  `<script>(function(){var P=parent,n="${nonce.replace(/[^0-9a-f]/g, "")}",s=document.currentScript;if(s&&s.parentNode)s.parentNode.removeChild(s);document.addEventListener("DOMContentLoaded",function(){try{P.postMessage({__codovFrame:n},"*")}catch(e){}})})();</script>`;

/**
 * Frames that show someone else's work have no allow-modals, so the browser silently ignores alert/confirm/prompt.
 * This puts them in the page console instead (after the console bridge), so the teacher sees what the page asked.
 */
const quietModals = `<script>(function(){function s(v){return v===undefined?"":String(v)}window.alert=function(m){console.info("alert: "+s(m))};window.confirm=function(m){console.info("confirm: "+s(m)+" → false");return false};window.prompt=function(m){console.info("prompt: "+s(m)+" → null");return null}})();</script>`;

/**
 * Builds the preview document from the student's three files.
 * The iframe must be sandboxed without allow-same-origin; `csp` is frameCsp(origin). With `guard` (a nonce from
 * newFrameNonce) the page reports itself to useFrameGuard; guarded frames are the ones without allow-modals
 * (WORK_SANDBOX, VIEW_SANDBOX), so alert/confirm/prompt also go to the console there.
 */
export function buildPreviewDocument({ html, css, js }: CodeFiles, storage: StorageItems, csp: string, guard?: string) {
  const policy = `${cspMeta(csp)}\n${guard ? `${frameGuard(guard)}\n` : ""}`;
  const head = (offset: number) =>
    `<!doctype html>\n<html>\n<head>\n<meta charset="utf-8">\n${policy}<meta name="viewport" content="width=device-width, initial-scale=1">\n${MEDIA_BASE}\n${bridge(offset)}${guard ? quietModals : ""}\n${storageShim(storage, true)}\n<style>\n${css.replace(/<\/style/gi, "<\\/style")}\n</style>\n</head>\n<body>\n${html}\n<script>\n`;

  // The bridge (and quietModals) is a single line, so the offset value doesn't change the line count
  const offset = head(0).split("\n").length - 1;
  return `${head(offset)}${js.replace(/<\/script/gi, "<\\/script")}\n</script>\n</body>\n</html>`;
}
