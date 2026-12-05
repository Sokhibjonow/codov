import { prisma } from "../db";
import { closesAt, opensAt, type LessonTimes } from "./schedule";

// The server side of the call layer: makes a room for a lesson and says how each side joins it.
// The browser side (src/lib/online/call) gets this JoinInfo and never talks to the provider's API.
//
// Providers:
//   meet  — the default: the lesson happens in Google Meet, at the slot's one permanent link. No video on our
//           pages (no waiting room either: Meet has its own); the pages only open that link in a new tab.
//   daily — switched on with ONLINE_VIDEO=daily. Daily.co rooms (env DAILY_API_KEY). Private room, knocking on, at most 2 people: the teacher
//           joins with an owner token, the student without one and waits until the teacher lets them in.
//   local — with ONLINE_VIDEO=daily but no DAILY_API_KEY, on a developer's machine: two tabs of one browser
//           (no account, no network). Never in production.
// Another provider (P2P + TURN, LiveKit…) is one more branch here and one more file in src/lib/online/call.

export type JoinInfo =
  | { provider: "meet"; url: string | null }
  | { provider: "daily"; url: string; token?: string }
  | { provider: "local"; room: string };

export type ProviderName = JoinInfo["provider"];

/** How lessons run: in Google Meet (default) or with the video on the site itself (ONLINE_VIDEO=daily) */
export type VideoMode = "meet" | "daily";
export const videoMode = (): VideoMode => (process.env.ONLINE_VIDEO === "daily" ? "daily" : "meet");

export function callProvider(): ProviderName | null {
  if (videoMode() === "meet") return "meet";
  if (process.env.DAILY_API_KEY) return "daily";
  if (process.env.NODE_ENV !== "production") return "local";
  return null;
}

type RoomLesson = LessonTimes & { id: string; providerRoom: string | null; meetUrl: string | null };

const DAILY_API = "https://api.daily.co/v1";

async function daily<T>(path: string, init: { method: string; body?: unknown }): Promise<T> {
  const res = await fetch(`${DAILY_API}${path}`, {
    method: init.method,
    headers: { authorization: `Bearer ${process.env.DAILY_API_KEY}`, "content-type": "application/json" },
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  const data = (await res.json().catch(() => null)) as (T & { error?: string; info?: string }) | null;
  if (!res.ok || !data) throw new Error(`daily ${init.method} ${path}: ${res.status} ${data?.error ?? ""} ${data?.info ?? ""}`);
  return data;
}

const unix = (date: Date) => Math.floor(date.getTime() / 1000);

/** Daily room names: letters, digits, "-" and "_" */
const roomName = (lessonId: string) => `codov-${lessonId}`;

async function dailyRoom(lesson: RoomLesson) {
  if (lesson.providerRoom) return lesson.providerRoom;
  const name = roomName(lesson.id);
  const properties = {
    // A minute of slack for clocks that run a little late
    nbf: unix(opensAt(lesson, "teacher")) - 60,
    exp: unix(closesAt(lesson)) + 15 * 60,
    eject_at_room_exp: true,
    max_participants: 2,
    enable_knocking: true,
    enable_prejoin_ui: false,
    enable_chat: false,
    enable_screenshare: true,
    // No cloud recording on Daily's side (not enabled): the teacher's browser records
  };
  let url: string;
  try {
    ({ url } = await daily<{ url: string }>("/rooms", { method: "POST", body: { name, privacy: "private", properties } }));
  } catch (error) {
    // Made a moment ago by the other side's request
    ({ url } = await daily<{ url: string }>(`/rooms/${name}`, { method: "GET" }).catch(() => {
      throw error;
    }));
  }
  await prisma.onlineLesson.updateMany({ where: { id: lesson.id, providerRoom: null }, data: { providerRoom: url } });
  return url;
}

export async function joinInfo(lesson: RoomLesson, who: "teacher" | "student", userName: string): Promise<JoinInfo> {
  const provider = callProvider();
  if (provider === "meet") return { provider, url: lesson.meetUrl };
  if (provider === "local") return { provider, room: lesson.id };
  if (provider !== "daily") throw new Error("no call provider configured");

  const url = await dailyRoom(lesson);
  if (who === "student") return { provider, url };
  const { token } = await daily<{ token: string }>("/meeting-tokens", {
    method: "POST",
    body: {
      properties: {
        room_name: roomName(lesson.id),
        is_owner: true,
        user_name: userName,
        exp: unix(closesAt(lesson)) + 15 * 60,
      },
    },
  });
  return { provider, url, token };
}

/** The lesson is over: its room goes away (Daily would also close it at `exp`). */
export async function closeRoom(lesson: { id: string; providerRoom: string | null }) {
  if (!lesson.providerRoom || callProvider() !== "daily") return;
  await daily(`/rooms/${roomName(lesson.id)}`, { method: "DELETE" }).catch((error) => console.error("[online]", error));
}
