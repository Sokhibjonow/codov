import type { JoinInfo } from "../rooms";
import type { Call, CallOptions } from "./types";

export type { Call, CallEvents, CallMessage, CallOptions, CallStatus, Guest, Network, Peer } from "./types";
export type { JoinInfo };

/**
 * The provider's code is loaded only when a lesson is joined (Daily's SDK is not small). Meet has no call on
 * our pages: they open its link in a new tab instead (a plain link, so the browser never blocks the tab).
 */
export async function createCall(info: JoinInfo, options: CallOptions): Promise<Call> {
  if (info.provider === "meet") throw new Error("Google Meet lessons have no call on the site");
  if (info.provider === "daily") {
    const { DailyCallConnection } = await import("./daily");
    return new DailyCallConnection(info, options);
  }
  const { LocalCall } = await import("./local");
  return new LocalCall(info, options);
}
