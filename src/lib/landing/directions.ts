import type { LeadDirection } from "@/generated/prisma/client";
import type { Locale } from "@/i18n/config";

// The four study directions of the public site. Everything the cards and the direction pages show comes
// from here: change a price or a stage in this file and the pages follow.

/** A text in both site languages */
export type Text = Record<Locale, string>;

export type DirectionSlug = "kids" | "code" | "ai" | "office";

export type Direction = {
  slug: DirectionSlug;
  /** Value stored with the request */
  lead: Exclude<LeadDirection, "UNKNOWN">;
  name: string;
  subtitle: Text;
  age: Text;
  /** One line about the result, for the card on the home page */
  result: Text;
  /** First screen of the direction page */
  audience: Text;
  outcome: Text;
  /** What the student makes in the free one-on-one trial lesson of this direction */
  trial: Text;
  stages: { name: Text; text: Text; label?: string }[];
  duration: Text;
  /** Group price per month in sum; the price of one lesson is derived from LESSONS_PER_MONTH */
  pricePerMonth: number;
  priceNote?: Text;
  /** «Birinchi buyurtma yoki amaliyotni topishda yordam beramiz» for students 16+ */
  careerHelp: boolean;
  /** The «Ota-onalarga» block */
  parentsBlock: boolean;
  /** Platform courses (Uzbek titles) of this direction: a student's portfolio invites to it */
  courses?: string[];
  faq: { q: Text; a: Text }[];
};

/** 3 lessons a week, 4 weeks */
export const LESSONS_PER_MONTH = 12;

/** Individual lessons, any direction (shown as a line under the group price) */
export const INDIVIDUAL_FROM_USD = 100;

/** Price of one group lesson, rounded to a thousand sum; `exact` is false when rounding changed it */
export function lessonPrice(direction: Direction) {
  const raw = direction.pricePerMonth / LESSONS_PER_MONTH;
  const rounded = Math.round(raw / 1000) * 1000;
  return { amount: rounded, exact: rounded === raw };
}

/** 600000 → "600 000" */
export function formatSum(amount: number) {
  return amount.toLocaleString("ru-RU").replace(/ /g, " ");
}

