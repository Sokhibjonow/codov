"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { getCurrentUser } from "./auth";
import { prisma } from "./db";
import { HELP_MESSAGE_MAX, HELP_OPEN_MAX, HELP_TOPICS, toHelpDTO, type HelpRequestDTO } from "./help";
import { helpStudentSelect as helpSelect } from "./help-data";
import { studentOpenAssignmentWhere } from "./learning";
import { sendAdminTelegram } from "./leads";
import { notify } from "./notifications";
import { SITE_URL } from "./site";
import { fullName } from "./users";

const MAX_FILE = 100_000;
const text = (max: number) => z.string().max(max * 2).transform((s) => s.replace(/\r\n?/g, "\n").trim().slice(0, max));

const askSchema = z.object({
  assignmentId: z.string().min(1).max(64).nullable(),
  topic: z.enum(HELP_TOPICS),
  message: text(HELP_MESSAGE_MAX),
  code: z
    .union([
      z.object({ html: z.string().max(MAX_FILE), css: z.string().max(MAX_FILE), js: z.string().max(MAX_FILE) }),
      z.object({ answer: z.string().max(MAX_FILE) }),
    ])
    .nullable(),
  testsPassed: z.number().int().min(0).max(1000).nullable(),
  testsTotal: z.number().int().min(0).max(1000).nullable(),
});

export type AskResult = { ok: true; request: HelpRequestDTO } | { ok: false; error: "invalid" | "tooMany" | "forbidden" };


const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const TOPIC_RU = { TASK: "не понял задание", CODE: "код не работает", TESTS: "проверка не проходит", OTHER: "другое" } as const;

export async function askForHelp(input: z.input<typeof askSchema>): Promise<AskResult> {
  const user = await getCurrentUser();
  if (!user || user.role !== "STUDENT") return { ok: false, error: "forbidden" };
  const parsed = askSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const data = parsed.data;
  // A question needs either words or a task to look at
  if (!data.message && !data.assignmentId) return { ok: false, error: "invalid" };

  const assignment = data.assignmentId
    ? await prisma.assignment.findFirst({
        where: { id: data.assignmentId, ...(await studentOpenAssignmentWhere(user.id)) },
        select: { id: true, titleUz: true, titleRu: true },
      })
    : null;
  if (data.assignmentId && !assignment) return { ok: false, error: "forbidden" };

  // Asking again about the same task updates the waiting question instead of adding another one
  const waiting = assignment
    ? await prisma.helpRequest.findFirst({ where: { studentId: user.id, assignmentId: assignment.id, status: "OPEN" }, select: { id: true } })
    : null;
  if (!waiting && (await prisma.helpRequest.count({ where: { studentId: user.id, status: "OPEN" } })) >= HELP_OPEN_MAX)
    return { ok: false, error: "tooMany" };

  const fields = {
    topic: data.topic,
    message: data.message,
    code: (data.code ?? undefined) as Prisma.InputJsonValue | undefined,
    testsPassed: data.testsPassed,
    testsTotal: data.testsTotal,
  };
  const row = waiting
    ? await prisma.helpRequest.update({ where: { id: waiting.id }, data: { ...fields, createdAt: new Date() }, select: helpSelect })
    : await prisma.helpRequest.create({ data: { ...fields, studentId: user.id, assignmentId: assignment?.id ?? null }, select: helpSelect });

  if (!waiting) {
    const studentName = fullName(user);
    const admins = await prisma.user.findMany({ where: { role: "ADMIN", isActive: true }, select: { id: true } });
    after(() =>
      Promise.allSettled([
        notify(
          admins.map((a) => a.id),
          "help.requested",
          { helpId: row.id, studentName, topic: data.topic, titleUz: assignment?.titleUz ?? "", titleRu: assignment?.titleRu ?? "" },
        ),
        sendAdminTelegram(
          [
            `<b>Ученик просит помощи</b>`,
            "",
            `Ученик: ${escape(studentName)}`,
            assignment ? `Задание: «${escape(assignment.titleRu || assignment.titleUz)}»` : "Общий вопрос",
            `Тема: ${TOPIC_RU[data.topic]}`,
            ...(data.testsTotal ? [`Проверки: ${data.testsPassed ?? 0} из ${data.testsTotal}`] : []),
            ...(data.message ? ["", `«${escape(data.message.slice(0, 500))}»`] : []),
            "",
            `<a href="${SITE_URL}/admin/help/${row.id}">Открыть и ответить</a>`,
          ].join("\n"),
        ),
      ]),
    );
  }

  revalidatePath("/admin", "layout");
  return { ok: true, request: toHelpDTO(row) };
}

/** The student figured it out themselves: the question leaves the teacher's list. */
export async function closeOwnHelp(id: string) {
  const user = await getCurrentUser();
  if (!user || user.role !== "STUDENT") return;
  await prisma.helpRequest.updateMany({ where: { id, studentId: user.id, status: "OPEN" }, data: { status: "RESOLVED" } });
  revalidatePath("/admin", "layout");
}

export async function markHelpSeen(id: string) {
  const user = await getCurrentUser();
  if (!user || user.role !== "STUDENT") return;
  await prisma.helpRequest.updateMany({ where: { id, studentId: user.id, status: "ANSWERED", seenAt: null }, data: { seenAt: new Date() } });
}

/** Light check the task page runs while a question waits: has it been answered? */
export async function getHelpStatus(id: string) {
  const user = await getCurrentUser();
  if (!user || user.role !== "STUDENT") return null;
  const row = await prisma.helpRequest.findFirst({ where: { id, studentId: user.id }, select: helpSelect });
  return row ? toHelpDTO(row) : null;
}

// ───────────── Teacher ─────────────

export type AnswerState = { error?: "empty" | "gone"; ok?: boolean } | undefined;

async function requireAdmin() {
  const user = await getCurrentUser();
  return user?.role === "ADMIN" ? user : null;
}

async function notifyStudent(id: string) {
  const row = await prisma.helpRequest.findUnique({
    where: { id },
    select: { studentId: true, assignmentId: true, assignment: { select: { titleUz: true, titleRu: true } } },
  });
  if (!row) return;
  await notify([row.studentId], "help.answered", {
    helpId: id,
    assignmentId: row.assignmentId,
    titleUz: row.assignment?.titleUz ?? "",
    titleRu: row.assignment?.titleRu ?? "",
  });
}

export async function answerHelp(id: string, _state: AnswerState, formData: FormData): Promise<AnswerState> {
  const admin = await requireAdmin();
  if (!admin) return { error: "gone" };
  const answer = String(formData.get("answer") ?? "").replace(/\r\n?/g, "\n").trim().slice(0, 4000);
  if (!answer) return { error: "empty" };

  // An answer can also be corrected later; the student then sees it as new again
  const updated = await prisma.helpRequest.updateMany({
    where: { id },
    data: { status: "ANSWERED", answer, answeredById: admin.id, answeredAt: new Date(), seenAt: null },
  });
  if (updated.count === 0) return { error: "gone" };
  after(() => notifyStudent(id));
  revalidatePath("/admin", "layout");
  return { ok: true };
}

/** Explained in class or by phone: no written answer needed. */
export async function resolveHelp(id: string) {
  const admin = await requireAdmin();
  if (!admin) return;
  await prisma.helpRequest.updateMany({ where: { id, status: "OPEN" }, data: { status: "RESOLVED", answeredById: admin.id, answeredAt: new Date() } });
  revalidatePath("/admin", "layout");
}
