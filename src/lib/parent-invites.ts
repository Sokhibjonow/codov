import { publish } from "./chat/bus";
import { prisma } from "./db";
import { escapeTelegramHtml as esc } from "./leads";
import { generatePassword, hashPassword } from "./password";
import { SITE_URL } from "./site";
import { keyboard, sendToChat, tg, type InlineButton } from "./telegram";
import { loginLinkFor, parentInviteFor } from "./telegram-link";
import { loginBase, pickUniqueLogin } from "./users";

// The teacher's invitation for a parent, in three steps:
//   1. the teacher makes a link on the student's card (48 hours; a new one closes the older one of that child);
//   2. the parent presses Start in the bot: only who pressed is written down, and the teacher gets a request with
//      «Подтвердить» / «Отклонить» buttons (admin Telegram chat) — also shown on the student's card;
//   3. the teacher confirms: the parent account is made (or the child added to the chat's parent account) and the
//      parent gets a one-time sign-in button. Until then a student with a second Telegram gets nothing.

export const PARENT_INVITE_HOURS = 48;
const HOUR = 60 * 60 * 1000;
/** Callback data of the buttons in the admin chat */
export const INVITE_CONFIRM = "pinv:ok:";
export const INVITE_REJECT = "pinv:no:";

const LOGIN_NOTE = {
  uz: "Tugma 15 daqiqa va bir marta ishlaydi; keyin yangisi — /kirish.",
  ru: "Кнопка работает 15 минут и один раз; потом новая — /kirish.",
};
export const loginButton = (userId: string) => keyboard([[{ text: "🔑 Kabinetga kirish", url: loginLinkFor(userId) }]]);

const tgName = (i: { tgFirstName: string; tgLastName: string; tgUsername: string }) =>
  [`${i.tgFirstName} ${i.tgLastName}`.trim() || "—", i.tgUsername ? `@${i.tgUsername}` : ""].filter(Boolean).join(" ");

/** A new invitation link for this child; every older one that wasn't confirmed stops working. */
export async function createParentInvite(childId: string, now = new Date()) {
  await prisma.parentInvite.updateMany({
    where: { childId, confirmedAt: null, rejectedAt: null, expiresAt: { gt: now } },
    data: { expiresAt: now },
  });
  const invite = await prisma.parentInvite.create({
    data: { childId, expiresAt: new Date(now.getTime() + PARENT_INVITE_HOURS * HOUR) },
    select: { id: true, expiresAt: true },
  });
  return { url: parentInviteFor(invite.id, invite.expiresAt), expiresAt: invite.expiresAt };
}

export type InviteRequestResult = "requested" | "expired" | "own" | "already";

/**
 * Start with an invitation (the link's signature is checked by the caller): writes down who pressed it, once,
 * and asks the teacher. Nothing is made yet.
 */
export async function requestParentInvite(inviteId: string, chat: string, from: { first_name?: string; last_name?: string; username?: string }, now = new Date()): Promise<InviteRequestResult> {
  const invite = await prisma.parentInvite.findUnique({
    where: { id: inviteId },
    select: { id: true, expiresAt: true, requestedAt: true, child: { select: { id: true, role: true, isActive: true, telegramChatId: true, firstName: true, lastName: true } } },
  });
  if (!invite || invite.requestedAt || invite.expiresAt <= now || invite.child.role !== "STUDENT" || !invite.child.isActive) return "expired";
  if (invite.child.telegramChatId === chat) return "own";
  const linked = await prisma.parentChild.count({ where: { childId: invite.child.id, parent: { role: "PARENT", isActive: true, telegramChatId: chat } } });
  if (linked) return "already";

  const names = {
    tgFirstName: (from.first_name ?? "").trim().slice(0, 60),
    tgLastName: (from.last_name ?? "").trim().slice(0, 60),
    tgUsername: (from.username ?? "").trim().slice(0, 40),
  };
  // Once: a forwarded or repeated Start can't replace who asked first
  const claimed = await prisma.parentInvite.updateMany({
    where: { id: invite.id, requestedAt: null, expiresAt: { gt: now } },
    data: { chatId: chat, requestedAt: now, ...names },
  });
  if (claimed.count === 0) return "expired";

  const childName = esc(`${invite.child.firstName} ${invite.child.lastName}`.trim());
  const buttons: InlineButton[][] = [
    [
      { text: "✅ Подтвердить", callback_data: `${INVITE_CONFIRM}${invite.id}` },
      { text: "✖️ Отклонить", callback_data: `${INVITE_REJECT}${invite.id}` },
    ],
    [{ text: "Карточка ученика", url: `${SITE_URL}/admin/students/${invite.child.id}` }],
  ];
  const adminChat = process.env.TELEGRAM_ADMIN_CHAT_ID;
  if (adminChat) {
    await tg("sendMessage", {
      chat_id: adminChat,
      text:
        `👪 <b>Запрос родителя</b>: ${childName}\n` +
        `Telegram: ${esc(tgName(names))} (id <code>${esc(chat)}</code>)\n\n` +
        `Подтвердите, только если это действительно мама или папа (например, сверив с ними имя в Telegram).`,
      parse_mode: "HTML",
      disable_web_page_preview: true,
      reply_markup: keyboard(buttons),
    }).catch(() => null);
  }
  const admins = await prisma.user.findMany({ where: { role: "ADMIN", isActive: true }, select: { id: true } });
  publish(admins.map((a) => a.id), { type: "notification" });
  return "requested";
}

