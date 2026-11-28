"use client";

import { useEffect, useRef } from "react";
import { getLiveTask, liveWorkPayload, type LiveProgress } from "./live-task";

export type Nudge = {
  id: string;
  text: string;
  lessons: { id: string; title: string }[];
  signal: "stuck" | "error" | "slow" | "passed";
};

/** What the coach noticed; the widget turns it into a celebration, a small cheer or a tip. */
export type CoachEvent =
  | { type: "allPassed"; total: number; praise: Promise<string | null> }
  | { type: "progress"; passed: number; total: number }
  | { type: "errorFixed" }
  | { type: "regression"; before: number; now: number; total: number }
  | { type: "tip"; nudge: Nudge };

const TICK_MS = 3_000;
/** Unasked tips from the helper on one task (the server keeps the same cap) */
const MAX_TIPS = 3;
const TIP_GAP_MS = 3 * 60_000;
/** The student counts as working on the task if they typed in the last few minutes */
const ACTIVE_MS = 3 * 60_000;
/** An error in the console this long, while the student has paused typing */
const ERROR_MS = 60_000;
const PAUSE_MS = 15_000;
/** No new check passing for this long while the student keeps editing */
const STUCK_MS = 4 * 60_000;
/** A task that takes this long gets one tip */
const SLOW_MS = 12 * 60_000;
/** Small cheers and warnings don't follow each other too fast */
const CHEER_GAP_MS = 20_000;
const REGRESSION_GAP_MS = 3 * 60_000;
const MAX_REGRESSION_TIPS = 2;
/** An error that stayed at least this long, then disappeared after the student's edit, counts as fixed */
const ERROR_FIX_MIN_MS = 8_000;
const ERROR_GONE_MS = 2_500;

/**
 * Watches the task the student works on (live-task, updated by the workspace) and reacts on its own:
 * cheers when another autotest passes or an error is fixed, celebrates when every check passes,
 * warns when a change broke checks that passed before, and asks the helper for a tip when the
 * student seems stuck (tips only when `tipsOn`).
 */
