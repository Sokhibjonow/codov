"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { newFrameNonce, type FrameGuardMessage } from "@/lib/preview";

/** How long a load may wait for the page's «it's me» message (it is sent earlier, on DOMContentLoaded). */
const GRACE_MS = 2000;

function isGuardMessage(data: unknown): data is FrameGuardMessage {
  return typeof data === "object" && data !== null && typeof (data as FrameGuardMessage).__codovFrame === "string";
}

/**
 * Watches a frame with a student's page (see frameGuard in lib/preview): every load of the frame must be the
 * student's own document, which says so with the current nonce. A load without it means the page went to
 * another address inside the frame, and `left` turns true: show FrameLeft instead of the frame.
 * `renew()` gives the nonce for a new document (a new run) and clears `left`.
 */
export function useFrameGuard(frameRef: RefObject<HTMLIFrameElement | null>, enabled = true) {
  const [nonce, setNonce] = useState(() => (typeof window === "undefined" ? "" : newFrameNonce()));
  const [left, setLeft] = useState(false);
  const state = useRef({ nonce, ready: false, timer: 0 });

  const renew = useCallback(() => {
    clearTimeout(state.current.timer);
    const next = newFrameNonce();
    state.current = { nonce: next, ready: false, timer: 0 };
    setNonce(next);
    setLeft(false);
    return next;
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frameRef.current?.contentWindow || !isGuardMessage(event.data)) return;
      if (state.current.nonce && event.data.__codovFrame === state.current.nonce) state.current.ready = true;
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [enabled, frameRef]);

  useEffect(() => () => clearTimeout(state.current.timer), []);

  /** For the frame's onLoad. */
  const onLoad = useCallback(() => {
    if (!enabled) return;
    const current = state.current;
    if (current.ready) {
      current.ready = false;
      return;
    }
    clearTimeout(current.timer);
    current.timer = window.setTimeout(() => {
      if (state.current !== current) return; // a new run started meanwhile
      if (current.ready) current.ready = false;
      else setLeft(true);
    }, GRACE_MS);
  }, [enabled]);

  return { nonce: enabled ? nonce : undefined, left: enabled && left, onLoad, renew };
}
