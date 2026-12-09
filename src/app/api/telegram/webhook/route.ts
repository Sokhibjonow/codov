import { publish } from "@/lib/chat/bus";
import { prisma } from "@/lib/db";
import { CHEATSHEETS, cheatsheetPath, isCheatsheetSlug } from "@/lib/cheatsheets";
import { GIFTS, giftForSource, giftHref } from "@/lib/gifts";
import { BOT_TEXTS, chooseLanguage, LANGUAGE_BUTTON, LANGUAGE_CHOICE } from "@/lib/gift-bot-texts";
import { directionPath, type DirectionSlug } from "@/lib/landing/directions";
import type { Locale } from "@/i18n/config";
import { CONTACTS, SITE_URL } from "@/lib/site";
import { BOT_LINK, CHANNEL, isSubscribed, keyboard, telegramConfigured, tg, webhookSecret } from "@/lib/telegram";
import { claimJob } from "@/lib/jobs";
import { sendAdminTelegram } from "@/lib/leads";
import { confirmParentInvite, INVITE_CONFIRM, INVITE_REJECT, loginButton, rejectParentInvite, requestParentInvite } from "@/lib/parent-invites";
import { isLinkPayload, isParentInvitePayload, linkFromPayload, linkJob, parentInviteFromPayload } from "@/lib/telegram-link";

// The gift bot — the first stop after a video. Start asks for the language (two buttons under the greeting:
// Uzbek or Russian, kept in BotUser.locale); after that the bot speaks it and the menu under the input field is in
// it. It works only for subscribers of the Telegram channel (checked with Telegram on every action). After the
// check it shows a menu of sections; the person picks what they want: the materials (PDFs, the one promised in
// their video first), the free lessons on the site, videos, the online group, the courses, our pages, an invite
// link for friends and questions. Every Start is kept as a BotUser with the video (or friend: "ref-<id>") that
// brought them.

type TgUser = { id: number; first_name?: string; last_name?: string; username?: string };
type Update = {
  message?: { chat: { id: number; type: string }; from?: TgUser; text?: string };
  callback_query?: { id: string; from: TgUser; data?: string; message?: { chat: { id: number }; message_id: number } };
};

const YOUTUBE = "https://www.youtube.com/@codovv";
const channelUrl = `https://t.me/${CHANNEL.replace(/^@/, "")}`;
const adminUrl = `https://t.me/${CONTACTS.telegram}`;

// ── the menu under the input field: label (either language) → section ──
// commands and the labels of the first version of the menu still work
const ALIASES: Record<string, string> = {
  "/materiallar": "materials", "/sovgalar": "materials", "Sovg‘alar": "materials",
  "/darslar": "lessons", "Bepul darslar": "lessons", "🎓 Bepul darslar": "lessons",
  "/guruh": "group", "Onlayn guruh": "group",
  "/kurslar": "courses", "/video": "videos", "/savol": "ask", "Savol berish": "ask",
  [LANGUAGE_BUTTON]: "language",
};
const sectionOf = (text: string) =>
  BOT_TEXTS.uz.menu.find(([label]) => label === text)?.[1] ?? BOT_TEXTS.ru.menu.find(([label]) => label === text)?.[1] ?? ALIASES[text] ?? null;
const menuKeyboard = (locale: Locale) => {
  const menu = BOT_TEXTS[locale].menu;
  return {
    keyboard: [...[0, 2, 4, 6].map((i) => [{ text: menu[i][0] }, { text: menu[i + 1][0] }]), [{ text: LANGUAGE_BUTTON }]],
    resize_keyboard: true,
    is_persistent: true,
  };
};

// messages are HTML: names typed by people must not break the markup
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const hi = (user: TgUser) => (user.first_name ? `, ${esc(user.first_name)}` : "");

const send = (chatId: number, text: string, reply_markup?: unknown) =>
  tg("sendMessage", { chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true, ...(reply_markup ? { reply_markup } : {}) });

/** The language this person picked (Uzbek until they pick one). */
async function localeOf(userId: number): Promise<Locale> {
  const row = await prisma.botUser.findUnique({ where: { telegramId: String(userId) }, select: { locale: true } });
  return row?.locale === "ru" ? "ru" : "uz";
}

