import type { Locale } from "@/i18n/config";
import { prisma } from "../db";

// "Открыть работу ученика": during an online lesson the student's cabinet reports which page is open
// (OnlineLesson.studentPath, with every state call); on a task page the teacher sees that task's code as the
// student's editor autosaves it (CodeDraft, every few seconds while typing), or the starter code before the
// first keystroke. Read only: nothing here changes the student's work.

/** The student's page counts as current while their lesson page reports in (every ~10 s) */
const FRESH_MS = 30_000;

export type StudentWork =
  | { page: "away" }
  | { page: "other"; path: string }
  | {
      page: "assignment";
      assignment: { id: string; title: string; kind: "CODE" | "TEXT" };
      code: { html: string; css: string; js: string };
      answer: string;
      /** When the editor last saved; null: nothing typed yet (the starter code) */
      savedAt: string | null;
    };

export async function studentWork(
  lesson: { studentId: string; studentPath: string | null; studentSeenAt: Date | null },
  locale: Locale,
  now = new Date(),
): Promise<StudentWork> {
  if (!lesson.studentPath || !lesson.studentSeenAt || now.getTime() - lesson.studentSeenAt.getTime() > FRESH_MS) return { page: "away" };
  const match = /^\/student\/assignments\/([\w-]+)\/?$/.exec(lesson.studentPath);
  if (!match) return { page: "other", path: lesson.studentPath };

  const assignment = await prisma.assignment.findUnique({
    where: { id: match[1] },
    select: {
      id: true,
      titleUz: true,
      titleRu: true,
      kind: true,
      starterHtml: true,
      starterCss: true,
      starterJs: true,
      templateUz: true,
      templateRu: true,
      drafts: { where: { userId: lesson.studentId }, select: { html: true, css: true, js: true, answer: true, updatedAt: true } },
    },
  });
  if (!assignment) return { page: "other", path: lesson.studentPath };
  const draft = assignment.drafts[0];
  return {
    page: "assignment",
    assignment: { id: assignment.id, title: locale === "ru" ? assignment.titleRu : assignment.titleUz, kind: assignment.kind },
    code: draft ? { html: draft.html, css: draft.css, js: draft.js } : { html: assignment.starterHtml, css: assignment.starterCss, js: assignment.starterJs },
    answer: draft?.answer || (locale === "ru" ? assignment.templateRu : assignment.templateUz),
    savedAt: draft ? draft.updatedAt.toISOString() : null,
  };
}
