import type { Locale } from "@/i18n/config";

// What the gift bot (src/app/api/telegram/webhook/route.ts) says, in the language the person picked after Start
// (BotUser.locale; Uzbek until they pick). Buttons of the menu under the input field work in both languages.

export const LANGUAGE_BUTTON = "🇺🇿🇷🇺 Til · Язык";
/** After Start, before anything else: the same text in both languages, with the two buttons under it. */
export const chooseLanguage = (hi: string) => `Assalomu alaykum${hi}! 👋 Tilni tanlang.\n\nЗдравствуйте${hi}! 👋 Выберите язык.`;
export const LANGUAGE_CHOICE = [
  { locale: "uz" as const, text: "🇺🇿 O‘zbekcha" },
  { locale: "ru" as const, text: "🇷🇺 Русский" },
];

type Texts = {
  menu: [label: string, section: string][];
  intro: string;
  languageSaved: string;
  menuHint: (hi: string) => string;
  pickSection: string;
  follow: (channel: string) => string;
  followButton: string;
  checkButton: string;
  notSubscribed: (channel: string) => string;
  subscribedOk: string;
  materials: (promised: boolean) => string;
  giftTitle: (g: { titleUz: string; titleRu: string }) => string;
  afterFile: string;
  trialButton: string;
  sheetCaption: (name: string) => string;
  sections: {
    lessons: string;
    lessonsButtons: { kids: string; code: string; ai: string; office: string; login: string };
    videos: string;
    youtube: string;
    firstLesson: string;
    group: string;
    writeTeacher: string;
    courses: string;
    site: string;
    social: string;
    channel: string;
    share: string;
    shareText: string;
    shareButton: string;
    ask: string;
  };
};