// One free trial lesson with the teacher (60 min, online): every button leads to the request form of a direction page
// in the person's language. utm tags show in the admin's request list which bot button brought the request.
const COURSE_PAGE: Record<string, DirectionSlug> = { js: "code", start: "code", ai: "ai" };
const pagePath = (slug: DirectionSlug | null, locale: Locale) => (slug ? directionPath(slug, locale) : locale === "ru" ? "/ru" : "/");
const trialUrl = (slug: DirectionSlug | null, locale: Locale, button: string) =>
  `${SITE_URL}${pagePath(slug, locale)}?utm_source=telegram&utm_medium=bot&utm_content=${button}#yozilish`;
const trialButton = (slug: DirectionSlug | null, locale: Locale, button: string) => [{ text: BOT_TEXTS[locale].trialButton, url: trialUrl(slug, locale, button) }];

// ── the language: two buttons under the greeting, not a command ──
/** `then`: what to do once the language is picked — "s:<video>" after Start, "" from the menu button. */
async function askLanguage(chatId: number, user: TgUser, then: string) {
  await send(
    chatId,
    chooseLanguage(hi(user)),
    keyboard([LANGUAGE_CHOICE.map((l) => ({ text: l.text, callback_data: `lang:${l.locale}:${then}`.slice(0, 64) }))]),
  );
}

// ── the gate: nothing works without a subscription to the channel ──
/** "Subscribe first": the channel button and a check that remembers what the person came for. */
async function askToFollow(chatId: number, locale: Locale, then: string) {
  const t = BOT_TEXTS[locale];
  await send(
    chatId,
    t.follow(CHANNEL),
    keyboard([[{ text: t.followButton, url: channelUrl }], [{ text: t.checkButton, callback_data: `check:${then}`.slice(0, 64) }]]),
  );
}

// ── sections ──
/** The materials: one button per PDF; the one promised in the person's video goes first. */
async function sendMaterials(chatId: number, locale: Locale, source = "") {
  const t = BOT_TEXTS[locale];
  const promised = source ? giftForSource(source) : null;
  const list = promised ? [promised, ...GIFTS.filter((g) => g !== promised)] : GIFTS;
  const sheet = (c: (typeof CHEATSHEETS)[number]) => ({ text: `${c.emoji} ${c.name}`, callback_data: `do:sheet-${c.slug}` });
  await send(
    chatId,
    t.materials(Boolean(promised)),
    keyboard([
      // The four direction cheat sheets first, in the person's language
      [sheet(CHEATSHEETS[0]), sheet(CHEATSHEETS[1])],
      [sheet(CHEATSHEETS[2]), sheet(CHEATSHEETS[3])],
      ...list.map((g) => [{ text: `${g === promised ? "⭐ " : "📄 "}${t.giftTitle(g)}`, callback_data: `do:gift-${g.key}` }]),
    ]),
  );
}

/** The cheat sheet of one direction (scripts/cheatsheets), in the person's language, then the trial lesson of it. */
async function sendSheet(chatId: number, userId: number, locale: Locale, slug: string) {
  if (!isCheatsheetSlug(slug)) return;
  const sheet = CHEATSHEETS.find((c) => c.slug === slug)!;
  const t = BOT_TEXTS[locale];
  await tg("sendDocument", { chat_id: chatId, document: `${SITE_URL}${cheatsheetPath(slug, locale)}`, caption: t.sheetCaption(sheet.name) });
  await send(chatId, t.afterFile, keyboard([trialButton(slug, locale, `sheet-${slug}`)]));
  await prisma.botUser.updateMany({ where: { telegramId: String(userId) }, data: { giftSent: true, lastSeenAt: new Date() } });
}

async function sendGift(chatId: number, userId: number, locale: Locale, key: string) {
  const gift = GIFTS.find((g) => g.key === key) ?? GIFTS[0];
  const t = BOT_TEXTS[locale];
  await tg("sendDocument", { chat_id: chatId, document: `${SITE_URL}${giftHref(gift, locale)}`, caption: `${t.giftTitle(gift)} — codov` });
  await send(chatId, t.afterFile, keyboard([trialButton(COURSE_PAGE[gift.kurs] ?? null, locale, `gift-${gift.kurs}`)]));
  await prisma.botUser.updateMany({ where: { telegramId: String(userId) }, data: { giftSent: true, lastSeenAt: new Date() } });
}

