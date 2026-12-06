import { after, NextResponse } from "next/server";
import { z } from "zod";
import { getDictionary } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { captionForUpload, finishSegment, markDelivered, MAX_PART_BYTES, maybeSendSummary, relayConfigured, relayProofValid, ticketFor } from "@/lib/online/recordings";
import { closeRoom, joinInfo } from "@/lib/online/rooms";
import { lessonEnd, lessonPhase } from "@/lib/online/schedule";
import { studentWork } from "@/lib/online/work";

// The teacher's side of a lesson (admin session). One route, one `action` per call:
//   state          — every ~10 s: "I'm here", recording flag, and the next lesson (is its student waiting?)
//   work           — every few seconds while "Открыть работу ученика" is on: the task the student has open in
//                    their cabinet and its current code (the draft the editor autosaves), read only
//   join           — how to join the video room (as its owner: lets the student in)
//   topic          — the topic for the next recording's captions
//   end            — the lesson is over: room deleted, summary sent once every part has arrived
//   segment-start  — "start recording" → segment number
//   part           — a finished MP4 part (size, duration) → ticket for the Telegram relay
//   delivered      — the relay answered with the Telegram message id
//   segment-stop   — "stop recording" with the number of parts
// No video ever comes here: parts go from the browser to the relay.

const id = z.string().min(1).max(40);
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("state"), lessonId: id }),
  z.object({ action: z.literal("work"), lessonId: id }),
  z.object({ action: z.literal("join"), lessonId: id }),
  z.object({ action: z.literal("topic"), lessonId: id, topic: z.string().max(200) }),
  z.object({ action: z.literal("end"), lessonId: id }),
  z.object({ action: z.literal("segment-start"), lessonId: id }),
  z.object({
    action: z.literal("part"),
    lessonId: id,
    segmentId: id,
    number: z.number().int().min(1).max(500),
    durationSec: z.number().int().min(0).max(24 * 3600),
    sizeBytes: z.number().int().min(1).max(MAX_PART_BYTES),
    width: z.number().int().min(1).max(8192),
    height: z.number().int().min(1).max(8192),
  }),
  z.object({ action: z.literal("delivered"), lessonId: id, partId: id, messageId: z.number().int().positive(), proof: z.string().min(20).max(100) }),
  z.object({ action: z.literal("segment-stop"), lessonId: id, segmentId: id, partsTotal: z.number().int().min(0).max(500) }),
]);

const SEEN_MS = 30_000;

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const body = parsed.data;

  const lesson = await prisma.onlineLesson.findUnique({
    where: { id: body.lessonId },
    include: { student: { select: { firstName: true, lastName: true } } },
  });
  if (!lesson) return NextResponse.json({ error: "not found" }, { status: 404 });
  const now = new Date();

  switch (body.action) {
    case "state": {
      if (lesson.status === "SCHEDULED") await prisma.onlineLesson.update({ where: { id: lesson.id }, data: { teacherSeenAt: now } });
      // The lesson right after this one (back-to-back lessons): its student may already be waiting
      const next = await prisma.onlineLesson.findFirst({
        where: {
          status: "SCHEDULED",
          id: { not: lesson.id },
          startsAt: { gte: lesson.startsAt, lte: new Date(lessonEnd(lesson).getTime() + 30 * 60_000) },
        },
        orderBy: { startsAt: "asc" },
        include: { student: { select: { firstName: true, lastName: true } } },
      });
      return NextResponse.json({
        phase: lessonPhase(lesson, "teacher", now),
        recording: lesson.recordingNow,
        relay: relayConfigured(),
        next: next && {
          id: next.id,
          name: `${next.student.firstName} ${next.student.lastName}`.trim(),
          startsAt: next.startsAt,
          waiting: Boolean(next.studentSeenAt && now.getTime() - next.studentSeenAt.getTime() < SEEN_MS),
        },
      });
    }

    case "work":
      return NextResponse.json(await studentWork(lesson, (await getDictionary()).locale, now));

    case "join": {
      if (lessonPhase(lesson, "teacher", now) !== "open") return NextResponse.json({ error: "closed" }, { status: 409 });
      try {
        return NextResponse.json({ join: await joinInfo(lesson, "teacher", `${user.firstName} ${user.lastName}`.trim()) });
      } catch (error) {
        console.error("[online teacher join]", error);
        return NextResponse.json({ error: "provider" }, { status: 502 });
      }
    }

    case "topic":
      await prisma.onlineLesson.update({ where: { id: lesson.id }, data: { topic: body.topic.trim() || null } });
      return NextResponse.json({ ok: true });

    case "end": {
      const ended = await prisma.onlineLesson.update({
        where: { id: lesson.id },
        data: { status: lesson.status === "CANCELLED" ? "CANCELLED" : "ENDED", endedAt: lesson.endedAt ?? now, recordingNow: false },
      });
      after(async () => {
        await closeRoom(ended);
        await maybeSendSummary(ended.id);
      });
      return NextResponse.json({ ok: true });
    }

    case "segment-start": {
      // Numbered per lesson; a retry after a lost answer just makes the next number
      const last = await prisma.recordingSegment.findFirst({ where: { lessonId: lesson.id }, orderBy: { number: "desc" } });
      const segment = await prisma.recordingSegment.create({
        data: { lessonId: lesson.id, number: (last?.number ?? 0) + 1, topic: lesson.topic },
      });
      await prisma.onlineLesson.update({ where: { id: lesson.id }, data: { recordingNow: true } });
      return NextResponse.json({ segmentId: segment.id, number: segment.number });
    }

    case "part": {
      if (!relayConfigured()) return NextResponse.json({ error: "relay" }, { status: 503 });
      const segment = await prisma.recordingSegment.findFirst({ where: { id: body.segmentId, lessonId: lesson.id } });
      if (!segment) return NextResponse.json({ error: "not found" }, { status: 404 });
      const data = { durationSec: body.durationSec, sizeBytes: body.sizeBytes, width: body.width, height: body.height };
      const part = await prisma.recordingPart.upsert({
        where: { segmentId_number: { segmentId: segment.id, number: body.number } },
        create: { segmentId: segment.id, number: body.number, ...data },
        update: data,
      });
      if (part.sentAt) return NextResponse.json({ partId: part.id, alreadySent: true });
      const caption = await captionForUpload(part.id);
      return NextResponse.json({ partId: part.id, relayUrl: process.env.RECORDING_RELAY_URL, ticket: ticketFor(part, caption) });
    }

    case "delivered": {
      const part = await prisma.recordingPart.findFirst({ where: { id: body.partId, segment: { lessonId: lesson.id } } });
      if (!part) return NextResponse.json({ error: "not found" }, { status: 404 });
      // Only a message id the relay signed for this part: never one made up in the browser
      if (!relayProofValid(part.id, body.messageId, body.proof)) return NextResponse.json({ error: "proof" }, { status: 403 });
      await markDelivered(part.id, body.messageId);
      return NextResponse.json({ ok: true });
    }

    case "segment-stop": {
      const segment = await prisma.recordingSegment.findFirst({ where: { id: body.segmentId, lessonId: lesson.id } });
      if (!segment) return NextResponse.json({ error: "not found" }, { status: 404 });
      await prisma.onlineLesson.update({ where: { id: lesson.id }, data: { recordingNow: false } });
      if (segment.partsTotal === null) await finishSegment(segment.id, body.partsTotal);
      return NextResponse.json({ ok: true });
    }
  }
}
