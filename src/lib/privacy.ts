// Privacy policy and cookie notice (/maxfiylik), written against the Law of Uzbekistan "On Personal Data"
// (ZRU-547 of 02.07.2019 as amended by ZRU-1125 of 26.03.2026). Keep it true to what the code does:
// a new field, cookie, service or AI provider means a new line here and a new UPDATED date.
import type { Locale } from "@/i18n/config";
import { META_PIXEL_ID } from "./analytics";
import { CONTACTS, SITE_URL } from "./site";
const UPDATED = { uz: "2026-yil 11-dekabr", ru: "11 декабря 2026 г." };

export type PolicyBlock = { title: string; text?: string[]; list?: string[]; table?: { head: string[]; rows: string[][] } };
export type Policy = { title: string; updated: string; intro: string; blocks: PolicyBlock[] };

const site = SITE_URL.replace(/^https?:\/\//, "");
const admin = `@${CONTACTS.telegram}`;

const uz: Policy = {
  title: "Maxfiylik siyosati",
  updated: `Kuchga kirgan sana: ${UPDATED.uz}`,
  intro:
    `Ushbu siyosat codov o‘quv platformasi (${site}) va Telegram-bot @Codov_uz_bot qanday shaxsga doir ma’lumotlarni ` +
    "to‘plashi, nima uchun ishlatishi, qayerda saqlashi va siz qanday huquqlarga ega ekaningizni tushuntiradi. " +
    "Biz O‘zbekiston Respublikasining «Shaxsga doir ma’lumotlar to‘g‘risida»gi Qonuniga (O‘RQ-547) amal qilamiz.",
  blocks: [
    {
      title: "1. Qanday ma’lumotlarni to‘playmiz",
      list: [
        "Sinov darsiga arizada: ism, telefon raqami, kim uchun (o‘zingiz yoki farzandingiz) va farzandning yoshi, yo‘nalish, xohlasangiz format va qulay vaqt; shuningdek saytga qaysi havoladan kelganingiz (utm belgilari va oldingi sahifa manzili) — qaysi e’lon yoki post foydali bo‘lganini bilish uchun. Ariza o‘qituvchiga Telegram orqali ham yuboriladi. Ariza akkaunt yaratmaydi.",
        "Ro‘yxatdan o‘tishda: ism, familiya (ixtiyoriy), telefon raqami, tanlangan kurs va parol. Parol ochiq holda saqlanmaydi — faqat qaytarib bo‘lmaydigan xesh ko‘rinishida.",
        "O‘qish jarayonida: darslar bo‘yicha natijalar, topshiriqlar kodi va qoralamalari, baholar va o‘qituvchi izohlari, davomat, guruh chatidagi xabarlar, bildirishnomalar, til va ko‘rinish sozlamalari, oxirgi kirish vaqti.",
        "Kod yozilish yozuvi: o‘quvchi topshiriqda kod yozayotganda kod qanday paydo bo‘lgani (yozish, qo‘yish, o‘chirish va ularning vaqti), faol ishlangan vaqt va sahifadan necha marta chiqib ketgani saqlanadi — o‘qituvchi ish qanday yozilganini ko‘rishi uchun. Uni faqat o‘qituvchi ko‘radi; ish bilan birga saqlanadi.",
        "Ochiq portfolio (ixtiyoriy): o‘quvchi so‘rasa, o‘qituvchi uni faqat ota-ona roziligidan keyin ochadi (rozilik sanasi yozib qo‘yiladi). Sahifada ism va familiyaning birinchi harfi, qabul qilingan ishlar (kod va natija), kurslar va o‘tilgan darslar soni, sertifikatlar (raqamsiz) ko‘rinadi. Sahifani havolasi bor har kim ko‘ra oladi, qidiruv tizimlarida ko‘rsatilmaydi; ko‘rishlar soni hisoblanadi. Ochiq portfolio ishlaridan ayrimlarini o‘qituvchi codov.uz bosh sahifasida va yo‘nalish sahifasida ko‘rsatishi mumkin (ism, familiyaning birinchi harfi, ish va portfolioga havola). O‘quvchi ishlarni yashirishi yoki sahifani yopishi mumkin — shunda ular saytdan ham olib tashlanadi; yangi havola eskisini bekor qiladi.",
        "Ota-ona akkaunti: qaysi farzand bilan bog‘langani — farzandning natijalarini ko‘rsatish uchun.",
        "Sertifikat: kursni tamomlaganingizda ism-familiyangiz, kurs nomi, darslar soni va sana bilan avtomatik beriladi. Sertifikat raqami bilan havolani olgan har kim uning haqiqiyligini ko‘ra oladi; havolani kimga berishni o‘zingiz hal qilasiz. Bu sahifalar qidiruv tizimlarida ko‘rsatilmaydi.",
        "Codic (sun’iy intellekt yordamchisi): unga bergan savollaringiz va javoblari, shuningdek topshiriq ustida ishlayotganingizda o‘zi bergan maslahatlar saqlanadi — suhbat tarixini ko‘rsatish va kunlik limit uchun. Maslahat berish uchun yordamchi ochiq topshiriqdagi kodingizni, avtotest natijalarini va konsoldagi xatolarni ko‘radi. Maslahatlarni Codic oynasida o‘chirib qo‘yish mumkin. O‘qituvchi o‘quvchilar qanday savollar berganini va qaysi topshiriqlarda qiynalganini ko‘radi.",
        "Platforma akkauntini Telegram’ga ulasangiz (ixtiyoriy): Telegram chat ID va ulangan sana — bot shu chatga tekshirilgan ishlar, muddatlar, darsga kelmaslik, e’lonlar va haftalik hisobotni yuborishi uchun. Kartadagi «Uzish» tugmasi bilan istalgan vaqtda o‘chiriladi. O‘qituvchi bergan havola orqali ota-ona botda Start bossa, Telegram’dagi ismi bilan ota-ona akkaunti ochiladi va farzandga bog‘lanadi.",
        "Telegram-botda: Telegram ID, username va ism (Telegram o‘zi beradigan), qaysi video yoki havola orqali kelganingiz, botga necha marta kirganingiz va sovg‘a yuborilgani. Kanalga obunani faqat «obuna bo‘lgan / bo‘lmagan» ko‘rinishida tekshiramiz.",
        "Onlayn darslar: dars jadvali (kun, vaqt, mavzu), o‘quvchi va o‘qituvchi dars sahifasini qachon ochgani, dars vaqtida o‘quvchining kabinetida qaysi sahifa ochiqligi (o‘qituvchi topshiriq kodini ko‘rishi uchun). Dars Google Meet’da o‘tadi: video va ovoz Google orqali, uning qoidalariga ko‘ra uzatiladi va saytda saqlanmaydi. Yangi mavzular tushuntirishi yozib olinadi: o‘qituvchi yozuvni o‘zi qo‘lda yoqadi, yozuvga faqat o‘qituvchining ekrani va ovozi tushadi, kameralar yozilmaydi; o‘quvchining ovozi faqat o‘qituvchi alohida yoqsa yoziladi. Yozuv ketayotganda o‘quvchi ekranida belgi ko‘rinadi. Yozuv o‘qituvchining kompyuterida saqlanmaydi: u faqat dars varag‘ining xotirasida, Telegramga yuborilgani tasdiqlanguncha turadi, so‘ng o‘chiriladi. Yozuv o‘qituvchining brauzeridan to‘g‘ridan-to‘g‘ri o‘qituvchining yopiq Telegram-kanaliga yuboriladi, yozuv to‘liq bo‘lsa, bot uning nusxasini o‘quvchiga va Telegram ulagan ota-onasiga yuboradi (o‘qituvchi alohida dars uchun buni o‘chirib qo‘yishi mumkin). Yozuv saytda, serverlarimizda va bazada saqlanmaydi; bazaga faqat qism raqami, davomiyligi va yuborilgani yoziladi.",
        "Texnik ma’lumotlar: IP-manzil — ko‘p urinishlardan himoya uchun. Tizimga kirishda va sinov darsiga arizada bazaga IP o‘zi emas, undan olingan qaytarib bo‘lmaydigan kod (xesh) yoziladi va 2 sutkadan keyin o‘chiriladi; login va telefon raqami uchun ham shunday kod saqlanadi. Hosting provayderi esa xavfsizlik uchun so‘rovlar jurnalini qisqa muddat saqlaydi.",
      ],
    },
    {
      title: "2. Nimalarni to‘plamaymiz",
      list: [
        "Pasport va boshqa hujjatlar ma’lumotlari, bank kartasi raqamlari, biometrik va genetik ma’lumotlar, geolokatsiya.",
        "Saytda reklama, tahliliy kuzatuv tizimlari va piksellar yo‘q (Google Analytics, Yandex Metrika, Facebook Pixel va shu kabilar ishlatilmaydi).",
        "Ma’lumotlaringizni sotmaymiz va reklama uchun boshqalarga bermaymiz.",
      ],
    },
    {
      title: "3. Ma’lumotlar nima uchun kerak",
      list: [
        "Akkaunt yaratish va tizimga kirish (telefon raqami — login).",
        "O‘qitish: darslarni ochish, topshiriqlarni avtomatik va o‘qituvchi tomonidan tekshirish, baholash, guruh ishini tashkil etish.",
        "Aloqa: o‘qituvchi kurs bo‘yicha qo‘ng‘iroq qilishi yoki Telegramda yozishi mumkin.",
        "Ota-onaga farzandining natijalarini ko‘rsatish.",
        "Telegram-bot orqali va’da qilingan bepul materiallarni yuborish va qaysi video foydali bo‘lganini bilish.",
        "Platforma xavfsizligi va suiiste’mollardan himoya.",
      ],
    },
    {
      title: "4. Rozilik va voyaga yetmaganlar",
      text: [
        "Sinov darsiga ariza yuborib, siz ushbu siyosatga muvofiq arizadagi ma’lumotlarni qayta ishlashga rozilik berasiz. Farzand uchun arizani ota-ona yoki qonuniy vakil yuboradi.",
        "Ro‘yxatdan o‘tish shaklida belgi qo‘yib, siz ushbu siyosatga muvofiq ma’lumotlaringizni qayta ishlashga rozilik berasiz. Telegram-botda «Start» tugmasini bosish bot uchun ma’lumotlarni (1-bo‘limda) qayta ishlashga rozilik hisoblanadi.",
        "Agar siz 18 yoshga to‘lmagan bo‘lsangiz, ro‘yxatdan o‘tishdan oldin ota-onangiz yoki qonuniy vakilingiz roziligini oling. O‘qituvchi yaratgan o‘quvchi akkauntlari ota-ona bilan kelishilgan holda ochiladi.",
        "Roziligingizni istalgan vaqtda qaytarib olishingiz mumkin (8-bo‘lim).",
      ],
    },
    {
      title: "5. Kimlar ma’lumotlarga kira oladi",
      text: [
        "Ma’lumotlaringizni faqat sizning o‘qituvchingiz va platforma administratori ko‘radi; ota-ona — faqat o‘z farzandiniki. Istisno — ochiq portfolio (1-bo‘lim): uni havolasi bor har kim ko‘radi. Platforma ishlashi uchun quyidagi xizmatlardan foydalanamiz:",
      ],
      list: [
        "Vercel Inc. — sayt hostingi va yuklangan fayllar ombori. Sayt serverlari Frankfurtda (Germaniya).",
        "Neon — ma’lumotlar bazasi, Amazon Web Services serverlarida, Frankfurt (Germaniya).",
        "Google (Gemini API) — topshiriq kodining sun’iy intellekt tahlili va Codic javoblari uchun. Unga faqat dars va topshiriq matni, kod va yordamchiga yozgan savollaringiz yuboriladi; ism, telefon va boshqa shaxsiy ma’lumotlar yuborilmaydi. Yordamchiga shaxsiy ma’lumot yozmang.",
        "Telegram — bot orqali muloqot, kanalga obunani tekshirish va dars yozuvlari saqlanadigan o‘qituvchining yopiq kanali.",
        "Cloudflare — dars yozuvini o‘qituvchi brauzeridan Telegram’ga o‘tkazib beradi, faylni saqlamaydi.",
        "YouTube (Google) — video darslar youtube-nocookie.com orqali ko‘rsatiladi; videoni ishga tushirsangiz, Google o‘z qoidalariga ko‘ra cookie o‘rnatishi mumkin.",
        "Davlat organlari — faqat qonunda belgilangan hollarda va tartibda.",
      ],
    },
    {
      title: "6. Ma’lumotlar qayerda saqlanadi",
      text: [
        "Ma’lumotlar Yevropa Ittifoqidagi (Germaniya) serverlarda saqlanadi. Biometrik, genetik va telekommunikatsiya operatorlari foydalanuvchilariga oid ma’lumotlarni qayta ishlamaymiz — qonunga ko‘ra faqat shular O‘zbekistonda saqlanishi shart (O‘RQ-547, 27¹-modda, 2026-yil 26-martdagi O‘RQ-1125 tahririda).",
        "Boshqa ma’lumotlarni chet elda saqlashda biz xalqaro axborot xavfsizligi standartlari (ISO/IEC 27001, SOC 2) bo‘yicha sertifikatlangan provayderlardan foydalanamiz.",
      ],
    },
    {
      title: "7. Qancha muddat saqlaymiz",
      list: [
        "Akkaunt ma’lumotlari va o‘quv ishlari — akkaunt faol bo‘lgan davrda.",
        "O‘chirishni so‘rasangiz — 30 kun ichida o‘chiramiz yoki shaxsingizni aniqlab bo‘lmaydigan holga keltiramiz, qonun saqlashni talab qiladigan ma’lumotlar bundan mustasno.",
        "Sinov darsiga arizalar — akkaunt ochilmagan bo‘lsa, oxirgi o‘zgarishdan keyin 12 oydan ko‘p saqlanmaydi, so‘rasangiz — undan oldin o‘chiramiz. Ariza bo‘yicha o‘quvchi akkaunti ochilgan bo‘lsa, u akkaunt bilan birga saqlanadi.",
        "Telegram-bot ma’lumotlari — so‘rovingizga qadar.",
        "Dars yozuvlari — o‘qituvchining yopiq Telegram-kanalida, so‘rovingizga qadar; so‘rasangiz, o‘chiramiz. Telegramda sizga kelgan nusxalar o‘zingizda qoladi.",
      ],
    },
    {
      title: "8. Sizning huquqlaringiz",
      list: [
        "Qanday ma’lumotlaringiz saqlanayotganini bilish va nusxasini olish.",
        "Noto‘g‘ri ma’lumotni tuzatish (ism va telefonni o‘qituvchi o‘zgartiradi).",
        "Ma’lumotlarni o‘chirish va roziligingizni qaytarib olish.",
        "Huquqingiz buzilgan deb hisoblasangiz — vakolatli davlat organiga yoki sudga murojaat qilish.",
        `So‘rov uchun Telegramda yozing: ${admin}. Javob muddati — 30 kungacha. Botdan chiqish uchun uni bloklash kifoya; ma’lumotlarni o‘chirishni esa ${admin} orqali so‘rang.`,
      ],
    },
    {
      title: "9. Xavfsizlik",
      list: [
        "Sayt faqat shifrlangan HTTPS ulanishi orqali ishlaydi.",
        "Parollar xesh ko‘rinishida saqlanadi — ularni hatto administrator ham ko‘ra olmaydi.",
        "Har bir foydalanuvchi faqat o‘z roliga ruxsat etilgan ma’lumotlarni ko‘radi.",
        "Kod tekshiruvi brauzerdagi izolyatsiya qilingan oynada bajariladi.",
      ],
    },
    {
      title: "10. Cookie fayllar",
      text: [
        "Cookie — sayt brauzeringizda saqlaydigan kichik fayl. Biz faqat sayt ishlashi uchun zarur cookie’lardan foydalanamiz; reklama va kuzatuv cookie’lari yo‘q. Shuning uchun ular uchun alohida rozilik so‘ralmaydi. Brauzer sozlamalarida ularni o‘chirishingiz mumkin, lekin unda tizimga kirib bo‘lmaydi.",
      ],
      table: {
        head: ["Nomi", "Nima uchun", "Muddati"],
        rows: [
          ["cubick_session", "Tizimga kirganingizni eslab qolish (shifrlangan imzo, faqat server o‘qiydi)", "«Shu qurilmada eslab qolish» belgisi bilan 180 kun, aks holda brauzer yopilguncha"],
          ["codov_in", "Saytning ochiq sahifalarida «Kirish» o‘rniga «Kabinet» deb ko‘rsatish uchun belgi (faqat «1», shaxsiy ma’lumot yo‘q)", "cubick_session bilan bir xil"],
          ["cubick_locale", "Tanlangan til (o‘zbek / rus)", "1 yil"],
          ["cubick_theme", "Yorug‘ yoki qorong‘i ko‘rinish", "1 yil"],
          ["codov_cookies", "Cookie haqidagi xabarni yopganingiz", "1 yil"],
        ],
      },
    },
    {
      title: "11. O‘zgarishlar va aloqa",
      text: [
        "Siyosat o‘zgarsa, yangi tahrir shu sahifada sana bilan e’lon qilinadi. Muhim o‘zgarishlar haqida platformada xabar beramiz.",
        `Savollar uchun: Telegram ${admin}, sayt ${site}.`,
      ],
    },
  ],
};

const ru: Policy = {
  title: "Политика конфиденциальности",
  updated: `Действует с ${UPDATED.ru}`,
  intro:
    `Эта политика объясняет, какие персональные данные собирают учебная платформа codov (${site}) и Telegram-бот @Codov_uz_bot, ` +
    "зачем они нужны, где хранятся и какие у вас есть права. Мы соблюдаем Закон Республики Узбекистан «О персональных данных» (ЗРУ-547).",
  blocks: [
    {
      title: "1. Какие данные мы собираем",
      list: [
        "В заявке на пробный урок: имя, номер телефона, для кого урок (для вас или ребёнка) и возраст ребёнка, направление, по желанию формат и удобное время; а также по какой ссылке вы пришли на сайт (utm-метки и адрес предыдущей страницы) — чтобы понимать, какая реклама или пост работают. Заявка также приходит преподавателю в Telegram. Заявка не создаёт аккаунт.",
        "При регистрации: имя, фамилия (необязательно), номер телефона, выбранный курс и пароль. Пароль не хранится в открытом виде — только как необратимый хеш.",
        "Во время учёбы: прогресс по урокам, код заданий и черновики, оценки и комментарии преподавателя, посещаемость, сообщения в чате группы, уведомления, настройки языка и оформления, время последнего входа.",
        "Запись набора кода: пока ученик пишет код в задании, сохраняется, как код появлялся (ввод, вставка, удаление и их время), время активной работы и сколько раз ученик уходил со страницы — чтобы преподаватель мог посмотреть, как написана работа. Её видит только преподаватель; хранится вместе с работой.",
        "Открытое портфолио (по желанию): по просьбе ученика его открывает только преподаватель и только после согласия родителя (дата согласия записывается). На странице видны имя и первая буква фамилии, принятые работы (код и результат), курсы и число пройденных уроков, сертификаты (без номера). Страницу может открыть любой, у кого есть ссылка, в поисковиках она не показывается; считается число просмотров. Некоторые работы открытого портфолио преподаватель может показать на главной странице codov.uz и на странице направления (имя, первая буква фамилии, работа и ссылка на портфолио). Ученик может скрыть работы или закрыть страницу — тогда они исчезают и с сайта; новая ссылка отменяет старую.",
        "Аккаунт родителя: с каким ребёнком он связан — чтобы показывать результаты ребёнка.",
        "Сертификат: выдаётся автоматически по окончании курса — с вашими именем и фамилией, названием курса, числом уроков и датой. Любой, у кого есть ссылка с номером сертификата, может проверить, что он настоящий; кому дать ссылку, решаете вы. Эти страницы не показываются в поисковиках.",
        "Codic (ИИ-помощник): ваши вопросы и его ответы, а также подсказки, которые он сам даёт во время работы над заданием, — чтобы показывать историю разговора и считать дневной лимит. Для подсказок помощник видит ваш код в открытом задании, результаты автопроверок и ошибки консоли. Подсказки можно выключить в окне Codic. Преподаватель видит, какие вопросы задавали ученики и на каких заданиях они застревали.",
        "Если вы подключили аккаунт платформы к Telegram (по желанию): ID чата в Telegram и дата подключения — чтобы бот присылал туда проверенные работы, дедлайны, пропуски, объявления и недельный отчёт. Отключается в любой момент кнопкой «Отключить» в карточке. Если родитель нажал Start в боте по ссылке от учителя, создаётся аккаунт родителя с именем из Telegram, привязанный к ребёнку.",
        "В Telegram-боте: Telegram ID, username и имя (их передаёт сам Telegram), по какому видео или ссылке вы пришли, сколько раз открывали бота и был ли отправлен подарок. Подписку на канал проверяем только как «подписан / не подписан».",
        "Онлайн-уроки: расписание (день, время, тема), когда ученик и преподаватель открывали страницу урока, какая страница кабинета открыта у ученика во время урока (чтобы преподаватель видел код задания). Урок проходит в Google Meet: видео и звук идут через Google по его правилам и на сайте не сохраняются. Записываются объяснения новых тем: запись преподаватель включает вручную, в неё попадают только экран и голос преподавателя, камеры не записываются; голос ученика записывается, только если преподаватель отдельно его включит. Пока идёт запись, у ученика на экране виден значок. На компьютере преподавателя запись не сохраняется: она есть только в памяти вкладки урока, пока Telegram не подтвердит отправку, и сразу после этого стирается. Запись уходит из браузера преподавателя прямо в закрытый Telegram-канал преподавателя, а когда она полная, бот присылает её копию ученику и родителям, подключившим Telegram (для отдельного урока преподаватель может это выключить). На сайте, наших серверах и в базе запись не хранится; в базу пишется только номер части, длительность и отметка об отправке.",
        "Технические данные: IP-адрес — для защиты от массовых попыток. При входе и при заявке на пробный урок в базу записывается не сам IP, а полученный из него необратимый код (хеш), который удаляется через 2 суток; такой же код сохраняется для логина и номера телефона. Хостинг-провайдер недолго хранит журнал запросов для безопасности.",
      ],
    },
    {
      title: "2. Что мы не собираем",
      list: [
        "Паспортные и другие документы, номера банковских карт, биометрические и генетические данные, геолокацию.",
        "На сайте нет рекламы, систем аналитики и пикселей (Google Analytics, Яндекс Метрика, Facebook Pixel и подобные не используются).",
        "Мы не продаём ваши данные и не передаём их для рекламы.",
      ],
    },
    {
      title: "3. Зачем нужны данные",
      list: [
        "Создание аккаунта и вход (номер телефона — это логин).",
        "Обучение: открытие уроков, автоматическая проверка и проверка преподавателем, оценки, работа группы.",
        "Связь: преподаватель может позвонить или написать в Telegram по поводу курса.",
        "Показ родителю результатов ребёнка.",
        "Отправка обещанных бесплатных материалов через Telegram-бот и понимание, какое видео оказалось полезным.",
        "Безопасность платформы и защита от злоупотреблений.",
      ],
    },
    {
      title: "4. Согласие и несовершеннолетние",
      text: [
        "Отправляя заявку на пробный урок, вы соглашаетесь на обработку данных из заявки по этой политике. Заявку за ребёнка отправляет родитель или законный представитель.",
        "Отмечая галочку в форме регистрации, вы даёте согласие на обработку данных по этой политике. Нажатие «Start» в Telegram-боте — согласие на обработку данных бота (раздел 1).",
        "Если вам нет 18 лет, перед регистрацией получите согласие родителей или законного представителя. Аккаунты учеников, которые создаёт преподаватель, открываются по договорённости с родителями.",
        "Согласие можно отозвать в любой момент (раздел 8).",
      ],
    },
    {
      title: "5. Кто имеет доступ к данным",
      text: [
        "Ваши данные видят только ваш преподаватель и администратор платформы, родитель — только данные своего ребёнка. Исключение — открытое портфолио (раздел 1): его видит любой, у кого есть ссылка. Для работы платформы мы используем сервисы:",
      ],
      list: [
        "Vercel Inc. — хостинг сайта и хранилище загруженных файлов. Серверы сайта — во Франкфурте (Германия).",
        "Neon — база данных на серверах Amazon Web Services, Франкфурт (Германия).",
        "Google (Gemini API) — разбор кода заданий искусственным интеллектом и ответы помощника Codic. Передаются только тексты урока и задания, код и вопросы, которые вы пишете помощнику; имя, телефон и другие личные данные не передаются. Не пишите помощнику личные данные.",
        "Telegram — общение через бот, проверка подписки на канал и закрытый канал преподавателя, где хранятся записи уроков.",
        "Cloudflare — пересылает запись урока из браузера преподавателя в Telegram, файл не сохраняет.",
        "YouTube (Google) — видеоуроки показываются через youtube-nocookie.com; если вы запустите видео, Google может установить cookie по своим правилам.",
        "Государственные органы — только в случаях и порядке, предусмотренных законом.",
      ],
    },
    {
      title: "6. Где хранятся данные",
      text: [
        "Данные хранятся на серверах в Европейском союзе (Германия). Мы не обрабатываем биометрические, генетические данные и данные абонентов операторов связи — по закону только они должны храниться в Узбекистане (ЗРУ-547, статья 27¹ в редакции ЗРУ-1125 от 26 марта 2026 г.).",
        "Для хранения остальных данных за рубежом мы используем провайдеров, сертифицированных по международным стандартам информационной безопасности (ISO/IEC 27001, SOC 2).",
      ],
    },
    {
      title: "7. Сколько мы храним данные",
      list: [
        "Данные аккаунта и учебные работы — пока аккаунт активен.",
        "По вашему запросу на удаление — удаляем или обезличиваем в течение 30 дней, кроме данных, которые закон обязывает хранить.",
        "Заявки на пробный урок — если аккаунт не открыт, хранятся не дольше 12 месяцев после последнего изменения, по запросу удалим раньше. Если по заявке открыт аккаунт ученика, она хранится вместе с аккаунтом.",
        "Данные Telegram-бота — до вашего запроса.",
        "Записи уроков — в закрытом Telegram-канале преподавателя до вашего запроса; по запросу удалим. Копии, которые пришли вам в Telegram, остаются у вас.",
      ],
    },
    {
      title: "8. Ваши права",
      list: [
        "Узнать, какие ваши данные хранятся, и получить их копию.",
        "Исправить неверные данные (имя и телефон меняет преподаватель).",
        "Удалить данные и отозвать согласие.",
        "Если считаете, что ваши права нарушены, — обратиться в уполномоченный государственный орган или в суд.",
        `Для запроса напишите в Telegram: ${admin}. Срок ответа — до 30 дней. Чтобы выйти из бота, достаточно его заблокировать; удалить данные можно по запросу через ${admin}.`,
      ],
    },
    {
      title: "9. Безопасность",
      list: [
        "Сайт работает только по зашифрованному соединению HTTPS.",
        "Пароли хранятся в виде хеша — их не видит даже администратор.",
        "Каждый пользователь видит только те данные, которые разрешены его роли.",
        "Код заданий выполняется в изолированном окне браузера.",
      ],
    },
    {
      title: "10. Файлы cookie",
      text: [
        "Cookie — небольшой файл, который сайт сохраняет в вашем браузере. Мы используем только cookie, необходимые для работы сайта; рекламных и отслеживающих cookie нет, поэтому отдельного согласия на них не требуется. Их можно удалить в настройках браузера, но тогда войти в аккаунт не получится.",
      ],
      table: {
        head: ["Название", "Зачем", "Срок"],
        rows: [
          ["cubick_session", "Помнит, что вы вошли (зашифрованная подпись, читает только сервер)", "С галочкой «Запомнить меня» — 180 дней, иначе до закрытия браузера"],
          ["codov_in", "Отметка, чтобы на открытых страницах сайта вместо «Войти» показать «Кабинет» (только «1», без личных данных)", "Как у cubick_session"],
          ["cubick_locale", "Выбранный язык (узбекский / русский)", "1 год"],
          ["cubick_theme", "Светлое или тёмное оформление", "1 год"],
          ["codov_cookies", "Вы закрыли сообщение о cookie", "1 год"],
        ],
      },
    },
    {
      title: "11. Изменения и контакты",
      text: [
        "При изменении политики новая редакция с датой публикуется на этой странице. О важных изменениях сообщим на платформе.",
        `Вопросы: Telegram ${admin}, сайт ${site}.`,
      ],
    },
  ],
};

// Yandex Metrica (when NEXT_PUBLIC_YANDEX_METRIKA_ID is set) and the Meta Pixel run on the public pages only; the policy says so then.
const METRIKA = {
  uz: {
    noAnalytics: "Saytda reklama, tahliliy kuzatuv tizimlari va piksellar yo‘q (Google Analytics, Yandex Metrika, Facebook Pixel va shu kabilar ishlatilmaydi).",
    analytics:
      "Saytning ochiq sahifalarida ikki xizmat ishlaydi: tashriflar statistikasi uchun Yandex Metrika va Facebook hamda Instagramdagi reklamamiz samarasini o‘lchash uchun Meta Pixel. Ular qaysi sahifa ochilgani, qayerdan kelingani, qurilma turi, taxminiy shahar va ariza yuborilgani yoki Telegram bosilgani haqidagi faktni ko‘radi. Arizadagi ism va telefon ularga yuborilmaydi, ekran yozuvi (Webvisor) o‘chirilgan. O‘quvchi kabinetlarida bu xizmatlar ishlamaydi.",
    processors: [
      "Yandex (Yandex Metrika) — faqat saytning ochiq sahifalarida tashriflar statistikasi; arizadagi ism va telefon unga yuborilmaydi.",
      "Meta Platforms (Meta Pixel) — faqat saytning ochiq sahifalarida: Facebook va Instagram reklamasidan kelganlar ariza qoldirdimi yoki yo‘qmi; ism va telefon yuborilmaydi.",
    ],
    cookies:
      "Cookie — sayt brauzeringizda saqlaydigan kichik fayl. Biz sayt ishlashi uchun zarur cookie’lardan, ochiq sahifalarda tashriflar statistikasi uchun Yandex Metrika cookie’laridan va reklama samarasini o‘lchash uchun Meta Pixel cookie’sidan foydalanamiz. Brauzer sozlamalarida ularni o‘chirishingiz mumkin, lekin unda tizimga kirib bo‘lmaydi.",
    rows: [
      ["_ym_uid", "Yandex Metrika: tashrif buyuruvchining anonim raqami", "1 yil"],
      ["_ym_d", "Yandex Metrika: birinchi tashrif sanasi", "1 yil"],
      ["_ym_isad", "Yandex Metrika: reklama bloklovchisi bor-yo‘qligi", "2 kun"],
      ["_fbp", "Meta Pixel: brauzerning anonim raqami (reklama samarasini o‘lchash uchun)", "3 oy"],
    ],
  },
  ru: {
    noAnalytics: "На сайте нет рекламы, систем аналитики и пикселей (Google Analytics, Яндекс Метрика, Facebook Pixel и подобные не используются).",
    analytics:
      "На открытых страницах сайта работают два сервиса: Яндекс Метрика для статистики посещений и Meta Pixel, чтобы измерять, как работает наша реклама в Facebook и Instagram. Они видят, какие страницы открывали, откуда пришли, тип устройства, примерный город и сам факт отправки заявки или нажатия на Telegram. Имя и телефон из заявки им не передаются, запись экрана (Вебвизор) выключена. В кабинетах учеников эти сервисы не работают.",
    processors: [
      "Яндекс (Яндекс Метрика) — только статистика посещений открытых страниц сайта; имя и телефон из заявки туда не передаются.",
      "Meta Platforms (Meta Pixel) — только на открытых страницах сайта: оставили ли заявку пришедшие из рекламы в Facebook и Instagram; имя и телефон не передаются.",
    ],
    cookies:
      "Cookie — небольшой файл, который сайт сохраняет в вашем браузере. Мы используем cookie, необходимые для работы сайта, cookie Яндекс Метрики для статистики посещений открытых страниц и cookie Meta Pixel для измерения рекламы. Их можно удалить в настройках браузера, но тогда войти в аккаунт не получится.",
    rows: [
      ["_ym_uid", "Яндекс Метрика: анонимный номер посетителя", "1 год"],
      ["_ym_d", "Яндекс Метрика: дата первого визита", "1 год"],
      ["_ym_isad", "Яндекс Метрика: есть ли блокировщик рекламы", "2 дня"],
      ["_fbp", "Meta Pixel: анонимный номер браузера (для измерения рекламы)", "3 месяца"],
    ],
  },
};

/** Yandex Metrica or the Meta Pixel runs on the public pages, so the policy and the cookie strip name them */
export const metrikaEnabled = () => Boolean(process.env.NEXT_PUBLIC_YANDEX_METRIKA_ID || META_PIXEL_ID);

export function getPolicy(locale: Locale): Policy {
  const policy = locale === "ru" ? ru : uz;
  if (!metrikaEnabled()) return policy;
  const m = METRIKA[locale];
  return {
    ...policy,
    blocks: policy.blocks.map((block, index) => {
      if (block.list?.includes(m.noAnalytics)) return { ...block, list: block.list.map((line) => (line === m.noAnalytics ? m.analytics : line)) };
      // section 5: who gets the data
      if (index === 4 && block.list) return { ...block, list: [...block.list, ...m.processors] };
      if (block.table) return { ...block, text: [m.cookies], table: { ...block.table, rows: [...block.table.rows, ...m.rows] } };
      return block;
    }),
  };
}