const SECTIONS: Record<string, (chatId: number, user: TgUser, locale: Locale) => Promise<unknown>> = {
  materials: (chat, _user, locale) => sendMaterials(chat, locale),
  lessons: (chat, _user, locale) => {
    const s = BOT_TEXTS[locale].sections;
    return send(
      chat,
      s.lessons,
      keyboard([
        [{ text: s.lessonsButtons.kids, url: trialUrl("kids", locale, "lessons-kids") }],
        [{ text: s.lessonsButtons.code, url: trialUrl("code", locale, "lessons-code") }],
        [{ text: s.lessonsButtons.ai, url: trialUrl("ai", locale, "lessons-ai") }],
        [{ text: s.lessonsButtons.office, url: trialUrl("office", locale, "lessons-office") }],
        [{ text: s.lessonsButtons.login, url: `${SITE_URL}/login` }],
      ]),
    );
  },
  videos: (chat, _user, locale) => {
    const s = BOT_TEXTS[locale].sections;
    return send(chat, s.videos, keyboard([[{ text: s.youtube, url: YOUTUBE }], [{ text: s.firstLesson, url: "https://youtu.be/CEs0oWPfU_E" }]]));
  },
  group: (chat, _user, locale) => {
    const s = BOT_TEXTS[locale].sections;
    return send(chat, s.group, keyboard([trialButton(null, locale, "group"), [{ text: s.writeTeacher, url: adminUrl }]]));
  },
  courses: (chat, _user, locale) => {
    const s = BOT_TEXTS[locale].sections;
    return send(chat, s.courses, keyboard([trialButton(null, locale, "courses"), [{ text: s.site, url: `${SITE_URL}${pagePath(null, locale)}` }]]));
  },
  social: (chat, _user, locale) => {
    const s = BOT_TEXTS[locale].sections;
    return send(
      chat,
      s.social,
      keyboard([
        [{ text: s.channel, url: channelUrl }, { text: "📸 Instagram", url: CONTACTS.instagram }],
        [{ text: "▶️ YouTube", url: YOUTUBE }, { text: "🌐 codov.uz", url: `${SITE_URL}${pagePath(null, locale)}` }],
      ]),
    );
  },
  share: (chat, user, locale) => {
    const s = BOT_TEXTS[locale].sections;
    const link = `${BOT_LINK}?start=ref-${user.id}`;
    return send(
      chat,
      `${s.share}${link}`,
      keyboard([[{ text: s.shareButton, url: `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(s.shareText)}` }]]),
    );
  },
  ask: (chat, _user, locale) => {
    const s = BOT_TEXTS[locale].sections;
    return send(chat, s.ask, keyboard([[{ text: s.writeTeacher, url: adminUrl }]]));
  },
};

/** What the person asked for, once they are subscribed. `what`: "start:<video>", "gift-<key>", "sheet-<direction>" or a section. */
async function deliver(chatId: number, user: TgUser, locale: Locale, what: string) {
  if (what.startsWith("start:")) {
    await send(chatId, BOT_TEXTS[locale].menuHint(hi(user)), menuKeyboard(locale));
    return sendMaterials(chatId, locale, what.slice(6));
  }
  if (what.startsWith("gift-")) return sendGift(chatId, user.id, locale, what.slice(5));
  if (what.startsWith("sheet-")) return sendSheet(chatId, user.id, locale, what.slice(6));
  return SECTIONS[what]?.(chatId, user, locale);
}

/** Through the channel check: delivers, or asks to subscribe first. */
async function gate(chatId: number, user: TgUser, locale: Locale, what: string) {
  if (await isSubscribed(user.id)) await deliver(chatId, user, locale, what);
  else await askToFollow(chatId, locale, what);
}

