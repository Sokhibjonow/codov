import { cookies, headers } from "next/headers";
import {
  isHttpsRequest,
  SESSION_COOKIE,
  sessionCookieOptions,
  SIGNED_IN_COOKIE,
  signedInCookieOptions,
  signSession,
  verifySession,
  type SessionPayload,
} from "./session-token";

export async function createSession(payload: SessionPayload) {
  const token = await signSession(payload);
  const secure = isHttpsRequest(await headers());
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, sessionCookieOptions(payload.remember, secure));
  jar.set(SIGNED_IN_COOKIE, "1", signedInCookieOptions(payload.remember, secure));
}

export async function deleteSession() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  jar.delete(SIGNED_IN_COOKIE);
}

export async function getSession() {
  return verifySession((await cookies()).get(SESSION_COOKIE)?.value);
}
