import { publish } from "@/lib/chat/bus";
import { prisma } from "@/lib/db";
import { GIFTS, giftForSource } from "@/lib/gifts";
import { CONTACTS, SITE_URL } from "@/lib/site";
import { BOT_LINK, CHANNEL, isSubscribed, keyboard, telegramConfigured, tg, webhookSecret } from "@/lib/telegram";
import { claimJob } from "@/lib/jobs";
import { sendAdminTelegram } from "@/lib/leads";
import { generatePassword, hashPassword } from "@/lib/password";
import { isLinkPayload, isParentInvitePayload, linkFromPayload, linkJob, loginLinkFor, parentInviteFromPayload } from "@/lib/telegram-link";
import { loginBase, pickUniqueLogin } from "@/lib/users";

// The gift bot — the first stop after a video. It works only for subscribers of the Telegram channel
// (checked with Telegram on every action). After the check it shows a menu of sections; the person picks
// what they want: the materials (PDFs, the one promised in their video first), the free lessons on the site,
// videos, the online group, the courses, our pages, an invite link for friends and questions.
// Every Start is kept as a BotUser with the video (or friend: "ref-<id>") that brought them.

type TgUser = { id: number; first_name?: string; last_name?: string; username?: string };
type Update = {
  message?: { chat: { id: number; type: string }; from?: TgUser; text?: string };
  callback_query?: { id: string; from: TgUser; data?: string; message?: { chat: { id: number } } };
};

const YOUTUBE = "https://www.youtube.com/@codovv";
const channelUrl = `https://t.me/${CHANNEL.replace(/^@/, "")}`;
const adminUrl = `https://t.me/${CONTACTS.telegram}`;

// ── the menu under the input field: label → section ──
const MENU: [label: string, section: string][] = [
  ["📚 Materiallar", "materials"],
  ["🎓 Bepul sinov darsi", "lessons"],
  ["▶️ Video darslar", "videos"],
  ["👨‍🏫 Onlayn guruh", "group"],
  ["📋 Kurslar haqida", "courses"],
  ["🌐 Ijtimoiy tarmoqlar", "social"],
  ["🎁 Do‘stga ulashish", "share"],
  ["❓ Savol berish", "ask"],
];
// commands and the labels of the first version of the menu still work
const ALIASES: Record<string, string> = {
  "/materiallar": "materials", "/sovgalar": "materials", "Sovg‘alar": "materials",
  "/darslar": "lessons", "Bepul darslar": "lessons", "🎓 Bepul darslar": "lessons",
  "/guruh": "group", "Onlayn guruh": "group",
  "/kurslar": "courses", "/video": "videos", "/savol": "ask", "Savol berish": "ask",
};
const sectionOf = (text: string) => MENU.find(([label]) => label === text)?.[1] ?? ALIASES[text] ?? null;
const menuKeyboard = {
  keyboard: [0, 2, 4, 6].map((i) => [{ text: MENU[i][0] }, { text: MENU[i + 1][0] }]),
  resize_keyboard: true,
  is_persistent: true,
};

// messages are HTML: names typed by people must not break the markup
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const hi = (user: TgUser) => (user.first_name ? `, ${esc(user.first_name)}` : "");

const send = (chatId: number, text: string, reply_markup?: unknown) =>
  tg("sendMessage", { chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true, ...(reply_markup ? { reply_markup } : {}) });
// One free trial lesson with the teacher (60 min, online): every button leads to the request form of a direction page.
// utm tags show in the admin's request list which bot button brought the request.
const COURSE_PAGE: Record<string, string> = { js: "/code", start: "/code", ai: "/ai" };
const trialUrl = (page: string, button: string) =>
  `${SITE_URL}${page}?utm_source=telegram&utm_medium=bot&utm_content=${button}#yozilish`;
const lessonsButton = (kurs = "") => [{ text: "🎓 Bepul sinov darsiga yozilish", url: trialUrl(COURSE_PAGE[kurs] ?? "/", `gift-${kurs || "any"}`) }];

// ── the gate: nothing works without a subscription to the channel ──
/** "Subscribe first": the channel button and a check that remembers what the person came for. */
async function askToFollow(chatId: number, then: string) {
  await send(
    chatId,
    `Botdan foydalanish uchun Telegram kanalimizga obuna bo‘ling: ${CHANNEL}\n\nObuna bo‘lgach, «Tekshirish» tugmasini bosing.`,
    keyboard([[{ text: "📢 Kanalga obuna bo‘lish", url: channelUrl }], [{ text: "✅ Tekshirish", callback_data: `check:${then}` }]]),
  );
}

