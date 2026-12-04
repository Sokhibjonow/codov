"use client";

import { useSyncExternalStore } from "react";
import { frameCsp } from "@/lib/preview";

const subscribe = () => () => {};

/** frameCsp for the address the page is on; null while rendering on the server (frames are drawn in the browser only). */
export function useFrameCsp() {
  const origin = useSyncExternalStore(subscribe, () => window.location.origin, () => null);
  return origin ? frameCsp(origin) : null;
}