export const DIRECTIONS: Direction[] = [
  {
    slug: "kids",
    lead: "KIDS",
    name: "Codov Kids",
    subtitle: { uz: "Bolalar uchun: o‘yin va multfilm yaratish", ru: "Для детей: создаём игры и мультфильмы" },
    age: { uz: "7–16 yosh", ru: "7–16 лет" },
    result: {
      uz: "Scratch va Roblox’da o‘z o‘yinlari va multfilmlarini yaratadi",
      ru: "Создаёт свои игры и мультфильмы в Scratch и Roblox",
    },
    audience: {
      uz: "7–16 yoshli bolalar uchun. Kompyuterda sichqoncha va klaviatura bilan ishlay olish kifoya.",
      ru: "Для детей 7–16 лет. Достаточно уметь пользоваться мышкой и клавиатурой.",
    },
    outcome: {
      uz: "Kurs oxirida: o‘zi yaratgan o‘yinlar va multfilmlar internetda, keyingi qadam — Codov Code.",
      ru: "В конце курса: свои игры и мультфильмы, опубликованные в интернете, а дальше можно перейти в Codov Code.",
    },
    trial: {
      uz: "Farzandingiz Scratch’da birinchi kichik o‘yinini o‘zi yaratadi, natijani darsning oxirida sizga ko‘rsatamiz.",
      ru: "Ребёнок сам делает в Scratch свою первую маленькую игру, в конце урока показываем вам результат.",
    },
    stages: [
      {
        name: { uz: "Scratch", ru: "Scratch" },
        text: {
          uz: "Bloklar bilan dasturlash: o‘yinlar, multfilmlar va interaktiv hikoyalar",
          ru: "Программирование блоками: игры, мультфильмы и интерактивные истории",
        },
      },
      {
        name: { uz: "Roblox", ru: "Roblox" },
        text: {
          uz: "3D o‘yin dunyolari va Lua tilida birinchi skriptlar",
          ru: "3D-миры и первые скрипты на языке Lua",
        },
      },
    ],
    duration: { uz: "3–6 oy", ru: "3–6 месяцев" },
    pricePerMonth: 600_000,
    careerHelp: false,
    parentsBlock: true,
    faq: [
      {
        q: { uz: "Farzandim kompyuterni yaxshi bilmasa-chi?", ru: "Что если ребёнок плохо знает компьютер?" },
        a: {
          uz: "Sinov darsida darajasini aniqlaymiz. Sichqoncha va klaviatura bilan ishlay olish kifoya, qolganini darsda o‘rganadi.",
          ru: "Уровень определим на пробном уроке. Достаточно уметь пользоваться мышкой и клавиатурой, остальному научится на уроках.",
        },
      },
      {
        q: { uz: "Kids’dan keyin nima?", ru: "Что после Kids?" },
        a: {
          uz: "Codov Kids bitiruvchilari Codov Code’ga o‘tib, saytlar va dasturlar yaratishni o‘rganadi.",
          ru: "Выпускники Codov Kids переходят в Codov Code и учатся делать сайты и программы.",
        },
      },
    ],
  },
  {
    slug: "code",
    lead: "CODE",
    name: "Codov Code",
    subtitle: { uz: "To‘liq dasturlash: saytdan fullstackgacha", ru: "Полноценное программирование: от сайта до fullstack" },
    age: { uz: "12 yoshdan", ru: "от 12 лет" },
    result: {
      uz: "Saytlar, veb-ilovalar va Telegram-botlar yaratadi",
      ru: "Создаёт сайты, веб-приложения и Telegram-ботов",
    },
    audience: {
      uz: "12 yoshdan katta o‘quvchilar, talabalar va kasbini o‘zgartirmoqchi bo‘lganlar uchun. Noldan boshlash mumkin.",
      ru: "Для школьников от 12 лет, студентов и тех, кто хочет сменить профессию. Можно начать с нуля.",
    },
    outcome: {
      uz: "Har bir bosqich oxirida internetda joylangan loyihalar, yo‘l oxirida — o‘z mahsulotingiz.",
      ru: "После каждой ступени — проекты, опубликованные в интернете, в конце пути — собственный продукт.",
    },
    trial: {
      uz: "Codov muharririda birinchi veb-sahifangizni o‘zingiz yaratasiz va uni darhol brauzerda ko‘rasiz.",
      ru: "Вы сами делаете первую веб-страницу в редакторе Codov и сразу видите её в браузере.",
    },
    stages: [
      {
        label: "START",
        name: { uz: "Sayt asoslari", ru: "Основы сайтов" },
        text: { uz: "HTML va CSS: birinchi saytlar va maketlar", ru: "HTML и CSS: первые сайты и макеты" },
      },
      {
        label: "START",
        name: { uz: "JavaScript", ru: "JavaScript" },
        text: { uz: "Sahifani jonlantirish: tugmalar, formalar, o‘yinlar", ru: "Оживляем страницу: кнопки, формы, игры" },
      },
      {
        label: "BUILD",
        name: { uz: "Frontend", ru: "Frontend" },
        text: { uz: "React va TypeScript: zamonaviy veb-ilovalar", ru: "React и TypeScript: современные веб-приложения" },
      },
      {
        label: "BUILD",
        name: { uz: "Backend", ru: "Backend" },
        text: {
          uz: "Node.js, ma’lumotlar bazasi va Telegram-botlar",
          ru: "Node.js, базы данных и Telegram-боты",
        },
      },
      {
        label: "CREATE",
        name: { uz: "Loyiha", ru: "Проект" },
        text: { uz: "O‘z mahsulotingizni yaratish va ishga tushirish", ru: "Свой продукт: от идеи до запуска" },
      },
    ],
    duration: {
      uz: "Har bir bosqich taxminan 3 oy, butun yo‘l 1–2 yil",
      ru: "Около 3 месяцев на ступень, весь путь 1–2 года",
    },
    pricePerMonth: 600_000,
    careerHelp: true,
    parentsBlock: false,
    courses: ["START · Asoslar", "JavaScript"],
    faq: [
      {
        q: { uz: "Dasturlash tajribasi kerakmi?", ru: "Нужен ли опыт программирования?" },
        a: {
          uz: "Yo‘q. Sayt asoslaridan noldan boshlanadi. Tajribangiz bo‘lsa, sinov darsida darajangizni aniqlab, mos bosqichdan boshlaysiz.",
          ru: "Нет. Ступень «Основы сайтов» начинается с нуля. Если опыт есть, на пробном уроке определим уровень и начнёте со своей ступени.",
        },
      },
    ],
  },
  {
    slug: "ai",
    lead: "AI",
    name: "Codov AI",
    subtitle: { uz: "Sun’iy intellekt bilan ishlash", ru: "Работа с искусственным интеллектом" },
    age: { uz: "12 yoshdan", ru: "от 12 лет" },
    result: {
      uz: "O‘qish va ishda sun’iy intellektdan to‘g‘ri va xavfsiz foydalanadi",
      ru: "Грамотно и безопасно использует ИИ в учёбе и работе",
    },
    audience: {
      uz: "Maktab o‘quvchilari, talabalar, o‘qituvchilar va ChatGPT yoki Gemini’dan «taxminan» foydalanadigan har bir kishi uchun.",
      ru: "Для школьников, студентов, учителей и всех, кто пользуется ChatGPT или Gemini «наугад».",
    },
    outcome: {
      uz: "Kurs oxirida: AI bilan aniq so‘rov yozasiz, javobini tekshirasiz va o‘z ishingizda qo‘llaysiz.",
      ru: "В конце курса: умеете точно ставить задачу ИИ, проверять его ответы и применять в своей работе.",
    },
    trial: {
      uz: "Sun’iy intellektga birinchi aniq so‘rovingizni o‘zingiz yozasiz va javobini o‘qituvchi bilan birga tekshirasiz.",
      ru: "Вы сами пишете первый точный запрос к ИИ и вместе с преподавателем проверяете его ответ.",
    },
    stages: [
      {
        name: { uz: "1-oy: AI asoslari", ru: "1-й месяц: основы ИИ" },
        text: {
          uz: "Hamma uchun umumiy kurs: so‘rov yozish, faktlarni tekshirish, xavfsizlik",
          ru: "Общий курс для всех: как ставить задачу, проверять факты, безопасность",
        },
      },
      {
        name: { uz: "2–3-oy: yo‘nalish bo‘yicha", ru: "2–3-й месяц: по роли" },
        text: {
          uz: "O‘qituvchi, kontent, dasturchi yoki talaba yo‘nalishi",
          ru: "Для учителя, контент-мейкера, программиста или студента",
        },
      },
    ],
    duration: { uz: "2–3 oy", ru: "2–3 месяца" },
    pricePerMonth: 1_000_000,
    priceNote: { uz: "Birinchi oyni alohida olish mumkin", ru: "Можно оплатить только первый месяц" },
    careerHelp: true,
    parentsBlock: false,
    courses: ["AI Foundation"],
    faq: [
      {
        q: { uz: "Kompyuter shartmi?", ru: "Обязателен ли компьютер?" },
        a: {
          uz: "AI asoslari uchun telefon ham kifoya. Dasturchi yo‘nalishi uchun kompyuter kerak bo‘ladi.",
          ru: "Для основ ИИ хватит и телефона. Для курса программистов понадобится компьютер.",
        },
      },
    ],
  },
  {
    slug: "office",
    lead: "OFFICE",
    name: "Codov Office",
    subtitle: { uz: "Kompyuter savodxonligi", ru: "Компьютерная грамотность" },
    age: { uz: "Maktab o‘quvchilari va kattalar", ru: "Школьники и взрослые" },
    result: {
      uz: "Hujjat, jadval va taqdimotlarni ishonchli tayyorlaydi",
      ru: "Уверенно готовит документы, таблицы и презентации",
    },
    audience: {
      uz: "Maktab o‘quvchilari va kompyuterda ishonchli ishlashni o‘rganmoqchi bo‘lgan kattalar uchun.",
      ru: "Для школьников и взрослых, которые хотят уверенно работать за компьютером.",
    },
    outcome: {
      uz: "Kurs oxirida: hujjat, jadval va taqdimotni o‘zingiz tez va to‘g‘ri tayyorlaysiz.",
      ru: "В конце курса: сами быстро и правильно делаете документы, таблицы и презентации.",
    },
    trial: {
      uz: "Excel’da formulali birinchi jadvalingizni o‘zingiz tuzasiz.",
      ru: "Вы сами делаете в Excel свою первую таблицу с формулами.",
    },
    stages: [
      { name: { uz: "Word", ru: "Word" }, text: { uz: "Hujjatlar, rasmiylashtirish, jadvallar", ru: "Документы, оформление, таблицы" } },
      { name: { uz: "Excel va Google Sheets", ru: "Excel и Google Sheets" }, text: { uz: "Jadvallar, formulalar, diagrammalar", ru: "Таблицы, формулы, диаграммы" } },
      { name: { uz: "PowerPoint", ru: "PowerPoint" }, text: { uz: "Taqdimotlar", ru: "Презентации" } },
      { name: { uz: "Tez yozish", ru: "Быстрая печать" }, text: { uz: "Klaviaturada ko‘r usulda yozish", ru: "Слепая печать на клавиатуре" } },
    ],
    duration: { uz: "2–3 oy", ru: "2–3 месяца" },
    pricePerMonth: 500_000,
    careerHelp: false,
    parentsBlock: false,
    faq: [],
  },
];

/** The direction a course belongs to, by its Uzbek title */
export function directionOfCourse(titleUz: string) {
  const title = titleUz.trim().toLowerCase();
  return DIRECTIONS.find((d) => d.courses?.some((c) => c.toLowerCase() === title));
}

export function directionBySlug(slug: string) {
  return DIRECTIONS.find((d) => d.slug === slug);
}

/** Address of a direction page in a language */
export function directionPath(slug: DirectionSlug, locale: Locale) {
  return locale === "ru" ? `/ru/${slug}` : `/${slug}`;
}
