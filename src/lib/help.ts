import type { HelpStatus, HelpTopic } from "@/generated/prisma/client";

// «Ask the teacher»: a student asks about a task (or in general), the teacher answers on the platform.
// This file is shared by the server and the browser; the database queries are in help-data.ts.

export const HELP_TOPICS = ["TASK", "CODE", "TESTS", "OTHER"] as const satisfies readonly HelpTopic[];
export const HELP_MESSAGE_MAX = 1000;
/** More open questions than this and the student first waits for answers */
export const HELP_OPEN_MAX = 5;

export type HelpCode = { html: string; css: string; js: string } | { answer: string };

/** What the student sees about their question on the task page and at home */
export type HelpRequestDTO = {
  id: string;
  topic: HelpTopic;
  message: string;
  status: HelpStatus;
  answer: string | null;
  answeredBy: string | null;
  createdAt: string;
  answeredAt: string | null;
  seen: boolean;
};

export type HelpRow = {
  id: string;
  topic: HelpTopic;
  message: string;
  status: HelpStatus;
  answer: string | null;
  createdAt: Date;
  answeredAt: Date | null;
  seenAt: Date | null;
  answeredBy: { firstName: string } | null;
};

export function toHelpDTO(row: HelpRow): HelpRequestDTO {
  return {
    id: row.id,
    topic: row.topic,
    message: row.message,
    status: row.status,
    answer: row.answer,
    answeredBy: row.answeredBy?.firstName ?? null,
    createdAt: row.createdAt.toISOString(),
    answeredAt: row.answeredAt?.toISOString() ?? null,
    seen: row.seenAt !== null,
  };
}