/** A language button: kept for this person; after Start the bot goes on to the channel check and the materials. */
async function pickLanguage(cb: NonNullable<Update["callback_query"]>) {
  const [, picked, ...rest] = cb.data!.split(":");
  const locale: Locale = picked === "ru" ? "ru" : "uz";
  const then = rest.join(":");
  const chat = cb.message!.chat.id;
  await prisma.botUser.upsert({
    where: { telegramId: String(cb.from.id) },
    create: { telegramId: String(cb.from.id), firstName: (cb.from.first_name ?? "").slice(0, 100), username: cb.from.username ?? null, locale },
    update: { locale, lastSeenAt: new Date() },
  });
  await tg("answerCallbackQuery", { callback_query_id: cb.id });
  // The buttons go away: the choice is made
  await tg("editMessageReplyMarkup", { chat_id: chat, message_id: cb.message!.message_id, reply_markup: { inline_keyboard: [] } });
  const t = BOT_TEXTS[locale];
  if (then.startsWith("s:")) {
    await send(chat, t.intro);
    await gate(chat, cb.from, locale, `start:${then.slice(2)}`);
  } else {
    await send(chat, t.languageSaved, menuKeyboard(locale));
  }
}

async function remember(user: TgUser, source: string) {
  const data = { username: user.username ?? null, firstName: (user.first_name ?? "").slice(0, 100), lastSeenAt: new Date() };
  await prisma.botUser.upsert({
    where: { telegramId: String(user.id) },
    create: { telegramId: String(user.id), source: source.slice(0, 64), ...data },
    update: { ...data, startCount: { increment: 1 } },
  });
}

const LINKED = {
  uz: (name: string) =>
    `✅ <b>Telegram ulandi</b>: ${name}\n\nEndi shu yerga keladi:\n• o‘qituvchi ishni tekshirganda\n• yangi topshiriq va muddat yaqinlashganda\n• darsga kelinmaganda\n• har yakshanba — haftalik hisobot\n\nO‘chirish: platformada «Telegram» kartasidagi «Uzish» tugmasi.`,
  ru: (name: string) =>
    `✅ <b>Telegram подключён</b>: ${name}\n\nТеперь сюда будут приходить:\n• проверка работ учителем\n• новые задания и близкий дедлайн\n• пропуски уроков\n• каждое воскресенье — недельный отчёт\n\nОтключить: кнопка «Отключить» в карточке «Telegram» на платформе.`,
};
const LINK_EXPIRED =
  "Havola eskirgan yoki allaqachon ishlatilgan. Platformada «Telegram'ni ulash» tugmasini qayta bosing.\n\n" +
  "Ссылка устарела или уже использована. Нажмите «Подключить Telegram» на платформе ещё раз.";
/** To the chat that pressed a link of an account already tied to another chat: nothing changes. */
const ALREADY_LINKED = {
  uz: "Bu akkaunt boshqa Telegram'ga ulangan. Shu Telegram'ni ulash uchun avval platformada «Telegram» kartasidagi «Uzish» tugmasini bosing, so‘ng yangi havolani oling.",
  ru: "Этот аккаунт уже подключён к другому Telegram. Чтобы подключить этот, сначала нажмите «Отключить» в карточке «Telegram» на платформе, затем возьмите новую ссылку.",
};
/** To the chat the account is tied to, when someone else tried its link. */
const LINK_ATTEMPT = {
  uz: "⚠️ Kimdir codov akkauntingizni boshqa Telegram'ga ulamoqchi bo‘ldi. Ulanish rad etildi, hammasi avvalgidek. Agar bu siz bo‘lmasangiz, o‘qituvchiga yozing.",
  ru: "⚠️ Кто-то пытался подключить ваш аккаунт codov к другому Telegram. Подключение отклонено, всё осталось как было. Если это были не вы, напишите учителю.",
};

/**
 * Start with a link from the platform's Telegram card. Each link works once (and for an hour), and it never
 * moves an account that is already tied to another chat: that takes «Отключить» in the cabinet first, and the
 * tied chat is told about the attempt. Otherwise a link seen on someone's screen would hand over their
 * notifications and, for a parent, /kirish and with it the account.
 */
