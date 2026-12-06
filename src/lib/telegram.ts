import { createHash } from "node:crypto";
import { SITE_URL } from "./site";

// Telegram Bot API: the bot that hands out the gifts from the videos and leads people to the free lessons.
// Env: TELEGRAM_BOT_TOKEN (from @BotFather) is all that is required. Optional: TELEGRAM_WEBHOOK_SECRET
// (otherwise derived from the token) and TELEGRAM_CHANNEL (default "@codovvv"). The bot works only for
// subscribers of that channel; to see its members the bot must be an administrator of the channel.

export function telegramConfigured() {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN);
}

/** The secret Telegram sends with every update, so nobody else can post to the webhook. */
export function webhookSecret() {
  const explicit = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (explicit) return explicit;
  return createHash("sha256").update(`codov-webhook:${process.env.TELEGRAM_BOT_TOKEN ?? ""}`).digest("hex").slice(0, 48);
}

export const WEBHOOK_URL = `${SITE_URL}/api/telegram/webhook`;

export async function tg<T = unknown>(method: string, body: Record<string, unknown> = {}): Promise<T | null> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return null;
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  }).catch(() => null);
  const data = (await res?.json().catch(() => null)) as { ok: boolean; result?: T; description?: string } | null;
  if (!data?.ok) {
    console.error("[telegram]", method, data?.description ?? res?.status ?? "network error");
    return null;
  }
  return data.result ?? null;
}

export type InlineButton = { text: string; url: string } | { text: string; callback_data: string };
export const keyboard = (rows: InlineButton[][]) => ({ inline_keyboard: rows });

export const BOT_USERNAME = process.env.TELEGRAM_BOT_USERNAME || "Codov_uz_bot";
export const BOT_LINK = `https://t.me/${BOT_USERNAME}`;

/**
 * One HTML message to one chat. "blocked": the person stopped the bot or deleted the chat, so the
 * caller can forget that chat instead of trying it again every time.
 */
export async function sendToChat(chatId: string, html: string, buttons?: InlineButton[][]) {
  return toChat("sendMessage", {
    chat_id: chatId,
    text: html,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    ...(buttons ? { reply_markup: keyboard(buttons) } : {}),
  });
}

/** A message already in Telegram (a recording in the channel) copied to a person, with a caption of its own. */
export async function copyToChat(chatId: string, fromChatId: string, messageId: number, html: string) {
  return toChat("copyMessage", { chat_id: chatId, from_chat_id: fromChatId, message_id: messageId, caption: html, parse_mode: "HTML" });
}

async function toChat(method: string, body: Record<string, unknown>, retry = true): Promise<"ok" | "blocked" | "failed"> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return "failed";
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  }).catch(() => null);
  if (res?.ok) return "ok";
  const data = (await res?.json().catch(() => null)) as {
    error_code?: number;
    description?: string;
    parameters?: { retry_after?: number };
  } | null;
  // Too many messages to one chat at once (several recording parts): wait as Telegram asks, once
  if (data?.error_code === 429 && retry) {
    await new Promise((resolve) => setTimeout(resolve, Math.min(data.parameters?.retry_after ?? 1, 10) * 1000));
    return toChat(method, body, false);
  }
  console.error("[telegram]", method, data?.description ?? res?.status ?? "network error");
  // 403: blocked by the user or the account is gone; 400 "chat not found": the chat is gone
  if (data?.error_code === 403 || /chat not found/i.test(data?.description ?? "")) return "blocked";
  return "failed";
}

export const CHANNEL = process.env.TELEGRAM_CHANNEL || "@codovvv";

/** Is the user subscribed to the channel? True when the check is impossible (the bot is not a channel admin). */
export async function isSubscribed(userId: number) {
  const channel = CHANNEL;
  const member = await tg<{ status: string }>("getChatMember", { chat_id: channel, user_id: userId });
  // the bot is not an admin of the channel (or Telegram is down): never lock the gift away
  if (!member) return true;
  return ["creator", "administrator", "member", "restricted"].includes(member.status);
}

/** The bot as Telegram sees it, and whether its webhook points at this site. */
export async function botStatus() {
  if (!telegramConfigured()) return null;
  const [me, hook] = await Promise.all([
    tg<{ id: number; username: string; first_name: string }>("getMe"),
    tg<{ url: string; pending_update_count: number; last_error_message?: string }>("getWebhookInfo"),
  ]);
  if (!me) return { ok: false as const };
  // the subscription check only works when the bot is an administrator of the channel
  const self = await tg<{ status: string }>("getChatMember", { chat_id: CHANNEL, user_id: me.id });
  return {
    ok: true as const,
    username: me.username,
    connected: hook?.url === WEBHOOK_URL,
    lastError: hook?.last_error_message,
    channel: CHANNEL,
    channelAdmin: self?.status === "administrator" || self?.status === "creator",
  };
}

/** One-click setup: webhook, command menu and the texts people see before pressing Start. */
export async function connectBot() {
  const hook = await tg<boolean>("setWebhook", {
    url: WEBHOOK_URL,
    secret_token: webhookSecret(),
    allowed_updates: ["message", "callback_query"],
    drop_pending_updates: true,
  });
  if (!hook) return false;
  await tg("setMyCommands", {
    commands: [
      { command: "start", description: "Bosh menyu va tilni tanlash" },
      { command: "materiallar", description: "Bepul materiallar (PDF)" },
      { command: "darslar", description: "Bepul sinov darsi" },
      { command: "kurslar", description: "Kurslarimiz haqida" },
      { command: "video", description: "Video darslar" },
      { command: "guruh", description: "Ustoz bilan onlayn guruh" },
      { command: "savol", description: "Ustozga savol" },
    ],
  });
  // People whose Telegram is in Russian see these (the bot itself asks for the language after Start)
  await tg("setMyCommands", {
    language_code: "ru",
    commands: [
      { command: "start", description: "Главное меню и выбор языка" },
      { command: "materiallar", description: "Бесплатные материалы (PDF)" },
      { command: "darslar", description: "Бесплатный пробный урок" },
      { command: "kurslar", description: "О курсах" },
      { command: "video", description: "Видеоуроки" },
      { command: "guruh", description: "Онлайн-группа с преподавателем" },
      { command: "savol", description: "Вопрос преподавателю" },
    ],
  });
  await tg("setMyDescription", {
    description:
      "codov — veb-dasturlashni noldan o‘rganish, o‘zbek va rus tilida.\n\n" +
      "Start ni bosing va bepul oling:\n• JavaScript shpargalka (PDF)\n• Dasturlashni noldan: 30 kunlik reja (PDF)\n• Bepul sinov darsi — o‘qituvchi bilan yakkama-yakka, 60 daqiqa",
  });
  await tg("setMyShortDescription", { short_description: "Dasturlash va sun’iy intellekt: bepul materiallar va bepul sinov darsi. codov.uz" });
  return true;
}