// ── sections ──
/** The materials: one button per PDF; the one promised in the person's video goes first. */
async function sendMaterials(chatId: number, source = "") {
  const promised = source ? giftForSource(source) : null;
  const list = promised ? [promised, ...GIFTS.filter((g) => g !== promised)] : GIFTS;
  await send(
    chatId,
    `<b>📚 Bepul materiallar</b>\n\nKeraklisini tanlang — fayl darhol keladi:${promised ? "\n\n⭐ — videoda va’da qilingan sovg‘a" : ""}`,
    keyboard(list.map((g) => [{ text: `${g === promised ? "⭐ " : "📄 "}${g.titleUz}`, callback_data: `do:gift-${g.key}` }])),
  );
}

async function sendGift(chatId: number, userId: number, key: string) {
  const gift = GIFTS.find((g) => g.key === key) ?? GIFTS[0];
  await tg("sendDocument", { chat_id: chatId, document: `${SITE_URL}${gift.href}`, caption: `${gift.titleUz} — codov` });
  await send(
    chatId,
    "Endi amaliyot: <b>birinchi sinov darsi bepul</b> — o‘qituvchi bilan yakkama-yakka, onlayn, 60 daqiqa. Darsda birinchi ishingizni o‘zingiz bajarasiz.\n\nBoshqa materiallar — «📚 Materiallar» bo‘limida.",
    keyboard([lessonsButton(gift.kurs)]),
  );
  await prisma.botUser.updateMany({ where: { telegramId: String(userId) }, data: { giftSent: true, lastSeenAt: new Date() } });
}

const SECTIONS: Record<string, (chatId: number, user: TgUser) => Promise<unknown>> = {
  materials: (chat) => sendMaterials(chat),
  lessons: (chat) =>
    send(
      chat,
      "<b>🎓 Birinchi sinov darsi bepul</b> — to‘lovsiz va kartasiz.\n\nO‘qituvchi bilan yakkama-yakka onlayn dars, 60 daqiqa: birinchi ishingizni o‘zingiz bajarasiz (Kids — Scratch’da o‘yin, Code — veb-sahifa, AI — sun’iy intellektga so‘rov, Office — Excel jadvali), oxirida mos bosqich va formatni maslahat beramiz. Yo‘nalishni tanlang:",
      keyboard([
        [{ text: "🧩 Codov Kids — bolalar uchun", url: trialUrl("/kids", "lessons-kids") }],
        [{ text: "💻 Codov Code — dasturlash", url: trialUrl("/code", "lessons-code") }],
        [{ text: "🤖 Codov AI — sun’iy intellekt", url: trialUrl("/ai", "lessons-ai") }],
        [{ text: "📊 Codov Office — kompyuter savodxonligi", url: trialUrl("/office", "lessons-office") }],
        [{ text: "🔑 Akkauntim bor — kirish", url: `${SITE_URL}/login` }],
      ]),
    ),
  videos: (chat) =>
    send(
      chat,
      "<b>▶️ Video darslar</b>\n\nYouTube kanalimizda — o‘zbek tilida bepul darslar: tushuntirish, jonli kod va amaliy loyiha. Har hafta yangi dars.",
      keyboard([
        [{ text: "▶️ YouTube kanal", url: YOUTUBE }],
        [{ text: "JavaScript · 1-dars: Birinchi dastur", url: "https://youtu.be/CEs0oWPfU_E" }],
      ]),
    ),
  group: (chat) =>
    send(
      chat,
      "<b>👨‍🏫 Ustoz bilan onlayn guruh</b>\n\n• 6 kishigacha — ustoz har biriga vaqt ajratadi\n• haftasiga 3 dars, 1 soatdan\n• har bir ishingizni ustoz tekshiradi, yangi mavzu tushuntirishlari yozib olinadi va Telegram orqali yuboriladi\n• ota-onalar natijani ko‘radi\n\nBirinchi sinov darsi bepul:",
      keyboard([[{ text: "🎓 Bepul sinov darsiga yozilish", url: trialUrl("/", "group") }], [{ text: "✍️ Ustozga yozish", url: adminUrl }]]),
    ),
  courses: (chat) =>
    send(
      chat,
      "<b>📋 Yo‘nalishlarimiz</b>\n\n" +
        "<b>🧩 Codov Kids</b> — 7–16 yosh: Scratch va Roblox’da o‘yin va multfilm yaratish.\n\n" +
        "<b>💻 Codov Code</b> — 12 yoshdan: saytdan fullstackgacha — HTML, CSS, JavaScript, React, Node.js, Telegram-botlar.\n\n" +
        "<b>🤖 Codov AI</b> — 12 yoshdan: sun’iy intellekt bilan to‘g‘ri va xavfsiz ishlash.\n\n" +
        "<b>📊 Codov Office</b> — Word, Excel, PowerPoint, Google Sheets, tez yozish.\n\n" +
        "Jonli o‘qituvchi bilan onlayn: haftasiga 3 dars, guruhda 6 kishigacha. Birinchi sinov darsi bepul.",
      keyboard([
        [{ text: "🎓 Bepul sinov darsiga yozilish", url: trialUrl("/", "courses") }],
        [{ text: "🌐 Sayt: codov.uz", url: SITE_URL }],
      ]),
    ),
  social: (chat) =>
    send(
      chat,
      "<b>🌐 Bizni kuzatib boring</b>",
      keyboard([
        [{ text: "📢 Telegram kanal", url: channelUrl }, { text: "📸 Instagram", url: CONTACTS.instagram }],
        [{ text: "▶️ YouTube", url: YOUTUBE }, { text: "🌐 codov.uz", url: SITE_URL }],
      ]),
    ),
  share: (chat, user) => {
    const link = `${BOT_LINK}?start=ref-${user.id}`;
    const text = "Dasturlash va sun’iy intellekt: bepul materiallar va bepul sinov darsi — codov botida";
    return send(
      chat,
      `<b>🎁 Do‘stlaringizga yuboring</b>\n\nUlar ham bepul materiallar va bepul sinov darsini oladi. Sizning havolangiz:\n${link}`,
      keyboard([[{ text: "📤 Ulashish", url: `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}` }]]),
    );
  },
  ask: (chat) =>
    send(chat, `<b>❓ Savolingiz bormi?</b>\n\nUstozga yozing — tez orada javob beradi.`, keyboard([[{ text: "✍️ Ustozga yozish", url: adminUrl }]])),
};