export function useCoach({
  assignmentId,
  tipsOn,
  pathname,
  onEvent,
}: {
  assignmentId: string | null;
  tipsOn: boolean;
  pathname: string;
  onEvent: (event: CoachEvent) => void;
}) {
  const onEventRef = useRef(onEvent);
  const tipsOnRef = useRef(tipsOn);
  useEffect(() => {
    onEventRef.current = onEvent;
    tipsOnRef.current = tipsOn;
  }, [onEvent, tipsOn]);

  useEffect(() => {
    if (!assignmentId || !pathname.startsWith(`/student/assignments/${assignmentId}`)) return;

    const state = {
      tips: 0,
      lastTipAt: 0,
      busy: false,
      slowSent: false,
      // autotests
      seenFailing: undefined as string[] | null | undefined,
      lastPassed: null as number | null,
      best: 0,
      bestAt: 0,
      lastCheerAt: 0,
      regressionTips: 0,
      lastRegressionAt: 0,
      // console errors
      errorKey: "",
      errorSince: 0,
      errorStartedAt: 0,
      errorGoneSince: 0,
    };

    const progress = (total: number): LiveProgress | null =>
      state.lastPassed === null ? null : { passed: state.lastPassed, total, best: state.best, minutesSinceBest: (Date.now() - state.bestAt) / 60_000 };

    const request = async (signal: Nudge["signal"], total: number) => {
      const response = await fetch("/api/assistant/nudge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ signal, page: pathname, live: liveWorkPayload(getLiveTask(), progress(total)) }),
      });
      const data = (await response.json().catch(() => null)) as { nudge?: Omit<Nudge, "signal"> | null } | null;
      return data?.nudge ?? null;
    };

    const askTip = async (signal: Exclude<Nudge["signal"], "passed">, total: number) => {
      state.busy = true;
      state.lastTipAt = Date.now();
      state.tips++;
      try {
        const nudge = await request(signal, total);
        if (nudge) onEventRef.current({ type: "tip", nudge: { ...nudge, signal } });
      } catch {
        // offline: no tip this time
      } finally {
        state.busy = false;
      }
    };

    const cheer = (event: CoachEvent, now: number) => {
      if (now - state.lastCheerAt < CHEER_GAP_MS) return;
      state.lastCheerAt = now;
      onEventRef.current(event);
    };

    /** A new autotest run finished (the workspace runs them quietly after the student stops typing) */
    const onResults = (passed: number, total: number, now: number) => {
      const before = state.lastPassed;
      state.lastPassed = passed;
      if (before === null) {
        // The state the task was opened in: nothing to react to yet
        state.best = passed;
        state.bestAt = now;
        return;
      }
      if (passed === total && before < total) {
        state.lastCheerAt = now;
        const praise = request("passed", total)
          .then((nudge) => nudge?.text ?? null)
          .catch(() => null);
        onEventRef.current({ type: "allPassed", total, praise });
      } else if (passed > before) {
        cheer({ type: "progress", passed, total }, now);
      } else if (passed < before && state.regressionTips < MAX_REGRESSION_TIPS && now - state.lastRegressionAt > REGRESSION_GAP_MS) {
        state.regressionTips++;
        state.lastRegressionAt = now;
        onEventRef.current({ type: "regression", before, now: passed, total });
      }
      if (passed > state.best) {
        state.best = passed;
        state.bestAt = now;
      }
    };

    const tick = () => {
      const task = getLiveTask();
      if (!task || task.assignmentId !== assignmentId || task.locked || task.kind !== "CODE") return;
      const now = Date.now();
      if (!state.bestAt) state.bestAt = now;

      // Autotests: every run stores a new array, so a changed reference is a new result
      if (task.failing !== state.seenFailing) {
        state.seenFailing = task.failing;
        if (task.failing && task.testCount > 0) onResults(task.testCount - task.failing.length, task.testCount, now);
      }

      // Console errors: how long the same error stays, and whether the student made it go away
      const errorKey = task.consoleErrors.join("\n");
      if (errorKey !== state.errorKey) {
        if (errorKey && !state.errorKey) state.errorStartedAt = now;
        state.errorKey = errorKey;
        state.errorSince = now;
        state.errorGoneSince = errorKey ? 0 : now;
      }
      if (
        !errorKey &&
        state.errorStartedAt &&
        state.errorGoneSince &&
        now - state.errorGoneSince >= ERROR_GONE_MS &&
        state.errorGoneSince - state.errorStartedAt >= ERROR_FIX_MIN_MS &&
        task.lastEditAt > state.errorStartedAt
      ) {
        state.errorStartedAt = 0;
        cheer({ type: "errorFixed" }, now);
      }

      // Tips from the helper
      if (!tipsOnRef.current || state.busy || state.tips >= MAX_TIPS || now - state.lastTipAt < TIP_GAP_MS) return;
      if (!task.lastEditAt || now - task.lastEditAt > ACTIVE_MS) return;
      const allPassed = task.testCount > 0 && state.lastPassed === task.testCount;

      if (errorKey && now - state.errorSince > ERROR_MS && now - task.lastEditAt > PAUSE_MS) {
        state.errorSince = now;
        void askTip("error", task.testCount);
      } else if (state.lastPassed !== null && !allPassed && now - state.bestAt > STUCK_MS && task.lastEditAt > state.bestAt) {
        state.bestAt = now;
        void askTip("stuck", task.testCount);
      } else if (!state.slowSent && !allPassed && now - task.openedAt > SLOW_MS) {
        state.slowSent = true;
        void askTip("slow", task.testCount);
      }
    };

    const timer = setInterval(tick, TICK_MS);
    return () => clearInterval(timer);
  }, [assignmentId, pathname]);
}
