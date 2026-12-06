import { redirect } from "next/navigation";
import { cache } from "react";
import { prisma } from "./db";
import { getSession } from "./session";
import { homePathFor, type Role } from "./session-token";

/**
 * The signed-in user, also while they still have a temporary password from the trial lesson. Only for the
 * password-change page and requireUser; everything else uses getCurrentUser.
 */
export const getSessionUser = cache(async () => {
  const session = await getSession();
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      login: true,
      role: true,
      firstName: true,
      lastName: true,
      isActive: true,
      sessionVersion: true,
      mustChangePassword: true,
    },
  });

  if (!user || !user.isActive || user.role !== session.role || user.sessionVersion !== session.sv) return null;
  return user;
});

/**
 * The signed-in user who may use the platform: null with a temporary password not yet replaced, so chat, Codic,
 * uploads and every other route that asks here treat them as signed out until /login/password is done.
 */
export const getCurrentUser = cache(async () => {
  const user = await getSessionUser();
  return user && !user.mustChangePassword ? user : null;
});

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

export async function requireUser(role: Role) {
  const user = await getSessionUser();
  // The cookie may still be valid (e.g. account disabled, password reset) – clear it via the route handler
  if (!user) redirect("/logout");
  if (user.role !== role) redirect(homePathFor(user.role));
  // A temporary password from the trial lesson is replaced before anything else
  if (user.mustChangePassword) redirect("/login/password");
  return user;
}

/** A page for any role (e.g. the chat): signed out → /logout, temporary password → /login/password. */
export async function requireAnyUser() {
  const user = await getSessionUser();
  if (!user) redirect("/logout");
  if (user.mustChangePassword) redirect("/login/password");
  return user;
}
