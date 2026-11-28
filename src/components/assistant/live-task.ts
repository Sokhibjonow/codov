"use client";

import { useSyncExternalStore } from "react";
import type { CodeFiles } from "@/lib/preview";

/**
 * The task the student is working on right now, as the editor sees it. The workspace writes here,
 * the helper reads it: it sends the work along with questions and watches it for unasked tips.
 */
export type LiveTask = {
  assignmentId: string;
  kind: "CODE" | "TEXT";
  /** Submitted and waiting for the teacher (or accepted): nothing to coach */
  locked: boolean;
  code?: CodeFiles;
  answer?: string;
  /** Number of autotests of the task */
  testCount: number;
  /** Ids of the failing autotests after the last run; null until they ran */
  failing: string[] | null;
  /** Errors in the preview console since the last run of the page */
  consoleErrors: string[];
  openedAt: number;
  lastEditAt: number;
};

let current: LiveTask | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function setLiveTask(task: LiveTask | null) {
  current = task;
  emit();
}

export function updateLiveTask(assignmentId: string, patch: Partial<LiveTask> | ((task: LiveTask) => Partial<LiveTask>)) {
  if (!current || current.assignmentId !== assignmentId) return;
  current = { ...current, ...(typeof patch === "function" ? patch(current) : patch) };
  emit();
}

export function getLiveTask() {
  return current;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Re-renders only when the picked value changes (the code changes on every key press). */
export function useLiveTaskValue<T extends string | number | boolean | null>(pick: (task: LiveTask | null) => T) {
  return useSyncExternalStore(
    subscribe,
    () => pick(current),
    () => pick(null),
  );
}

/** Checks passing now, the most passed so far, and minutes since that best (kept by the coach) */
export type LiveProgress = { passed: number; total: number; best: number; minutesSinceBest: number };

/** The work to send with a question or a tip request. */
export function liveWorkPayload(task: LiveTask | null, progress: LiveProgress | null = null) {
  if (!task) return null;
  return {
    code: task.kind === "CODE" ? task.code : undefined,
    answer: task.kind === "TEXT" ? task.answer : undefined,
    failing: task.failing,
    consoleErrors: task.consoleErrors.slice(-5),
    minutesOnTask: (Date.now() - task.openedAt) / 60_000,
    progress,
  };
}
