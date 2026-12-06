import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { joinInfo } from "@/lib/online/rooms";
import { closesAt, guestLinkState, lessonPhase, opensAt } from "@/lib/online/schedule";

// The student's side of a lesson. Two ways in:
//   lessonId — the student's own session: the lesson opens in their cabinet (/student/online/<id>)
//   token    — the secret link /onlayn/<token>, only for a lesson marked "student without an account"
// Actions:
//   state — every ~10 s while the lesson page or the call is open: the phase, whether the teacher records,
//           "I'm here" (the teacher sees "the next student is waiting"), and the cabinet page the student has
//           open (the teacher's "Открыть работу ученика" shows that task's code)
//   join  — how to join the video room; only while the room is open (5 minutes before the start …
//           15 minutes after the end). The student lands in the waiting room until the teacher lets them in.
// The secret link works only from an hour before the start until the room closes (guestLinkState), and gets the
// slot's Meet link from `state` only while the room is open: it is never in the page itself.

const Body = z.object({
  lessonId: z.string().min(1).max(40).optional(),
  token: z.string().min(10).max(64).optional(),
  action: z.enum(["state", "join"]),
  path: z.string().max(200).optional(),
});

/** Only the student's own cabinet pages are remembered */
const cabinetPath = (path: string | undefined) => (path && /^\/student(\/[\w-]+)*\/?$/.test(path) ? path : null);

export async function POST(request: Request) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const { lessonId, token, action, path } = parsed.data;

  const include = { student: { select: { firstName: true, lastName: true, isActive: true } } } as const;
  let lesson;
  if (lessonId) {
    const user = await getCurrentUser();
    if (!user || user.role !== "STUDENT") return NextResponse.json({ error: "sign in" }, { status: 401 });
    lesson = await prisma.onlineLesson.findFirst({ where: { id: lessonId, studentId: user.id }, include });
  } else if (token) {
    lesson = await prisma.onlineLesson.findFirst({ where: { joinToken: token, guestLink: true }, include });
  }
  if (!lesson || !lesson.student.isActive) return NextResponse.json({ error: "not found" }, { status: 404 });

  const now = new Date();
  if (!lessonId && guestLinkState(lesson, now) !== "on") return NextResponse.json({ error: "not found" }, { status: 404 });
  const phase = lessonPhase(lesson, "student", now);

  if (action === "join") {
    if (phase !== "open") return NextResponse.json({ error: "closed", phase }, { status: 409 });
    const name = `${lesson.student.firstName} ${lesson.student.lastName}`.trim();
    try {
      return NextResponse.json({ join: await joinInfo(lesson, "student", name), name });
    } catch (error) {
      console.error("[online student join]", error);
      return NextResponse.json({ error: "provider" }, { status: 502 });
    }
  }

  if (phase === "open") {
    const page = cabinetPath(path);
    await prisma.onlineLesson.update({ where: { id: lesson.id }, data: { studentSeenAt: now, ...(page ? { studentPath: page } : {}) } });
  }
  return NextResponse.json({
    phase,
    startsAt: lesson.startsAt,
    opensAt: opensAt(lesson, "student"),
    closesAt: closesAt(lesson),
    recording: phase === "open" && lesson.recordingNow,
    ...(!lessonId && { meetUrl: phase === "open" ? lesson.meetUrl : null }),
  });
}