export const BOT_TEXTS: Record<Locale, Texts> = {
  uz: {
    menu: [
      ["📚 Materiallar", "materials"],
      ["🎓 Bepul sinov darsi", "lessons"],
      ["▶️ Video darslar", "videos"],
      ["👨‍🏫 Onlayn guruh", "group"],
      ["📋 Kurslar haqida", "courses"],
      ["🌐 Ijtimoiy tarmoqlar", "social"],
      ["🎁 Do‘stga ulashish", "share"],
      ["❓ Savol berish", "ask"],
    ],
    intro:
      "Bu — <b>codov</b> boti: dasturlash, sun’iy intellekt va kompyuter savodxonligi bo‘yicha bepul shpargalkalar, video darslar va bepul sinov darsi.",
    languageSaved: "✅ Til: o‘zbekcha. Pastdagi menyu ham o‘zbekcha 👇",
    menuHint: (hi) => `✅ Rahmat${hi}! Pastdagi menyudan kerakli bo‘limni tanlang 👇`,
    pickSection: "Pastdagi menyudan bo‘limni tanlang 👇\n\nSavolingiz bo‘lsa — «❓ Savol berish».",
    follow: (channel) => `Botdan foydalanish uchun Telegram kanalimizga obuna bo‘ling: ${channel}\n\nObuna bo‘lgach, «Tekshirish» tugmasini bosing.`,
    followButton: "📢 Kanalga obuna bo‘lish",
    checkButton: "✅ Tekshirish",
    notSubscribed: (channel) => `Kanalimizga (${channel}) hali obuna bo‘lmagansiz.`,
    subscribedOk: "Rahmat! Obuna tasdiqlandi.",
    materials: (promised) =>
      "<b>📚 Bepul materiallar</b>\n\n📝 <b>Shpargalkalar</b>: yo‘nalishni tanlang, fayl darhol keladi. Pastda — boshqa materiallar." +
      (promised ? "\n\n⭐ — videoda va’da qilingan sovg‘a" : ""),
    giftTitle: (g) => g.titleUz,
    afterFile:
      "Endi amaliyot: <b>birinchi sinov darsi bepul</b> — o‘qituvchi bilan yakkama-yakka, onlayn, 60 daqiqa. Darsda birinchi ishingizni o‘zingiz bajarasiz.\n\nBoshqa materiallar — «📚 Materiallar» bo‘limida.",
    trialButton: "🎓 Bepul sinov darsiga yozilish",
    sheetCaption: (name) => `${name} — shpargalka`,
    sections: {
      lessons:
        "<b>🎓 Birinchi sinov darsi bepul</b> — to‘lovsiz va kartasiz.\n\nO‘qituvchi bilan yakkama-yakka onlayn dars, 60 daqiqa: birinchi ishingizni o‘zingiz bajarasiz (Kids — Scratch’da o‘yin, Code — veb-sahifa, AI — sun’iy intellektga so‘rov, Office — Excel jadvali), oxirida mos bosqich va formatni maslahat beramiz. Yo‘nalishni tanlang:",
      lessonsButtons: {
        kids: "🧩 Codov Kids — bolalar uchun",
        code: "💻 Codov Code — dasturlash",
        ai: "🤖 Codov AI — sun’iy intellekt",
        office: "📊 Codov Office — kompyuter savodxonligi",
        login: "🔑 Akkauntim bor — kirish",
      },
      videos:
        "<b>▶️ Video darslar</b>\n\nYouTube kanalimizda — o‘zbek tilida bepul darslar: tushuntirish, jonli kod va amaliy loyiha. Har hafta yangi dars.",
      youtube: "▶️ YouTube kanal",
      firstLesson: "JavaScript · 1-dars: Birinchi dastur",
      group:
        "<b>👨‍🏫 Ustoz bilan onlayn guruh</b>\n\n• 6 kishigacha — ustoz har biriga vaqt ajratadi\n• haftasiga 3 dars, 1 soatdan\n• har bir ishingizni ustoz tekshiradi, yangi mavzu tushuntirishlari yozib olinadi va Telegram orqali yuboriladi\n• ota-onalar natijani ko‘radi\n\nBirinchi sinov darsi bepul:",
      writeTeacher: "✍️ Ustozga yozish",
      courses:
        "<b>📋 Yo‘nalishlarimiz</b>\n\n" +
        "<b>🧩 Codov Kids</b> — 7–16 yosh: Scratch va Roblox’da o‘yin va multfilm yaratish.\n\n" +
        "<b>💻 Codov Code</b> — 12 yoshdan: saytdan fullstackgacha — HTML, CSS, JavaScript, React, Node.js, Telegram-botlar.\n\n" +
        "<b>🤖 Codov AI</b> — 12 yoshdan: sun’iy intellekt bilan to‘g‘ri va xavfsiz ishlash.\n\n" +
        "<b>📊 Codov Office</b> — Word, Excel, PowerPoint, Google Sheets, tez yozish.\n\n" +
        "Jonli o‘qituvchi bilan onlayn: haftasiga 3 dars, guruhda 6 kishigacha. Birinchi sinov darsi bepul.",
      site: "🌐 Sayt: codov.uz",
      social: "<b>🌐 Bizni kuzatib boring</b>",
      channel: "📢 Telegram kanal",
      share: "<b>🎁 Do‘stlaringizga yuboring</b>\n\nUlar ham bepul materiallar va bepul sinov darsini oladi. Sizning havolangiz:\n",
      shareText: "Dasturlash va sun’iy intellekt: bepul materiallar va bepul sinov darsi — codov botida",
      shareButton: "📤 Ulashish",
      ask: "<b>❓ Savolingiz bormi?</b>\n\nUstozga yozing — tez orada javob beradi.",
    },
  },
  ru: {
    menu: [
      ["📚 Материалы", "materials"],
      ["🎓 Бесплатный пробный урок", "lessons"],
      ["▶️ Видеоуроки", "videos"],
      ["👨‍🏫 Онлайн-группа", "group"],
      ["📋 О курсах", "courses"],
      ["🌐 Соцсети", "social"],
      ["🎁 Поделиться с другом", "share"],
      ["❓ Задать вопрос", "ask"],
    ],
    intro:
      "Это бот <b>codov</b>: бесплатные шпаргалки по программированию, искусственному интеллекту и компьютерной грамотности, видеоуроки и бесплатный пробный урок.",
    languageSaved: "✅ Язык: русский. Меню внизу тоже на русском 👇",
    menuHint: (hi) => `✅ Спасибо${hi}! Выберите раздел в меню внизу 👇`,
    pickSection: "Выберите раздел в меню внизу 👇\n\nЕсли есть вопрос — «❓ Задать вопрос».",
    follow: (channel) => `Чтобы пользоваться ботом, подпишитесь на наш Telegram-канал: ${channel}\n\nПосле подписки нажмите «Проверить».`,
    followButton: "📢 Подписаться на канал",
    checkButton: "✅ Проверить",
    notSubscribed: (channel) => `Вы ещё не подписаны на канал ${channel}.`,
    subscribedOk: "Спасибо! Подписка подтверждена.",
    materials: (promised) =>
      "<b>📚 Бесплатные материалы</b>\n\n📝 <b>Шпаргалки</b>: выберите направление, файл придёт сразу. Ниже — другие материалы (на узбекском)." +
      (promised ? "\n\n⭐ — подарок, обещанный в видео" : ""),
    giftTitle: (g) => g.titleRu,
    afterFile:
      "Теперь практика: <b>первый пробный урок бесплатно</b> — один на один с преподавателем, онлайн, 60 минут. На уроке вы сами делаете свою первую работу.\n\nДругие материалы — в разделе «📚 Материалы».",
    trialButton: "🎓 Записаться на бесплатный пробный урок",
    sheetCaption: (name) => `${name} — шпаргалка`,
    sections: {
      lessons:
        "<b>🎓 Первый пробный урок бесплатно</b> — без оплаты и без карты.\n\nОнлайн-урок один на один с преподавателем, 60 минут: вы сами делаете первую работу (Kids — игра в Scratch, Code — веб-страница, AI — запрос к искусственному интеллекту, Office — таблица в Excel), а в конце мы советуем подходящую ступень и формат. Выберите направление:",
      lessonsButtons: {
        kids: "🧩 Codov Kids — для детей",
        code: "💻 Codov Code — программирование",
        ai: "🤖 Codov AI — искусственный интеллект",
        office: "📊 Codov Office — компьютерная грамотность",
        login: "🔑 У меня есть аккаунт — войти",
      },
      videos:
        "<b>▶️ Видеоуроки</b>\n\nНа нашем YouTube-канале — бесплатные уроки на узбекском: объяснение, живой код и практический проект. Новый урок каждую неделю.",
      youtube: "▶️ YouTube-канал",
      firstLesson: "JavaScript · урок 1: первая программа",
      group:
        "<b>👨‍🏫 Онлайн-группа с преподавателем</b>\n\n• до 6 человек — преподаватель уделяет время каждому\n• 3 урока в неделю по 1 часу\n• каждую работу проверяет преподаватель, объяснения новых тем записываются и приходят в Telegram\n• родители видят результат\n\nПервый пробный урок бесплатно:",
      writeTeacher: "✍️ Написать преподавателю",
      courses:
        "<b>📋 Наши направления</b>\n\n" +
        "<b>🧩 Codov Kids</b> — 7–16 лет: игры и мультфильмы в Scratch и Roblox.\n\n" +
        "<b>💻 Codov Code</b> — от 12 лет: от сайта до fullstack — HTML, CSS, JavaScript, React, Node.js, Telegram-боты.\n\n" +
        "<b>🤖 Codov AI</b> — от 12 лет: грамотная и безопасная работа с искусственным интеллектом.\n\n" +
        "<b>📊 Codov Office</b> — Word, Excel, PowerPoint, Google Sheets, слепая печать.\n\n" +
        "Онлайн с живым преподавателем: 3 урока в неделю, в группе до 6 человек. Первый пробный урок бесплатно.",
      site: "🌐 Сайт: codov.uz",
      social: "<b>🌐 Мы в соцсетях</b>",
      channel: "📢 Telegram-канал",
      share: "<b>🎁 Отправьте друзьям</b>\n\nОни тоже получат бесплатные материалы и бесплатный пробный урок. Ваша ссылка:\n",
      shareText: "Программирование и искусственный интеллект: бесплатные материалы и пробный урок — в боте codov",
      shareButton: "📤 Поделиться",
      ask: "<b>❓ Есть вопрос?</b>\n\nНапишите преподавателю — ответим в ближайшее время.",
    },
  },
};
