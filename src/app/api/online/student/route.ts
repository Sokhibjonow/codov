import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { joinInfo } from "@/lib/online/rooms";
import { closesAt, lessonPhase, opensAt } from "@/lib/online/schedule";

// The student's side of a lesson, opened by the secret link /onlayn/<token> (no login).
//   state — every ~10 s while the page is open: the phase, whether the teacher records, and "I'm here"
//           (the teacher sees "the next student is waiting")
//   join  — how to join the video room; only while the room is open (5 minutes before the start …
//           15 minutes after the end). The student lands in the waiting room until the teacher lets them in.

const Body = z.object({ token: z.string().min(10).max(64), action: z.enum(["state", "join"]) });

export async function POST(request: Request) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const { token, action } = parsed.data;

  const lesson = await prisma.onlineLesson.findUnique({
    where: { joinToken: token },
    include: { student: { select: { firstName: true, lastName: true, isActive: true } } },
  });
  if (!lesson || !lesson.student.isActive) return NextResponse.json({ error: "not found" }, { status: 404 });

  const now = new Date();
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

  if (phase === "open") await prisma.onlineLesson.update({ where: { id: lesson.id }, data: { studentSeenAt: now } });
  return NextResponse.json({
    phase,
    startsAt: lesson.startsAt,
    opensAt: opensAt(lesson, "student"),
    closesAt: closesAt(lesson),
    recording: phase === "open" && lesson.recordingNow,
  });
}
