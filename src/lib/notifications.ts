import type { Prisma } from "@/generated/prisma/client";
import { publish } from "./chat/bus";
import { prisma } from "./db";
import { studentOpenAssignmentWhere } from "./learning";
import { queueTelegram } from "./telegram-notify";

// In-app notifications (the bell). Texts are built on the client from `type` + `data`,
// so they follow the viewer's language.

export type NotificationData = {
  "submission.new": { submissionId: string; assignmentId: string; studentName: string; titleUz: string; titleRu: string };
  "submission.reviewed": {
    submissionId: string;
    assignmentId: string;
    status: "ACCEPTED" | "RETURNED";
    score: number | null;
    maxScore: number;
    titleUz: string;
    titleRu: string;
    /** Set for parents */
    childId?: string;
    childName?: string;
  };
  "assignment.new": { assignmentId: string; titleUz: string; titleRu: string };
  "lesson.opened": { lessonId: string; titleUz: string; titleRu: string };
  "deadline.soon": { assignmentId: string; titleUz: string; titleRu: string; dueAt: string };
  "attendance.absent": { childId: string; childName: string; date: string; groupName: string };
  "lead.new": { leadId: string; name: string; phone: string };
  "help.requested": { helpId: string; studentName: string; topic: "TASK" | "CODE" | "TESTS" | "OTHER"; titleUz: string; titleRu: string };
  "help.answered": { helpId: string; assignmentId: string | null; titleUz: string; titleRu: string };
  "portfolio.requested": { studentId: string; studentName: string };
  "portfolio.opened": Record<string, never>;
  "certificate.issued": { certificateId: string; titleUz: string; titleRu: string; /** Set for parents */ childId?: string; childName?: string };
  /** From the teacher to many people at once: a contest, an event, news */
  announcement: { announcementId: string; text: string };
};

export type NotificationType = keyof NotificationData;

export type NotificationItem = {
  [K in NotificationType]: { id: string; type: K; data: NotificationData[K]; read: boolean; createdAt: string };
}[NotificationType];

/**
 * Into the bell of each person, and their Telegram if linked. With `key`, a person who already has a
 * notification with that key gets nothing: the unique index decides, so simultaneous calls can't both send.
 */
export async function notify<K extends NotificationType>(userIds: string[], type: K, data: NotificationData[K], key?: string) {
  let recipients = [...new Set(userIds)];
  if (recipients.length === 0) return;
  const rows = recipients.map((userId) => ({ userId, type, data: data as unknown as Prisma.InputJsonValue, key }));
  if (key) {
    const created = await prisma.notification.createManyAndReturn({ data: rows, skipDuplicates: true, select: { userId: true } });
    recipients = created.map((n) => n.userId);
    if (recipients.length === 0) return;
  } else {
    await prisma.notification.createMany({ data: rows });
  }
  publish(recipients, { type: "notification" });
  // People who linked the bot also get it in Telegram (after the response, never blocking it)
  await queueTelegram(recipients, type, data);
}

/** Tells the students who can see a newly published assignment (once per assignment). */
export async function notifyAssignmentPublished(assignmentId: string) {
  const assignment = await prisma.assignment.findUnique({
    where: { id: assignmentId },
    select: {
      id: true,
      titleUz: true,
      titleRu: true,
      isPublished: true,
      lesson: { select: { isPublished: true, module: { select: { course: { select: { isPublished: true, groups: { select: { groupId: true } } } } } } } },
    },
  });
  const course = assignment?.lesson.module.course;
  if (!assignment?.isPublished || !assignment.lesson.isPublished || !course?.isPublished) return;

  const students = await prisma.user.findMany({
    where: {
      role: "STUDENT",
      isActive: true,
      groupMemberships: { some: { groupId: { in: course.groups.map((g) => g.groupId) } } },
    },
    select: { id: true },
  });
  const already = await prisma.notification.findMany({
    where: { type: "assignment.new", userId: { in: students.map((s) => s.id) }, data: { path: ["assignmentId"], equals: assignmentId } },
    select: { userId: true },
  });
  const notified = new Set(already.map((n) => n.userId));

  await notify(
    students.map((s) => s.id).filter((id) => !notified.has(id)),
    "assignment.new",
    { assignmentId, titleUz: assignment.titleUz, titleRu: assignment.titleRu },
  );
}

const REMINDER_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * Creates "deadline in less than 24 hours" reminders for a student. Called when the student's
 * pages load, so no background scheduler is needed.
 */
export async function ensureDeadlineReminders(studentId: string) {
  const now = new Date();
  const soon = await prisma.assignment.findMany({
    where: {
      ...(await studentOpenAssignmentWhere(studentId)),
      deadlines: { some: { dueAt: { gt: now, lte: new Date(now.getTime() + REMINDER_WINDOW_MS) }, group: { members: { some: { userId: studentId } } } } },
      submissions: { none: { studentId, status: { in: ["SUBMITTED", "NEEDS_REVIEW", "ACCEPTED"] } } },
    },
    select: {
      id: true,
      titleUz: true,
      titleRu: true,
      deadlines: {
        where: { group: { members: { some: { userId: studentId } } } },
        orderBy: { dueAt: "asc" },
        take: 1,
        select: { dueAt: true },
      },
    },
  });
  if (soon.length === 0) return;

  const existing = await prisma.notification.findMany({
    where: { userId: studentId, type: "deadline.soon", createdAt: { gt: new Date(now.getTime() - 3 * REMINDER_WINDOW_MS) } },
    select: { data: true },
  });
  const reminded = new Set(existing.map((n) => (n.data as { assignmentId?: string }).assignmentId));

  for (const assignment of soon) {
    if (reminded.has(assignment.id) || !assignment.deadlines[0]) continue;
    const dueAt = assignment.deadlines[0].dueAt.toISOString();
    // Once per task and due time, even when the page and the hourly job run at the same moment
    await notify(
      [studentId],
      "deadline.soon",
      { assignmentId: assignment.id, titleUz: assignment.titleUz, titleRu: assignment.titleRu, dueAt },
      `deadline:${assignment.id}:${dueAt}`,
    );
  }
}

export async function unreadNotificationCount(userId: string) {
  return prisma.notification.count({ where: { userId, readAt: null } });
}
