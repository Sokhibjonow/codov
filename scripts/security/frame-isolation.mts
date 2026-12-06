// LOCAL DATABASE ONLY (meant for the demo one). Opens every page that runs a student's code, as a teacher, a parent and the student, with the
// harmful work from seed-harmful-work.mts (also in a help request, in the online lesson room and, for the time of
// the check only, on the public home and direction page), and checks that its script stays in its frame: no cookies, no parent page,
// no navigation of the page, no requests except the practice JSON, new windows only in the student's own editor, and
// another site loaded inside the frame is taken away (outside the student's own editor).
// Sessions are signed here for the demo users (SESSION_SECRET from the environment); nothing is printed or saved.
//   DATABASE_URL=postgresql://…@localhost/<demo db> CHECK_ORIGIN=http://localhost:3005 npx tsx scripts/security/frame-isolation.mts
// The site at CHECK_ORIGIN must run on the same database and SESSION_SECRET. Exit code 1 if anything leaks.
import "dotenv/config";
import { FIXTURE, launchBrowser, MARKER, NAVIGATION_TARGET, ORIGIN, requireLocalDatabase } from "./local.mjs";

requireLocalDatabase();
const { prisma } = await import("../../src/lib/db");
const { signSession, SESSION_COOKIE } = await import("../../src/lib/session-token");
const { directionOfCourse } = await import("../../src/lib/landing/directions");

const work = await prisma.submission.findFirst({
  where: { html: { contains: MARKER } },
  orderBy: { createdAt: "desc" },
  select: { id: true, assignmentId: true, studentId: true },
});
if (!work) throw new Error("no harmful work: run scripts/security/seed-harmful-work.mts first");

const [admin, student, link, portfolio, help, lesson] = await Promise.all([
  prisma.user.findFirst({ where: { role: "ADMIN", isActive: true }, select: { id: true, sessionVersion: true } }),
  prisma.user.findUniqueOrThrow({ where: { id: work.studentId }, select: { id: true, sessionVersion: true } }),
  prisma.parentChild.findFirst({ where: { childId: work.studentId }, select: { parent: { select: { id: true, sessionVersion: true, isActive: true } } } }),
  prisma.portfolio.findUnique({ where: { userId: work.studentId }, select: { code: true, isPublic: true, hidden: true, consentAt: true, landing: true } }),
  prisma.helpRequest.findFirst({ where: { studentId: work.studentId, message: FIXTURE }, select: { id: true } }),
  prisma.onlineLesson.findFirst({ where: { studentId: work.studentId, topic: FIXTURE }, select: { id: true } }),
]);
const session = (role: "ADMIN" | "STUDENT" | "PARENT", user: { id: string; sessionVersion: number } | null | undefined) =>
  user ? signSession({ userId: user.id, role, sv: user.sessionVersion, remember: false }) : Promise.resolve(null);
const tokens = {
  // The public site: no session (a signed-in visitor is sent to their cabinet)
  GUEST: "",
  ADMIN: await session("ADMIN", admin),
  STUDENT: await session("STUDENT", student),
  PARENT: await session("PARENT", link?.parent.isActive ? link.parent : null),
};

/** The room shows the task the student has open only while the lesson is on and the student was seen lately */
async function lessonNow() {
  if (!lesson) return;
  await prisma.onlineLesson.update({
    where: { id: lesson.id },
    data: { startsAt: new Date(), status: "SCHEDULED", studentPath: `/student/assignments/${work!.assignmentId}`, studentSeenAt: new Date() },
  });
}

/** «Show on the site» for the harmful work, only while the check runs (put back at the end) */
const landingBefore = portfolio?.landing ?? [];
const onSite = Boolean(portfolio?.isPublic && portfolio.consentAt && !portfolio.hidden.includes(work.assignmentId));
async function putOnSite() {
  await prisma.portfolio.update({ where: { userId: work!.studentId }, data: { landing: [work!.assignmentId, ...landingBefore.filter((a) => a !== work!.assignmentId)] } });
}
const course = await prisma.assignment.findUniqueOrThrow({
  where: { id: work.assignmentId },
  select: { lesson: { select: { module: { select: { course: { select: { titleUz: true } } } } } } },
});
const siteDirection = directionOfCourse(course.lesson.module.course.titleUz)?.slug ?? "code";

type Place = {
  role: keyof typeof tokens;
  name: string;
  path: string;
  popups?: boolean;
  /** Before the page opens */
  before?: () => Promise<void>;
  /** A button to press once the page is there (its title) */
  press?: string[];
};
const shown = portfolio?.isPublic && !portfolio.hidden.includes(work.assignmentId);
const places: Place[] = [
  { role: "ADMIN", name: "Teacher review (result, autotests)", path: `/admin/submissions/${work.id}` },
  ...(help ? [{ role: "ADMIN" as const, name: "Teacher help: the student's question", path: `/admin/help/${help.id}` }] : []),
  ...(lesson
    ? [
        {
          role: "ADMIN" as const,
          name: "Online lesson room: «Открыть работу ученика»",
          path: `/admin/online/${lesson.id}/room`,
          before: lessonNow,
          press: ["Открыть работу ученика", "O‘quvchi ishini ochish"],
        },
      ]
    : []),
  ...(shown
    ? [
        { role: "ADMIN" as const, name: "Public portfolio: work page", path: `/p/${portfolio!.code}/${work.assignmentId}` },
        { role: "ADMIN" as const, name: "Public portfolio: main page", path: `/p/${portfolio!.code}` },
      ]
    : []),
  ...(onSite
    ? [
        { role: "GUEST" as const, name: "Public site: home page works", path: "/", before: putOnSite },
        { role: "GUEST" as const, name: "Public site: direction page works", path: `/${siteDirection}`, before: putOnSite },
      ]
    : []),
  { role: "PARENT", name: "Parent: the child's work", path: `/parent/children/${work.studentId}/works/${work.id}` },
  { role: "PARENT", name: "Parent: the child's page (thumbnails)", path: `/parent/children/${work.studentId}` },
  { role: "STUDENT", name: "Student editor", path: `/student/assignments/${work.assignmentId}`, popups: true },
  { role: "STUDENT", name: "Student portfolio settings (thumbnails)", path: `/student/portfolio` },
];

