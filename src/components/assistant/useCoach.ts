"use client";

import { useEffect, useRef } from "react";
import { getLiveTask, liveWorkPayload } from "./live-task";

export type Nudge = {
  id: string;
  text: string;
  lessons: { id: string; title: string }[];
  signal: "stuck" | "error" | "slow" | "passed";
};

const TICK_MS = 10_000;
/** Between two tips on one task (the server also keeps two minutes between any two tips) */
const GAP_MS = 4 * 60_000;
const MAX_PER_TASK = 4;
/** The student counts as working on the task if they typed in the last few minutes */
const ACTIVE_MS = 3 * 60_000;
/** An error in the console this long, while the student has paused typing */
const ERROR_MS = 60_000;
const PAUSE_MS = 15_000;
/** The same checks failing this long while the student keeps editing */
const STUCK_MS = 4 * 60_000;
/** A task that takes this long gets one tip */
const SLOW_MS = 12 * 60_000;

/**
 * Watches the task the student works on (live-task) and asks the helper for a tip when they seem stuck:
 * the same autotests keep failing, an error stays in the console, or the task takes very long.
 * Praises once when all autotests pass after some failed. Never more than a few tips per task.
 */
export function useCoach({ assignmentId, pathname, onNudge }: { assignmentId: string | null; pathname: string; onNudge: (nudge: Nudge) => void }) {
  const onNudgeRef = useRef(onNudge);
  useEffect(() => {
    onNudgeRef.current = onNudge;
  }, [onNudge]);

  useEffect(() => {
    if (!assignmentId || !pathname.startsWith(`/student/assignments/${assignmentId}`)) return;

    const state = {
      sent: 0,
      lastAt: 0,
      busy: false,
      praised: false,
      sawFailing: false,
      slowSent: false,
      errorKey: "",
      errorSince: 0,
      failKey: "",
      failSince: 0,
    };

    const ask = async (signal: Nudge["signal"]) => {
      state.busy = true;
      state.lastAt = Date.now();
      state.sent++;
      try {
        const response = await fetch("/api/assistant/nudge", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ signal, page: pathname, live: liveWorkPayload(getLiveTask()) }),
        });
        const data = (await response.json().catch(() => null)) as { nudge?: Omit<Nudge, "signal"> | null } | null;
        if (data?.nudge) onNudgeRef.current({ ...data.nudge, signal });
      } catch {
        // offline: no tip this time
      } finally {
        state.busy = false;
      }
    };

    const tick = () => {
      const task = getLiveTask();
      if (!task || task.assignmentId !== assignmentId || task.locked || task.kind !== "CODE" || state.busy) return;
      const now = Date.now();

      const errorKey = task.consoleErrors.join("\n");
      if (errorKey !== state.errorKey) {
        state.errorKey = errorKey;
        state.errorSince = now;
      }
      const failKey = task.failing ? [...task.failing].sort().join(",") : "";
      if (failKey !== state.failKey) {
        state.failKey = failKey;
        state.failSince = now;
      }
      if (failKey) state.sawFailing = true;

      const allPassed = task.testCount > 0 && task.failing !== null && task.failing.length === 0;
      if (allPassed && state.sawFailing && !state.praised) {
        state.praised = true;
        void ask("passed");
        return;
      }

      if (state.sent >= MAX_PER_TASK || now - state.lastAt < GAP_MS) return;
      if (!task.lastEditAt || now - task.lastEditAt > ACTIVE_MS) return;

      if (errorKey && now - state.errorSince > ERROR_MS && now - task.lastEditAt > PAUSE_MS) {
        state.errorSince = now;
        void ask("error");
      } else if (failKey && now - state.failSince > STUCK_MS && task.lastEditAt > state.failSince) {
        state.failSince = now;
        void ask("stuck");
      } else if (!state.slowSent && !allPassed && now - task.openedAt > SLOW_MS) {
        state.slowSent = true;
        void ask("slow");
      }
    };

    const timer = setInterval(tick, TICK_MS);
    return () => clearInterval(timer);
  }, [assignmentId, pathname]);
}
