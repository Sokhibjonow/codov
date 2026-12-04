"use server";

import { revalidatePath } from "next/cache";
import { getDictionary } from "@/i18n/server";
import { fail, formText, type ActionState } from "@/lib/action-state";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { cleanFallbackUrl, dropUntouchedLessons, ensureLessons, newJoinToken, parseTime } from "@/lib/online/schedule";

const PATH = "/admin/online";

/** Adds a weekly slot or changes one (id given). Future lessons nobody has opened follow the change. */
export async function saveSlotAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser("ADMIN");
  const { t } = await getDictionary();
  const to = t.online;

  const id = formText(formData, "id") || null;
  const studentId = formText(formData, "studentId");
  const weekday = Number(formText(formData, "weekday"));
  const startMinute = parseTime(formText(formData, "time"));
  const durationMin = Number(formText(formData, "duration") || 60);
  const fallbackUrl = cleanFallbackUrl(formText(formData, "fallbackUrl"));
  const guestLink = formData.get("guestLink") === "on";

  if (!studentId) return fail(to.noStudent);
  if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7) return fail(to.badTime);
  if (startMinute === null) return fail(to.badTime);
  if (!Number.isInteger(durationMin) || durationMin < 15 || durationMin > 180) return fail(to.badDuration);
  if (fallbackUrl === undefined) return fail(to.badUrl);

  const student = await prisma.user.findFirst({ where: { id: studentId, role: "STUDENT", isActive: true }, select: { id: true } });
  if (!student) return fail(to.noStudent);

  // One teacher: two students can't have the same start on the same day
  const taken = await prisma.onlineSlot.findFirst({
    where: { isActive: true, weekday, startMinute, ...(id ? { id: { not: id } } : {}) },
    select: { id: true },
  });
  if (taken) return fail(to.slotTaken);

  const data = { studentId, weekday, startMinute, durationMin, fallbackUrl, guestLink };
  if (id) {
    await prisma.onlineSlot.update({ where: { id }, data });
    await dropUntouchedLessons(id);
    // Lessons that stay (already opened or reminded) still get the new spare link and way in
    await prisma.onlineLesson.updateMany({ where: { slotId: id, status: "SCHEDULED" }, data: { fallbackUrl, guestLink } });
  } else {
    await prisma.onlineSlot.create({ data });
  }
  await ensureLessons();
  revalidatePath(PATH);
  return { ok: true, message: to.saved };
}

export async function removeSlotAction(formData: FormData) {
  await requireUser("ADMIN");
  const id = formText(formData, "id");
  await prisma.onlineSlot.update({ where: { id }, data: { isActive: false } });
  await dropUntouchedLessons(id);
  revalidatePath(PATH);
}

/** One lesson: cancel, bring back, a new student link, or its card (topic, spare link). */
export async function lessonAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser("ADMIN");
  const { t } = await getDictionary();
  const id = formText(formData, "id");
  const lesson = await prisma.onlineLesson.findUnique({ where: { id }, select: { id: true, status: true } });
  if (!lesson) return fail(t.common.errors.notFound);

  switch (formText(formData, "intent")) {
    case "cancel":
      if (lesson.status === "SCHEDULED") await prisma.onlineLesson.update({ where: { id }, data: { status: "CANCELLED", recordingNow: false } });
      break;
    case "restore":
      if (lesson.status === "CANCELLED") await prisma.onlineLesson.update({ where: { id }, data: { status: "SCHEDULED" } });
      break;
    case "newLink":
      await prisma.onlineLesson.update({ where: { id }, data: { joinToken: newJoinToken() } });
      break;
    case "details": {
      const fallbackUrl = cleanFallbackUrl(formText(formData, "fallbackUrl"));
      if (fallbackUrl === undefined) return fail(t.online.badUrl);
      const topic = formText(formData, "topic").slice(0, 200) || null;
      const sendToStudent = formData.get("sendToStudent") === "on";
      await prisma.onlineLesson.update({ where: { id }, data: { fallbackUrl, topic, sendToStudent } });
      break;
    }
    default:
      return fail(t.common.errors.notFound);
  }
  revalidatePath(PATH);
  return { ok: true, message: t.online.saved };
}
