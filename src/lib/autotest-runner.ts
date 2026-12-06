import type { AutotestRule } from "./autotests";
import { cspMeta, MEDIA_BASE, storageShim, type CodeFiles } from "./preview";

export type RunnerMessage = { __cubickTests: true; runId: string; results: unknown };

// Collects console output and errors before the student's code runs.
const PRELUDE = `<script>(function(){var L=window.__cubickLogs=[];var E=window.__cubickErrors=[];function s(a){try{return typeof a==="string"?a:JSON.stringify(a)}catch(e){return String(a)}}["log","info","warn","error"].forEach(function(l){var o=console[l];console[l]=function(){try{L.push(Array.prototype.map.call(arguments,s).join(" "))}catch(e){}return o.apply(console,arguments)}});window.addEventListener("error",function(e){E.push(e.message||"error")});window.addEventListener("unhandledrejection",function(e){E.push("Unhandled rejection: "+s(e.reason))})})();</script>`;

// Plain JavaScript on purpose: it runs inside the student's page as-is, without any build step.
//
// It is the first script of the page, before the student's code, and it removes its own <script> tag: the run id
// (what the page around accepts results by) stays in this closure, and results go to the parent window caught
// here. So the student's code can't read the id from the page and post «all passed» itself. It still runs in the
// same window as the checks and could, with deliberate code, fake what they see (replace DOM methods): such code is
// in the work the teacher reads. The results are a hint for the teacher, never a grade.
const RUNNER = `(function (config) {
  var P = parent;
  var self = document.currentScript;
  if (self && self.parentNode) self.parentNode.removeChild(self);
  var qsa = Document.prototype.querySelectorAll;
  var computed = window.getComputedStyle;
  function wait(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
  function norm(s) { return String(s == null ? "" : s).replace(/\\s+/g, " ").trim().toLowerCase(); }
  function short(s) { s = String(s == null ? "" : s).replace(/\\s+/g, " ").trim(); return s.length > 120 ? s.slice(0, 117) + "..." : s; }
  function query(sel) {
    try { return { list: Array.prototype.slice.call(qsa.call(document, sel)) }; }
    catch (e) { return { invalid: true, list: [] }; }
  }
  function textOf(el) {
    return el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT") ? el.value : el ? el.textContent : "";
  }
  function containsText(list, expected) {
    return list.some(function (el) { return norm(textOf(el)).indexOf(norm(expected)) >= 0; });
  }
  function canonicalStyle(property, value) {
    var probe = document.createElement("div");
    probe.style.setProperty(property, value);
    if (!probe.style.getPropertyValue(property)) return norm(value);
    // A border/outline width computes to 0px unless the matching style is set
    if (/^(border(-(top|right|bottom|left))?|outline)-width$/.test(property)) probe.style.setProperty(property.replace(/width$/, "style"), "solid");
    probe.style.position = "absolute";
    document.body.appendChild(probe);
    var result = computed(probe).getPropertyValue(property);
    probe.remove();
    return norm(result);
  }
  // Built as one literal (no property assignments the page could catch with setters on Object.prototype)
  function result(rule, passed, reason, actual) {
    if (passed) return { id: rule.id, passed: true };
    if (reason && actual !== undefined) return { id: rule.id, passed: false, reason: reason, actual: short(actual) };
    if (reason) return { id: rule.id, passed: false, reason: reason };
    return { id: rule.id, passed: false };
  }
  function targetText(rule) {
    var t = query(rule.target);
    if (t.invalid) return result(rule, false, "invalidSelector");
    if (!t.list.length) return result(rule, false, "notFound");
    return result(rule, containsText(t.list, rule.text), "mismatch", textOf(t.list[0]));
  }
  async function check(rule) {
    var q;
    switch (rule.type) {
      case "exists":
        q = query(rule.selector);
        if (q.invalid) return result(rule, false, "invalidSelector");
        return result(rule, q.list.length >= rule.min, q.list.length ? "mismatch" : "notFound", String(q.list.length));
      case "count":
        q = query(rule.selector);
        if (q.invalid) return result(rule, false, "invalidSelector");
        return result(rule, q.list.length === rule.count, "mismatch", String(q.list.length));
      case "text":
        q = query(rule.selector);
        if (q.invalid) return result(rule, false, "invalidSelector");
        if (!q.list.length) return result(rule, false, "notFound");
        return result(rule, containsText(q.list, rule.text), "mismatch", textOf(q.list[0]));
      case "attribute":
        q = query(rule.selector);
        if (q.invalid) return result(rule, false, "invalidSelector");
        if (!q.list.length) return result(rule, false, "notFound");
        var ok = q.list.some(function (el) {
          return rule.value ? norm(el.getAttribute(rule.attribute)) === norm(rule.value) : el.hasAttribute(rule.attribute);
        });
        var current = q.list[0].getAttribute(rule.attribute);
        return result(rule, ok, "mismatch", current == null ? "—" : current);
      case "style":
        q = query(rule.selector);
        if (q.invalid) return result(rule, false, "invalidSelector");
        if (!q.list.length) return result(rule, false, "notFound");
        var actual = norm(computed(q.list[0]).getPropertyValue(rule.property));
        var expected = canonicalStyle(rule.property, rule.value);
        return result(rule, actual === expected || actual === norm(rule.value), "mismatch", actual);
      case "click":
        q = query(rule.selector);
        if (q.invalid) return result(rule, false, "invalidSelector");
        if (!q.list.length) return result(rule, false, "notFound");
        q.list[0].click();
        await wait(250);
        return targetText(rule);
      case "input":
        q = query(rule.selector);
        if (q.invalid) return result(rule, false, "invalidSelector");
        if (!q.list.length) return result(rule, false, "notFound");
        var field = q.list[0];
        if (field.focus) field.focus();
        field.value = rule.value;
        field.dispatchEvent(new Event("input", { bubbles: true }));
        field.dispatchEvent(new Event("change", { bubbles: true }));
        var b = query(rule.button);
        if (b.invalid) return result(rule, false, "invalidSelector");
        if (!b.list.length) return result(rule, false, "notFound");
        b.list[0].click();
        await wait(250);
        return targetText(rule);
      case "console":
        var logs = window.__cubickLogs || [];
        var found = logs.some(function (line) { return norm(line).indexOf(norm(rule.text)) >= 0; });
        return result(rule, found, "mismatch", logs.slice(-3).join(" | ") || "—");
      case "noErrors":
        var errors = window.__cubickErrors || [];
        return result(rule, errors.length === 0, "mismatch", errors[0]);
      default:
        return result(rule, false, "error");
    }
  }
  // Rules without side effects are re-checked for a while if they fail: data from fetch or a timer
  // may still be on its way. The budget is shared by the whole run, so a failing page stays fast.
  var RETRY = { exists: 1, count: 1, text: 1, attribute: 1, style: 1, console: 1 };
  async function run() {
    var results = [];
    var deadline = Date.now() + 2000;
    for (var i = 0; i < config.rules.length; i++) {
      var rule = config.rules[i];
      try {
        var r = await check(rule);
        while (!r.passed && RETRY[rule.type] && Date.now() < deadline) {
          await wait(100);
          r = await check(rule);
        }
        results[results.length] = r;
      }
      catch (e) { results[results.length] = result(rule, false, "error", e && e.message); }
    }
    P.postMessage({ __cubickTests: true, runId: config.runId, results: results }, "*");
  }
  // Seeking or reading the duration of a video does nothing until its metadata has loaded, so
  // pages with audio/video wait for it (at most 3 s; a broken source doesn't hold the run)
  function mediaReady() {
    var until = Date.now() + 3000;
    return new Promise(function (resolve) {
      (function poll() {
        var media = Array.prototype.slice.call(qsa.call(document, "video, audio"));
        var waiting = media.some(function (m) { return m.readyState < 1 && !m.error && m.networkState !== 3; });
        if (!waiting || Date.now() > until) resolve();
        else setTimeout(poll, 50);
      })();
    });
  }
  function start() { setTimeout(function () { mediaReady().then(run); }, 300); }
  if (document.readyState === "complete") start(); else window.addEventListener("load", start);
})`;

/** Student page + a runner that checks the browser rules and posts the results to the parent window. */
export function buildTestDocument({ html, css, js }: CodeFiles, rules: AutotestRule[], runId: string, csp: string) {
  const config = JSON.stringify({ runId, rules: rules.filter((r) => r.type !== "code") }).replace(/</g, "\\u003c");
  return [
    "<!doctype html>",
    "<html>",
    "<head>",
    '<meta charset="utf-8">',
    cspMeta(csp),
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    MEDIA_BASE,
    PRELUDE,
    storageShim(),
    // Before the student's code: see RUNNER
    `<script>${RUNNER}(${config});</script>`,
    `<style>\n${css.replace(/<\/style/gi, "<\\/style")}\n</style>`,
    "</head>",
    "<body>",
    html,
    `<script>\n${js.replace(/<\/script/gi, "<\\/script")}\n</script>`,
    "</body>",
    "</html>",
  ].join("\n");
}
