import { z } from "zod";
import type { LiveWork } from "@/lib/ai/assistant";

const file = z.string().max(60_000);

/** What the student's editor sends along: their current work on the task on screen. */
export const liveSchema = z
  .object({
    code: z.object({ html: file, css: file, js: file }).optional(),
    answer: z.string().max(30_000).optional(),
    failing: z.array(z.string().max(64)).max(40).nullable().optional(),
    consoleErrors: z.array(z.string().max(500)).max(5).optional(),
    minutesOnTask: z.number().min(0).max(24 * 60).optional(),
    progress: z
      .object({ passed: z.number().int().min(0).max(100), total: z.number().int().min(0).max(100), best: z.number().int().min(0).max(100), minutesSinceBest: z.number().min(0).max(24 * 60) })
      .nullable()
      .optional(),
  })
  .nullable()
  .optional()
  .transform((v): LiveWork | null => v ?? null);

export const pageSchema = z.string().max(300).regex(/^\/student(\/|$)/).catch("/student");

export function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}