async function linkAccount(chat: number, payload: string) {
  const link = linkFromPayload(payload);
  const account = link
    ? await prisma.user.findFirst({
        where: { id: link.userId, isActive: true },
        select: { id: true, firstName: true, lastName: true, role: true, locale: true, telegramChatId: true },
      })
    : null;
  if (!link || !account) {
    await send(chat, LINK_EXPIRED);
    return;
  }
  const locale = account.locale === "ru" ? "ru" : "uz";
  const here = String(chat);
  if (account.telegramChatId !== here) {
    if (!(await claimJob(linkJob(link.signature), new Date(0)))) {
      await send(chat, LINK_EXPIRED);
      return;
    }
    if (account.telegramChatId) {
      await send(chat, ALREADY_LINKED[locale]);
      await send(Number(account.telegramChatId), LINK_ATTEMPT[locale]);
      return;
    }
    // Only while the account is still free: two links pressed at the same time from two chats, one wins
    const { count } = await prisma.user.updateMany({
      where: { id: account.id, telegramChatId: null },
      data: { telegramChatId: here, telegramLinkedAt: new Date() },
    });
    if (count === 0) {
      await send(chat, ALREADY_LINKED[locale]);
      return;
    }
    // The open page notices the link and shows the card as connected
    publish([account.id], { type: "notification" });
  }
  const home = account.role === "PARENT" ? "/parent" : account.role === "ADMIN" ? "/admin" : "/student";
  await send(chat, LINKED[locale](esc(`${account.firstName} ${account.lastName}`.trim())), keyboard([[{ text: "codov.uz", url: `${SITE_URL}${home}` }]]));
}

const INVITE_EXPIRED =
  "Havola eskirgan yoki allaqachon ishlatilgan. O‘qituvchidan yangisini so‘rang.\n\nСсылка устарела или уже использована. Попросите у учителя новую.";
const INVITE_OWN =
  "Bu havola ota-ona uchun. Uni ota-onangizga yuboring 🙂\n\nЭта ссылка для родителя. Перешлите её маме или папе 🙂";

const LOGIN_NOTE = {
  uz: "Tugma 15 daqiqa va bir marta ishlaydi; keyin yangisi — /kirish.",
  ru: "Кнопка работает 15 минут и один раз; потом новая — /kirish.",
};

/**
 * /kirish (or /login) from a chat linked to a parent account: a fresh sign-in link, where the parent sets a
 * password (also the way back in after forgetting it). Only for parent accounts.
 */
async function sendLoginLink(chat: number) {
  const parents = await prisma.user.findMany({
    where: { role: "PARENT", isActive: true, telegramChatId: String(chat) },
    select: { id: true, firstName: true, lastName: true, login: true },
  });
  if (parents.length === 0) {
    return send(
      chat,
      "Bu buyruq ota-ona kabineti ulangan Telegram uchun. O‘qituvchidan «ota-ona uchun havola»ni so‘rang.\n\n" +
        "Эта команда для Telegram, подключённого к кабинету родителя. Попросите у учителя «ссылку для родителя».",
    );
  }
  for (const p of parents) {
    await send(
      chat,
      `🔑 ${esc(`${p.firstName} ${p.lastName}`.trim())} (<code>${p.login}</code>)\n` +
        `Tugmani bosing va parolni o‘rnating. ${LOGIN_NOTE.uz}\n\n` +
        `Нажмите кнопку и задайте пароль. ${LOGIN_NOTE.ru}`,
      loginButton(p.id),
    );
  }
}

/**
 * The teacher's invitation from the student's card (parent-invites.ts): Start only asks the teacher, who confirms
 * with a button; then the parent account is made and the sign-in button comes here.
 */
async function acceptParentInvite(chat: number, user: TgUser, payload: string) {
  const invite = parentInviteFromPayload(payload);
  const result = invite ? await requestParentInvite(invite.inviteId, String(chat), user) : "expired";
  if (result === "expired") return send(chat, INVITE_EXPIRED);
  if (result === "own") return send(chat, INVITE_OWN);
  if (result === "already") {
    return send(chat, "✅ Siz allaqachon ulangansiz.\n\nВы уже подключены.", keyboard([[{ text: "codov.uz", url: `${SITE_URL}/parent` }]]));
  }
  return send(
    chat,
    "📨 So‘rov o‘qituvchiga yuborildi. O‘qituvchi tasdiqlagach, shu yerga ota-ona kabinetiga kirish tugmasi keladi.\n\n" +
      "📨 Запрос отправлен преподавателю. Когда он подтвердит, сюда придёт кнопка входа в кабинет родителя.",
  );
}

