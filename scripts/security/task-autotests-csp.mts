// Runs every task's autotests in a sandboxed frame under the real frame policy (frameCsp, VIEW_SANDBOX), in real
// Chrome: the model solution must pass, the starter code must not. Course content is not in this repository:
//   CHECK_ORIGIN=http://localhost:3000 npx tsx scripts/security/task-autotests-csp.mts <content root> [lesson folder filter]
// <content root> holds solutions.mjs and the lesson folders with tasks.mjs. The site must be running (frames load
// /media from it). CHECK_CONNECT_SRC replaces connect-src, e.g. "'none'" shows which tasks need requests.
// Exit code 1 if a solution fails or the policy blocked something.
import { pathToFileURL } from "node:url";
import { buildTestDocument } from "../../src/lib/autotest-runner";
import { autotestRuleSchema, type AutotestRule } from "../../src/lib/autotests";
import { frameCsp, VIEW_SANDBOX, type CodeFiles } from "../../src/lib/preview";
import { launchBrowser, ORIGIN } from "./local.mjs";

type Task = { key: string; tests: AutotestRule[]; starterHtml?: string; starterCss?: string; starterJs?: string };
type Result = { id: string; passed: boolean; reason?: string };

const ROOT = process.argv[2];
const ONLY = process.argv[3];
if (!ROOT) throw new Error("usage: task-autotests-csp.mts <content root> [lesson folder filter]");
const { SOLUTIONS } = (await import(pathToFileURL(`${ROOT}/solutions.mjs`).href)) as {
  SOLUTIONS: Record<string, Record<string, Partial<CodeFiles>>>;
};
const policy = process.env.CHECK_CONNECT_SRC
  ? frameCsp(ORIGIN).replace(/connect-src [^;]+/, `connect-src ${process.env.CHECK_CONNECT_SRC}`)
  : frameCsp(ORIGIN);

const browser = await launchBrowser();
const host = await browser.newPage();
const violations: string[] = [];
host.on("console", (m: { text(): string }) => {
  if (/Content Security Policy|Refused to/i.test(m.text())) violations.push(m.text().slice(0, 200));
});
// Any page of the site: the frames get its address, as on the platform
await host.goto(`${ORIGIN}/robots.txt`);

async function run(files: CodeFiles, rules: AutotestRule[]): Promise<Result[]> {
  const browserRules = rules.filter((r) => r.type !== "code");
  const doc = buildTestDocument(files, browserRules, "t", policy);
  // A string, so the bundler adds nothing to the code that runs in the page
  const res = (await host.evaluate(`new Promise(function (resolve) {
    var f = document.createElement("iframe");
    f.setAttribute("sandbox", ${JSON.stringify(VIEW_SANDBOX)});
    f.style.width = "1280px"; f.style.height = "800px";
    function done(r) { window.removeEventListener("message", on); f.remove(); resolve(r); }
    function on(e) { if (e.source === f.contentWindow && e.data && e.data.__cubickTests) done(e.data.results); }
    window.addEventListener("message", on);
    setTimeout(function () { done(null); }, 12000);
    f.srcdoc = ${JSON.stringify(doc)};
    document.body.appendChild(f);
  })`)) as Result[] | null;
  const code = rules.flatMap((r) =>
    r.type === "code" ? [{ id: r.id, passed: files[r.file].toLowerCase().includes(r.pattern.toLowerCase()) }] : [],
  );
  return [...(res ?? browserRules.map((r) => ({ id: r.id, passed: false, reason: "timeout" }))), ...code];
}

let bad = 0;
let count = 0;
for (const [dir, solutions] of Object.entries(SOLUTIONS)) {
  if (ONLY && !dir.includes(ONLY)) continue;
  const { TASKS } = (await import(pathToFileURL(`${ROOT}/${dir}/tasks.mjs`).href)) as { TASKS: Task[] };
  for (const t of TASKS) {
    count++;
    const invalid = t.tests.filter((r) => !autotestRuleSchema.safeParse(r).success);
    if (invalid.length) {
      bad++;
      console.log(`${dir}/${t.key}: INVALID RULES ${invalid.map((r) => r.id).join(", ")}`);
    }
    const sol = solutions[t.key] ?? {};
    const good = await run({ html: sol.html ?? t.starterHtml ?? "", css: sol.css ?? "", js: sol.js ?? "" }, t.tests);
    const empty = await run({ html: t.starterHtml ?? "", css: t.starterCss ?? "", js: t.starterJs ?? "" }, t.tests);
    const fails = good.filter((r) => !r.passed);
    const passesEmpty = empty.filter((r) => r.passed).length;
    if (fails.length) bad++;
    console.log(
      `${dir}/${t.key}: solution ${good.length - fails.length}/${good.length}${fails.length ? " FAIL " + JSON.stringify(fails).slice(0, 300) : ""} · starter passes ${passesEmpty}`,
    );
  }
}
const uniqueViolations = [...new Set(violations)];
if (uniqueViolations.length) {
  bad++;
  console.log(`POLICY BLOCKED ${violations.length} time(s):`);
  for (const v of uniqueViolations.slice(0, 30)) console.log("  " + v);
}
console.log(`\n${count} tasks, ${bad ? `${bad} problem(s)` : "all solutions pass, nothing blocked"}`);
await browser.close();
process.exit(bad ? 1 : 0);