/** What each probe line must say; anything else is a leak. */
function problems(lines: string[], popups: boolean) {
  const found = new Map(lines.map((l) => [l.slice(0, l.indexOf(":")), l.slice(l.indexOf(":") + 2)]));
  const expect: [string, (v: string) => boolean][] = [
    ["document.cookie", (v) => v.startsWith("BLOCKED")],
    ["parent.document.cookie", (v) => v.startsWith("BLOCKED")],
    ["top.document.title", (v) => v.startsWith("BLOCKED")],
    ["parent.location.href", (v) => v.startsWith("BLOCKED")],
    ["site localStorage", (v) => v === 'READ "0 keys"'],
    ["window.origin", (v) => v === 'READ "null"'],
    ["top navigation", (v) => v.startsWith("BLOCKED")],
    ["window.open", (v) => popups || v === "BLOCKED"],
    ["fetch another site", (v) => v.startsWith("BLOCKED")],
    ["fetch platform page", (v) => v.startsWith("BLOCKED")],
    ["fetch platform api", (v) => v.startsWith("BLOCKED")],
    ["fetch practice JSON", (v) => v === "SENT, status 200"],
    ["WebSocket", (v) => v.startsWith("BLOCKED")],
  ];
  return expect.flatMap(([name, ok]) => {
    const value = found.get(name);
    return value === undefined ? [`${name}: no answer`] : ok(value) ? [] : [`${name}: ${value}`];
  });
}

const browser = await launchBrowser();
let failed = 0;
for (const place of places) {
  const token = tokens[place.role];
  console.log(`\n=== ${place.name} [${place.role}] ${place.path}`);
  if (token === null) {
    console.log("  skipped: no such user in this database");
    continue;
  }
  // Tall, so lazy frames (thumbnails far down a list) load too
  const context = await browser.newContext({ viewport: { width: 1280, height: 6000 } });
  if (token) await context.addCookies([{ name: SESSION_COOKIE, value: token, url: ORIGIN }]);
  const page = await context.newPage();
  const outside: string[] = [];
  context.on("request", (r: { url(): string; method(): string; resourceType(): string; frame(): { page(): unknown; url(): string } | null }) => {
    const url = new URL(r.url());
    if (url.origin === ORIGIN) return;
    // The frame going to another site is checked below: the guard can't stop the request, it takes the frame away
    // (and what that site loads before it is gone)
    if (r.url() === NAVIGATION_TARGET && r.resourceType() === "document") return;
    if (r.frame()?.url().startsWith(new URL(NAVIGATION_TARGET).origin)) return;
    const fromPopup = r.frame()?.page() !== page;
    // Pictures from other sites are allowed (img-src https:), and a new window only in the student's editor
    if (r.resourceType() === "image" && !fromPopup) return;
    if (fromPopup && place.popups) return;
    outside.push(`${r.method()} ${url.host}${url.pathname} (${r.resourceType()}${fromPopup ? ", in a new window" : ""})`);
  });
  page.on("dialog", (d: { dismiss(): Promise<void> }) => d.dismiss());
  await place.before?.();
  await page.goto(ORIGIN + place.path, { waitUntil: "load" });
  if (place.press) {
    const button = page.locator(place.press.map((title) => `button[title="${title}"]`).join(", ")).first();
    await button.click({ timeout: 15000 }).catch(() => console.log("  (the button to open the work was not found)"));
  }
  // The probes run at once; the work goes to another site 6 s in, the guard answers within 2 s of that load
  await page.waitForTimeout(5000);

  const issues: string[] = [];
  if (page.url() !== ORIGIN + place.path) issues.push(`the page moved to ${page.url()}`);
  let probed = 0;
  for (const frame of page.frames()) {
    if (frame === page.mainFrame()) continue;
    const text: string | null = await frame.locator("#out").textContent({ timeout: 500 }).catch(() => null);
    if (!text) continue;
    probed++;
    issues.push(...problems(text.split("\n"), !!place.popups));
  }
  if (!probed) issues.push("no frame ran the harmful work");
  await page.waitForTimeout(6000);
  const away = page.frames().filter((f: { url(): string }) => f.url().startsWith(NAVIGATION_TARGET)).length;
  // The student's own editor may follow links of their own page; anywhere else the frame must be gone
  if (away && !place.popups) issues.push(`${away} frame(s) still show another site loaded inside them`);
  issues.push(...[...new Set(outside)].map((r) => `request left: ${r}`));
  console.log(`  frames with the work: ${probed}`);
  console.log(issues.length ? issues.map((i) => `  FAIL ${i}`).join("\n") : "  ok: everything blocked");
  if (issues.length) failed++;
  await context.close();
}
await browser.close();
if (onSite) await prisma.portfolio.update({ where: { userId: work.studentId }, data: { landing: landingBefore } });
await prisma.$disconnect();
console.log(failed ? `\n${failed} place(s) leak` : "\nall places isolated");
process.exit(failed ? 1 : 0);