/** «Подтвердить» / «Отклонить» under a parent request, pressed in the admin's own chat only. */
async function decideParentInvite(cb: NonNullable<Update["callback_query"]>) {
  const adminChat = process.env.TELEGRAM_ADMIN_CHAT_ID;
  if (!cb.data || !cb.message || !adminChat || String(cb.message.chat.id) !== adminChat) {
    await tg("answerCallbackQuery", { callback_query_id: cb.id });
    return;
  }
  const confirm = cb.data.startsWith(INVITE_CONFIRM);
  const id = cb.data.slice((confirm ? INVITE_CONFIRM : INVITE_REJECT).length);
  const result = confirm ? await confirmParentInvite(id) : await rejectParentInvite(id);
  await tg("answerCallbackQuery", { callback_query_id: cb.id, text: result.ok ? (confirm ? "Подтверждено" : "Отклонено") : "Уже обработано" });
  // The buttons go away and the request shows what was decided
  await tg("editMessageReplyMarkup", { chat_id: cb.message.chat.id, message_id: cb.message.message_id, reply_markup: { inline_keyboard: [] } });
  await sendAdminTelegram(`${result.ok ? (confirm ? "✅" : "✖️") : "ℹ️"} ${result.text}`);
}

export async function POST(request: Request) {
  if (!telegramConfigured() || request.headers.get("x-telegram-bot-api-secret-token") !== webhookSecret()) {
    return new Response("forbidden", { status: 403 });
  }
  const update = (await request.json().catch(() => null)) as Update | null;
  if (!update) return new Response("ok");

  try {
    const msg = update.message;
    if (msg?.from && msg.chat.type === "private") {
      const chat = msg.chat.id, user = msg.from;
      const text = (msg.text ?? "").trim();
      const payload = text.startsWith("/start") ? text.slice(6).trim().replace(/[^\w-]/g, "") : "";
      if (isLinkPayload(payload)) {
        // A student or parent connecting their platform account: no channel check, no gift menu
        await linkAccount(chat, payload);
        return new Response("ok");
      }
      if (isParentInvitePayload(payload)) {
        await acceptParentInvite(chat, user, payload);
        return new Response("ok");
      }
      if (/^\/(kirish|login)(@\w+)?$/i.test(text)) {
        await sendLoginLink(chat);
        return new Response("ok");
      }
      if (text.startsWith("/start")) {
        // First the language: two buttons under the greeting; the rest follows the choice (pickLanguage)
        const source = text.slice(6).trim().replace(/[^\w-]/g, "");
        await remember(user, source);
        await askLanguage(chat, user, `s:${source}`);
        return new Response("ok");
      }
      const what = sectionOf(text);
      const locale = await localeOf(user.id);
      if (what === "language") {
        await askLanguage(chat, user, "");
      } else if (!what) {
        await send(chat, BOT_TEXTS[locale].pickSection, menuKeyboard(locale));
      } else {
        // nothing works without a subscription
        await gate(chat, user, locale, what);
      }
    }

    const cb = update.callback_query;
    if (cb?.data && (cb.data.startsWith(INVITE_CONFIRM) || cb.data.startsWith(INVITE_REJECT))) {
      await decideParentInvite(cb);
      return new Response("ok");
    }
    if (cb?.data && cb.message && cb.data.startsWith("lang:")) {
      await pickLanguage(cb);
      return new Response("ok");
    }
    if (cb?.data && cb.message && (cb.data.startsWith("check:") || cb.data.startsWith("do:"))) {
      const chat = cb.message.chat.id;
      const what = cb.data.replace(/^(check|do):/, "");
      const locale = await localeOf(cb.from.id);
      const t = BOT_TEXTS[locale];
      if (!(await isSubscribed(cb.from.id))) {
        await tg("answerCallbackQuery", { callback_query_id: cb.id, text: t.notSubscribed(CHANNEL), show_alert: true });
        if (cb.data.startsWith("do:")) await askToFollow(chat, locale, what);
      } else {
        await tg("answerCallbackQuery", { callback_query_id: cb.id, text: cb.data.startsWith("check:") ? t.subscribedOk : "" });
        await deliver(chat, cb.from, locale, what);
      }
    }
  } catch (error) {
    // Telegram retries failed updates: answer 200 anyway so one bad update can't jam the queue
    console.error("[telegram-webhook]", error);
  }
  return new Response("ok");
}