/** What the person asked for, once they are subscribed. `what`: "start:<video>", "gift-<key>" or a section. */
async function deliver(chatId: number, user: TgUser, what: string) {
  if (what.startsWith("start:")) {
    await send(chatId, `✅ Rahmat${hi(user)}! Pastdagi menyudan kerakli bo‘limni tanlang 👇`, menuKeyboard);
    return sendMaterials(chatId, what.slice(6));
  }
  if (what.startsWith("gift-")) return sendGift(chatId, user.id, what.slice(5));
  return SECTIONS[what]?.(chatId, user);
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
const loginButton = (userId: string) => keyboard([[{ text: "🔑 Kabinetga kirish", url: loginLinkFor(userId) }]]);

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
 * The teacher's invitation from the student's card: Start creates a parent account tied to the child and
 * links this chat to it. The parent gets a one-time sign-in button here, never a password. A chat that
 * already belongs to a parent (a second child) just gets the child added. Each link works once.
 */
async function acceptParentInvite(chat: number, user: TgUser, payload: string) {
  const invite = parentInviteFromPayload(payload);
  const child = invite
    ? await prisma.user.findFirst({
        where: { id: invite.childId, role: "STUDENT", isActive: true },
        select: { id: true, firstName: true, lastName: true, telegramChatId: true },
      })
    : null;
  if (!invite || !child) return send(chat, INVITE_EXPIRED);
  if (child.telegramChatId === String(chat)) return send(chat, INVITE_OWN);

  const childName = esc(`${child.firstName} ${child.lastName}`.trim());
  const existing = await prisma.user.findFirst({
    where: { role: "PARENT", isActive: true, telegramChatId: String(chat) },
    select: { id: true, firstName: true, lastName: true, children: { where: { childId: child.id }, select: { childId: true } } },
  });
  if (existing?.children.length) {
    return send(chat, `✅ Siz allaqachon ulangansiz: ${childName}.\n\nВы уже подключены: ${childName}.`, keyboard([[{ text: "codov.uz", url: `${SITE_URL}/parent` }]]));
  }
  // Spend the link: a forwarded or repeated Start can't make a second account
  if (!(await claimJob(`parent-invite:${invite.signature}`, new Date(0)))) return send(chat, INVITE_EXPIRED);

  if (existing) {
    await prisma.parentChild.create({ data: { parentId: existing.id, childId: child.id } });
    publish([existing.id], { type: "notification" });
    await send(
      chat,
      `✅ <b>Farzand qo‘shildi</b>: ${childName}\n\n✅ <b>Ребёнок добавлен</b>: ${childName}`,
      keyboard([[{ text: "codov.uz", url: `${SITE_URL}/parent` }]]),
    );
    await sendAdminTelegram(`👪 Ota-ona ${esc(`${existing.firstName} ${existing.lastName}`.trim())} Telegram orqali ulandi: ${childName}`);
    return;
  }

  const firstName = (user.first_name ?? "").trim().slice(0, 60) || "Ota-ona";
  const lastName = (user.last_name ?? "").trim().slice(0, 60) || child.lastName;
  const login = await pickUniqueLogin(loginBase(firstName, lastName));
  // No password leaves the server: the parent sets their own through the sign-in link below
  const parent = await prisma.user.create({
    data: {
      role: "PARENT",
      login,
      firstName,
      lastName,
      passwordHash: await hashPassword(generatePassword(24)),
      mustChangePassword: true,
      telegramChatId: String(chat),
      telegramLinkedAt: new Date(),
      children: { create: [{ childId: child.id }] },
    },
    select: { id: true },
  });
  await send(
    chat,
    `✅ <b>Ota-ona kabineti ochildi</b>: ${childName}\n` +
      `Bu yerga keladi: tekshirilgan ishlar, darsga kelmaslik, har yakshanba — haftalik hisobot.\n` +
      `Kabinetga kirib, parolni o‘zingiz o‘ylab toping. ${LOGIN_NOTE.uz}\n\n` +
      `✅ <b>Кабинет родителя создан</b>: ${childName}\n` +
      `Сюда будут приходить: проверенные работы, пропуски, каждое воскресенье — недельный отчёт.\n` +
      `Войдите в кабинет и придумайте пароль. ${LOGIN_NOTE.ru}`,
    loginButton(parent.id),
  );
  await sendAdminTelegram(`👪 Yangi ota-ona Telegram orqali ulandi: ${esc(`${firstName} ${lastName}`)} (<code>${login}</code>) — ${childName}`);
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
      let what: string | null = null;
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
        const source = text.slice(6).trim().replace(/[^\w-]/g, "");
        await remember(user, source);
        await send(chat, `Assalomu alaykum${hi(user)}! 👋\n\nBu — <b>codov</b> boti: dasturlashni noldan o‘rganish uchun bepul materiallar, video darslar va bepul sinov darsi.`);
        what = `start:${source}`;
      } else {
        what = sectionOf(text);
      }

      if (!what) {
        await send(chat, "Pastdagi menyudan bo‘limni tanlang 👇\n\nSavolingiz bo‘lsa — «❓ Savol berish».", menuKeyboard);
      } else if (await isSubscribed(user.id)) {
        await deliver(chat, user, what);
      } else {
        // nothing works without a subscription
        await askToFollow(chat, what);
      }
    }

    const cb = update.callback_query;
    if (cb?.data && cb.message && (cb.data.startsWith("check:") || cb.data.startsWith("do:"))) {
      const chat = cb.message.chat.id;
      const what = cb.data.replace(/^(check|do):/, "");
      if (!(await isSubscribed(cb.from.id))) {
        await tg("answerCallbackQuery", { callback_query_id: cb.id, text: `Kanalimizga (${CHANNEL}) hali obuna bo‘lmagansiz.`, show_alert: true });
        if (cb.data.startsWith("do:")) await askToFollow(chat, what);
      } else {
        await tg("answerCallbackQuery", { callback_query_id: cb.id, text: cb.data.startsWith("check:") ? "Rahmat! Obuna tasdiqlandi." : "" });
        await deliver(chat, cb.from, what);
      }
    }
  } catch (error) {
    // Telegram retries failed updates: answer 200 anyway so one bad update can't jam the queue
    console.error("[telegram-webhook]", error);
  }
  return new Response("ok");
}