export type InviteDecision = { ok: true; text: string } | { ok: false; text: string };

/** The teacher confirms a request: makes the parent account (or adds the child) and sends the sign-in button. */
export async function confirmParentInvite(inviteId: string, now = new Date()): Promise<InviteDecision> {
  const taken = await prisma.parentInvite.updateMany({
    where: { id: inviteId, requestedAt: { not: null }, chatId: { not: null }, confirmedAt: null, rejectedAt: null },
    data: { confirmedAt: now },
  });
  if (taken.count === 0) return { ok: false, text: "Запрос уже обработан или не найден." };
  const invite = await prisma.parentInvite.findUniqueOrThrow({
    where: { id: inviteId },
    select: { chatId: true, tgFirstName: true, tgLastName: true, child: { select: { id: true, firstName: true, lastName: true, isActive: true } } },
  });
  const chat = invite.chatId!;
  const child = invite.child;
  const childName = esc(`${child.firstName} ${child.lastName}`.trim());
  if (!child.isActive) return { ok: false, text: "Ученик отключён." };

  const existing = await prisma.user.findFirst({
    where: { role: "PARENT", isActive: true, telegramChatId: chat },
    select: { id: true, firstName: true, lastName: true, children: { where: { childId: child.id }, select: { childId: true } } },
  });
  if (existing) {
    if (!existing.children.length) await prisma.parentChild.create({ data: { parentId: existing.id, childId: child.id } });
    await prisma.parentInvite.update({ where: { id: inviteId }, data: { parentId: existing.id } });
    publish([existing.id], { type: "notification" });
    await sendToChat(chat, `✅ <b>Farzand qo‘shildi</b>: ${childName}\n\n✅ <b>Ребёнок добавлен</b>: ${childName}`, [[{ text: "codov.uz", url: `${SITE_URL}/parent` }]]);
    return { ok: true, text: `Родитель ${esc(`${existing.firstName} ${existing.lastName}`.trim())} подключён: ${childName}` };
  }

  const firstName = invite.tgFirstName || "Ota-ona";
  const lastName = invite.tgLastName || child.lastName;
  const login = await pickUniqueLogin(loginBase(firstName, lastName));
  // No password leaves the server: the parent sets their own through the sign-in link
  const parent = await prisma.user.create({
    data: {
      role: "PARENT",
      login,
      firstName,
      lastName,
      passwordHash: await hashPassword(generatePassword(24)),
      mustChangePassword: true,
      telegramChatId: chat,
      telegramLinkedAt: now,
      children: { create: [{ childId: child.id }] },
    },
    select: { id: true },
  });
  await prisma.parentInvite.update({ where: { id: inviteId }, data: { parentId: parent.id } });
  await sendToChat(
    chat,
    `✅ <b>Ota-ona kabineti ochildi</b>: ${childName}\n` +
      `Bu yerga keladi: tekshirilgan ishlar, darsga kelmaslik, har yakshanba — haftalik hisobot.\n` +
      `Kabinetga kirib, parolni o‘zingiz o‘ylab toping. ${LOGIN_NOTE.uz}\n\n` +
      `✅ <b>Кабинет родителя создан</b>: ${childName}\n` +
      `Сюда будут приходить: проверенные работы, пропуски, каждое воскресенье — недельный отчёт.\n` +
      `Войдите в кабинет и придумайте пароль. ${LOGIN_NOTE.ru}`,
    loginButton(parent.id).inline_keyboard,
  );
  return { ok: true, text: `Кабинет родителя создан: ${esc(`${firstName} ${lastName}`)} (<code>${login}</code>) — ${childName}` };
}

/** The teacher turns a request down: nothing is made; the person who pressed Start is told. */
export async function rejectParentInvite(inviteId: string, now = new Date()): Promise<InviteDecision> {
  const taken = await prisma.parentInvite.updateMany({
    where: { id: inviteId, requestedAt: { not: null }, confirmedAt: null, rejectedAt: null },
    data: { rejectedAt: now },
  });
  if (taken.count === 0) return { ok: false, text: "Запрос уже обработан или не найден." };
  const invite = await prisma.parentInvite.findUniqueOrThrow({ where: { id: inviteId }, select: { chatId: true, child: { select: { firstName: true, lastName: true } } } });
  if (invite.chatId) {
    await sendToChat(
      invite.chatId,
      "O‘qituvchi so‘rovni tasdiqlamadi. Savollar bo‘lsa, o‘qituvchiga yozing.\n\nПреподаватель не подтвердил запрос. Если есть вопросы, напишите преподавателю.",
    );
  }
  return { ok: true, text: `Запрос отклонён: ${esc(`${invite.child.firstName} ${invite.child.lastName}`.trim())}` };
}

/** Requests of this child waiting for the teacher (shown on the student's card). */
export function pendingParentInvites(childId: string) {
  return prisma.parentInvite.findMany({
    where: { childId, requestedAt: { not: null }, confirmedAt: null, rejectedAt: null },
    orderBy: { requestedAt: "desc" },
    select: { id: true, requestedAt: true, tgFirstName: true, tgLastName: true, tgUsername: true, chatId: true },
  });
}

export { tgName as parentInviteTelegramName };
