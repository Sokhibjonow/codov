"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "./auth";
import { prisma } from "./db";

/** The person stops Telegram messages for their own account (other accounts on the same chat keep theirs). */
export async function unlinkTelegram() {
  const user = await getCurrentUser();
  if (!user) return;
  await prisma.user.update({ where: { id: user.id }, data: { telegramChatId: null, telegramLinkedAt: null } });
  revalidatePath("/", "layout");
}
