// What the four cheat sheets say, in Uzbek and Russian (make.mjs prints them to public/sovga).
// Each sheet is one A4 page: make.mjs stops with an error when a sheet doesn't fit, so shorten a card then.
//
// A card has a title and one of: `list` (items), `rows` ([left, right] pairs), `code` (preformatted text),
// optionally with `note` under it. Text may hold <b>, <i> and <code>.

export const SHEETS = [
  {
    slug: "ai",
    name: "Codov AI",
    title: { uz: "Sun’iy intellekt bilan ishlash", ru: "Работа с искусственным интеллектом" },
    sub: {
      uz: "ChatGPT, Gemini va boshqa AI yordamchilar uchun shpargalka",
      ru: "Шпаргалка для ChatGPT, Gemini и других ИИ-помощников",
    },
    cards: [
      {
        wide: true,
        title: { uz: "So‘rov formulasi: 5 qism", ru: "Формула запроса: 5 частей" },
        rows: {
          uz: [
            ["<b>Rol</b>", "Sen tajribali matematika o‘qituvchisisan."],
            ["<b>Vazifa</b>", "7-sinf uchun kasrlar mavzusida 5 ta masala tuz."],
            ["<b>Kontekst</b>", "O‘quvchilar oddiy kasrlarni biladi, aralash sonlarni hali o‘tmagan."],
            ["<b>Format</b>", "Jadval: masala, javob, qiyinligi (1–3)."],
            ["<b>Cheklov</b>", "Har bir masala 2 qatordan oshmasin."],
          ],
          ru: [
            ["<b>Роль</b>", "Ты опытный учитель математики."],
            ["<b>Задача</b>", "Составь 5 задач на дроби для 7 класса."],
            ["<b>Контекст</b>", "Ученики знают обыкновенные дроби, смешанные числа ещё не проходили."],
            ["<b>Формат</b>", "Таблица: задача, ответ, сложность (1–3)."],
            ["<b>Ограничение</b>", "Каждая задача не длиннее 2 строк."],
          ],
        },
        note: {
          uz: "Hammasini bitta xabarda yozing: qancha aniq bo‘lsa, javob shuncha foydali.",
          ru: "Пишите всё одним сообщением: чем точнее запрос, тем полезнее ответ.",
        },
      },
      {
        title: { uz: "Yomon va yaxshi so‘rov", ru: "Плохой и хороший запрос" },
        list: {
          uz: [
            "<span class='bad'>✗</span> «Insho yoz»",
            "<span class='good'>✓</span> «Ona tili darsi uchun «Mening shahrim» mavzusida 150 so‘zlik insho yoz: 3 xatboshi, oddiy so‘zlar, 6-sinf darajasi»",
            "<span class='bad'>✗</span> «Excel’ni tushuntir»",
            "<span class='good'>✓</span> «Excel’da SUM formulasini 3 ta misol bilan tushuntir, men endi boshlayapman»",
          ],
          ru: [
            "<span class='bad'>✗</span> «Напиши сочинение»",
            "<span class='good'>✓</span> «Напиши сочинение «Мой город» на 150 слов для урока русского языка: 3 абзаца, простые слова, уровень 6 класса»",
            "<span class='bad'>✗</span> «Объясни Excel»",
            "<span class='good'>✓</span> «Объясни формулу СУММ в Excel на 3 примерах, я только начинаю»",
          ],
        },
      },
      {
        title: { uz: "Suhbatni davom ettiring", ru: "Уточняйте в диалоге" },
        list: {
          uz: [
            "«Qisqaroq yoz, 5 gapda»",
            "«12 yoshli bolaga tushuntirgandek tushuntir»",
            "«Hayotiy misol bilan ko‘rsat»",
            "«Jadval qilib ber»",
            "«Xatolarimni top, lekin to‘g‘ri javobni aytma»",
            "«Menga 3 ta savol berib, tushunganimni tekshir»",
          ],
          ru: [
            "«Короче, в 5 предложениях»",
            "«Объясни, как ребёнку 12 лет»",
            "«Покажи на примере из жизни»",
            "«Сделай таблицей»",
            "«Найди мои ошибки, но не говори правильный ответ»",
            "«Задай мне 3 вопроса и проверь, понял ли я»",
          ],
        },
      },
      {
        title: { uz: "Javobni tekshiring", ru: "Проверяйте ответ" },
        list: {
          uz: [
            "AI ishonch bilan <b>xato</b> qilishi mumkin: bu «gallyutsinatsiya» deyiladi.",
            "Raqam, sana, ism va iqtiboslarni boshqa manbadan tekshiring.",
            "«Manbalarini ko‘rsat» deb so‘rang va havolani o‘zingiz oching.",
            "Muhim savolni boshqacha so‘zlar bilan qayta bering: javoblar mos kelishi kerak.",
          ],
          ru: [
            "ИИ может уверенно <b>ошибаться</b>: это называют «галлюцинацией».",
            "Числа, даты, имена и цитаты проверяйте по другому источнику.",
            "Попросите «Покажи источники» и откройте ссылку сами.",
            "Важный вопрос задайте другими словами: ответы должны совпасть.",
          ],
        },
      },
      {
        title: { uz: "Xavfsizlik", ru: "Безопасность" },
        list: {
          uz: [
            "AI’ga yozmang: parol, karta raqami, pasport ma’lumotlari, uy manzili.",
            "Boshqa odamlarning shaxsiy ma’lumotlari va suratlarini yuklamang.",
            "Ish yoki maktab hujjatlarini faqat ruxsat bilan yuklang.",
            "Rasm, video va ovoz soxta bo‘lishi mumkin (deepfake): pul yoki kod so‘rashsa, avval qo‘ng‘iroq qilib tekshiring.",
          ],
          ru: [
            "Не пишите ИИ: пароли, номер карты, паспортные данные, домашний адрес.",
            "Не загружайте личные данные и фото других людей.",
            "Рабочие и школьные документы загружайте только с разрешения.",
            "Фото, видео и голос могут быть поддельными (дипфейк): если просят деньги или код, сначала перезвоните и проверьте.",
          ],
        },
      },
      {
        title: { uz: "O‘qishda halol foydalaning", ru: "Честно в учёбе" },
        list: {
          uz: [
            "AI — yordamchi, sizning o‘rningizga o‘ylamaydi.",
            "Uy vazifasida: «Javobni aytma, qadam-baqadam yo‘l ko‘rsat».",
            "Tayyor matnni o‘zingiz qayta yozing va o‘qituvchiga AI’dan foydalanganingizni ayting.",
          ],
          ru: [
            "ИИ — помощник, думать за вас он не будет.",
            "Для домашки: «Не говори ответ, подскажи по шагам».",
            "Готовый текст перепишите своими словами и скажите учителю, что пользовались ИИ.",
          ],
        },
      },
    ],
  },

  {
    slug: "code",
    name: "Codov Code",
    title: { uz: "HTML, CSS va JavaScript", ru: "HTML, CSS и JavaScript" },
    sub: {
      uz: "Birinchi saytingiz uchun shpargalka: kerakli teglar, uslublar va kod",
      ru: "Шпаргалка для первого сайта: нужные теги, стили и код",
    },
    cards: [
      {
        title: { uz: "Sahifa skeleti", ru: "Каркас страницы" },
        code: {
          uz: `<!DOCTYPE html>
<html lang="uz">
<head>
  <meta charset="utf-8">
  <title>Mening saytim</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <h1>Salom!</h1>
  <script src="script.js"></script>
</body>
</html>`,
          ru: `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <title>Мой сайт</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <h1>Привет!</h1>
  <script src="script.js"></script>
</body>
</html>`,
        },
      },
      {
        title: { uz: "Asosiy teglar", ru: "Главные теги" },
        rows: {
          uz: [
            ["<code>h1</code> … <code>h6</code>", "sarlavhalar"],
            ["<code>p</code>", "xatboshi"],
            ["<code>a href=\"…\"</code>", "havola"],
            ["<code>img src=\"…\" alt=\"…\"</code>", "rasm"],
            ["<code>ul</code> / <code>ol</code> + <code>li</code>", "ro‘yxat"],
            ["<code>div</code>, <code>section</code>", "blok"],
            ["<code>button</code>", "tugma"],
            ["<code>input</code>", "forma maydoni"],
          ],
          ru: [
            ["<code>h1</code> … <code>h6</code>", "заголовки"],
            ["<code>p</code>", "абзац"],
            ["<code>a href=\"…\"</code>", "ссылка"],
            ["<code>img src=\"…\" alt=\"…\"</code>", "картинка"],
            ["<code>ul</code> / <code>ol</code> + <code>li</code>", "список"],
            ["<code>div</code>, <code>section</code>", "блок"],
            ["<code>button</code>", "кнопка"],
            ["<code>input</code>", "поле формы"],
          ],
        },
      },
      {
        title: { uz: "CSS selektorlar", ru: "Селекторы CSS" },
        code: {
          uz: `h1     { color: #D9502A; }  /* teg   */
.card  { padding: 16px; }   /* klass */
#menu  { display: none; }   /* id    */
a:hover { color: navy; }    /* holat */`,
          ru: `h1     { color: #D9502A; }  /* тег   */
.card  { padding: 16px; }   /* класс */
#menu  { display: none; }   /* id    */
a:hover { color: navy; }    /* состояние */`,
        },
        note: {
          uz: "Blok o‘lchami: <b>margin</b> → <b>border</b> → <b>padding</b> → mazmun.",
          ru: "Размер блока: <b>margin</b> → <b>border</b> → <b>padding</b> → содержимое.",
        },
      },
      {
        title: { uz: "Flexbox: qatorga terish", ru: "Flexbox: в ряд" },
        code: {
          uz: `.row {
  display: flex;
  justify-content: space-between; /* gorizontal */
  align-items: center;            /* vertikal   */
  gap: 12px;                      /* oraliq     */
}`,
          ru: `.row {
  display: flex;
  justify-content: space-between; /* по горизонтали */
  align-items: center;            /* по вертикали   */
  gap: 12px;                      /* отступ         */
}`,
        },
      },
      {
        title: { uz: "JavaScript asoslari", ru: "Основы JavaScript" },
        code: {
          uz: `let ism = "Ali";        // o‘zgaruvchi
const yosh = 14;        // o‘zgarmas
if (yosh >= 12) {
  console.log("Salom, " + ism);
}
function qosh(a, b) {
  return a + b;
}
for (let i = 1; i <= 3; i++) console.log(i);`,
          ru: `let name = "Ali";       // переменная
const age = 14;         // константа
if (age >= 12) {
  console.log("Привет, " + name);
}
function sum(a, b) {
  return a + b;
}
for (let i = 1; i <= 3; i++) console.log(i);`,
        },
      },
      {
        title: { uz: "Tugmani jonlantirish", ru: "Оживляем кнопку" },
        code: {
          uz: `const btn = document.querySelector("#btn");
btn.addEventListener("click", () => {
  btn.textContent = "Bosildi!";
});`,
          ru: `const btn = document.querySelector("#btn");
btn.addEventListener("click", () => {
  btn.textContent = "Нажато!";
});`,
        },
      },
      {
        wide: true,
        title: { uz: "Foydali tugmalar", ru: "Полезные клавиши" },
        rows: {
          uz: [
            ["<b>F12</b>", "DevTools: xatolar (Console) va sahifa tuzilishi (Elements)"],
            ["<b>Ctrl + S</b> · <b>Ctrl + /</b>", "saqlash · qatorni izohga aylantirish"],
            ["<b>Ctrl + Shift + R</b>", "sahifani keshsiz yangilash"],
          ],
          ru: [
            ["<b>F12</b>", "DevTools: ошибки (Console) и устройство страницы (Elements)"],
            ["<b>Ctrl + S</b> · <b>Ctrl + /</b>", "сохранить · закомментировать строку"],
            ["<b>Ctrl + Shift + R</b>", "обновить страницу без кеша"],
          ],
        },
      },
    ],
  },

  {
    slug: "kids",
    name: "Codov Kids",
    title: { uz: "Scratch va Roblox: birinchi o‘yin", ru: "Scratch и Roblox: первая игра" },
    sub: {
      uz: "Bola va ota-ona uchun shpargalka: bloklar, birinchi o‘yin, xavfsizlik",
      ru: "Шпаргалка для ребёнка и родителей: блоки, первая игра, безопасность",
    },
    cards: [
      {
        title: { uz: "Scratch bloklari", ru: "Блоки Scratch" },
        rows: {
          uz: [
            ["<i class='dot' style='background:#4C97FF'></i>Harakat", "yurish, burilish"],
            ["<i class='dot' style='background:#9966FF'></i>Ko‘rinish", "gapirish, kostyum"],
            ["<i class='dot' style='background:#CF63CF'></i>Tovush", "ovoz, musiqa"],
            ["<i class='dot' style='background:#FFBF00'></i>Hodisalar", "bayroq bosilganda"],
            ["<i class='dot' style='background:#FFAB19'></i>Boshqaruv", "takrorlash, agar"],
            ["<i class='dot' style='background:#5CB1D6'></i>Sezish", "tegsa, tugma bosilsa"],
            ["<i class='dot' style='background:#59C059'></i>Operatorlar", "+, −, tasodifiy son"],
            ["<i class='dot' style='background:#FF8C1A'></i>O‘zgaruvchilar", "ochko, hayot"],
          ],
          ru: [
            ["<i class='dot' style='background:#4C97FF'></i>Движение", "идти, повернуть"],
            ["<i class='dot' style='background:#9966FF'></i>Внешний вид", "сказать, костюм"],
            ["<i class='dot' style='background:#CF63CF'></i>Звук", "звуки, музыка"],
            ["<i class='dot' style='background:#FFBF00'></i>События", "когда щёлкнут по флагу"],
            ["<i class='dot' style='background:#FFAB19'></i>Управление", "повторять, если"],
            ["<i class='dot' style='background:#5CB1D6'></i>Сенсоры", "касается, нажата клавиша"],
            ["<i class='dot' style='background:#59C059'></i>Операторы", "+, −, случайное число"],
            ["<i class='dot' style='background:#FF8C1A'></i>Переменные", "очки, жизни"],
          ],
        },
        note: { uz: "Bepul, brauzerda: <b>scratch.mit.edu</b>", ru: "Бесплатно, в браузере: <b>scratch.mit.edu</b>" },
      },
      {
        title: { uz: "Birinchi o‘yin: 5 qadam", ru: "Первая игра за 5 шагов" },
        list: {
          uz: [
            "<b class='n'>1.</b> Qahramon (sprayt) va fon tanlang.",
            "<b class='n'>2.</b> «Bayroq bosilganda» + «abadiy takrorlash».",
            "<b class='n'>3.</b> Ichiga: «agar o‘ng strelka bosilsa → x ni 10 ga o‘zgartir», chapga −10.",
            "<b class='n'>4.</b> Yulduz qo‘shing: «agar qahramonga tegsa → ochko +1, tasodifiy joyga o‘t».",
            "<b class='n'>5.</b> «Ulashish» tugmasi: o‘yinni do‘stlarga ko‘rsating.",
          ],
          ru: [
            "<b class='n'>1.</b> Выберите героя (спрайт) и фон.",
            "<b class='n'>2.</b> «Когда щёлкнут по флагу» + «повторять всегда».",
            "<b class='n'>3.</b> Внутрь: «если нажата стрелка вправо → изменить x на 10», влево −10.",
            "<b class='n'>4.</b> Добавьте звезду: «если касается героя → очки +1, перейти на случайное положение».",
            "<b class='n'>5.</b> Кнопка «Поделиться»: покажите игру друзьям.",
          ],
        },
      },
      {
        title: { uz: "Dasturchi so‘zlari", ru: "Слова программиста" },
        rows: {
          uz: [
            ["<b>Sikl</b>", "bir ishni qayta-qayta takrorlash"],
            ["<b>Shart</b>", "«agar … unda …»: tanlash"],
            ["<b>Hodisa</b>", "nimadir bo‘lganda boshlanadi"],
            ["<b>O‘zgaruvchi</b>", "ochko yoki vaqt saqlanadigan «quti»"],
            ["<b>Xato (bag)</b>", "topib tuzatiladigan narsa, qo‘rqinchli emas"],
          ],
          ru: [
            ["<b>Цикл</b>", "повторять действие снова и снова"],
            ["<b>Условие</b>", "«если … то …»: выбор"],
            ["<b>Событие</b>", "запускает код, когда что-то случилось"],
            ["<b>Переменная</b>", "«коробка» для очков или времени"],
            ["<b>Баг</b>", "ошибка, которую находят и чинят, это не страшно"],
          ],
        },
      },
      {
        title: { uz: "Roblox: birinchi skript (Lua)", ru: "Roblox: первый скрипт (Lua)" },
        code: {
          uz: `local part = script.Parent
-- blokka tegilganda rangi o‘zgaradi
part.Touched:Connect(function(hit)
  part.BrickColor = BrickColor.random()
end)`,
          ru: `local part = script.Parent
-- при касании блок меняет цвет
part.Touched:Connect(function(hit)
  part.BrickColor = BrickColor.random()
end)`,
        },
        note: {
          uz: "Roblox Studio’da: Part → «+» → Script.",
          ru: "В Roblox Studio: Part → «+» → Script.",
        },
      },
      {
        title: { uz: "Ota-onalarga", ru: "Родителям" },
        list: {
          uz: [
            "O‘yin o‘ynashdan ko‘ra o‘yin <b>yaratish</b>: kuniga 30–60 daqiqa yetarli.",
            "«Nima qilding? Ko‘rsat-chi» deb so‘rang: tushuntirgan bola yaxshiroq o‘rganadi.",
            "Xatoni birga qidiring, tayyor javob bermang.",
            "Tayyor o‘yinni oilaviy chatga yuboring: maqtov eng yaxshi motivatsiya.",
          ],
          ru: [
            "Не играть, а <b>создавать</b> игры: 30–60 минут в день достаточно.",
            "Спросите «Что ты сделал? Покажи»: объясняя, ребёнок учится лучше.",
            "Ищите ошибку вместе, не давайте готовый ответ.",
            "Отправьте готовую игру в семейный чат: похвала — лучшая мотивация.",
          ],
        },
      },
      {
        title: { uz: "Internetda xavfsizlik", ru: "Безопасность в интернете" },
        list: {
          uz: [
            "Profilga haqiqiy ism, maktab, manzil va telefon yozilmaydi.",
            "Notanish odam bilan shaxsiy chatga o‘tilmaydi, sovg‘a va «bepul Robux»ga ishonilmaydi.",
            "Roblox sozlamalarida ota-ona nazoratini (Parental Controls) yoqing.",
            "Parol faqat ota-onaga aytiladi.",
          ],
          ru: [
            "В профиле — без настоящего имени, школы, адреса и телефона.",
            "С незнакомыми — не в личку; «бесплатным Robux» и подаркам не верить.",
            "Включите родительский контроль (Parental Controls) в настройках Roblox.",
            "Пароль знают только родители.",
          ],
        },
      },
    ],
  },

  {
    slug: "office",
    name: "Codov Office",
    title: { uz: "Word, Excel, PowerPoint", ru: "Word, Excel, PowerPoint" },
    sub: {
      uz: "Kompyuterda tez ishlash uchun shpargalka: tugmalar, formulalar, qoidalar",
      ru: "Шпаргалка для быстрой работы за компьютером: клавиши, формулы, правила",
    },
    cards: [
      {
        title: { uz: "Hamma joyda ishlaydi", ru: "Работает везде" },
        rows: {
          uz: [
            ["<b>Ctrl + C / X / V</b>", "nusxa / kesish / qo‘yish"],
            ["<b>Ctrl + Z / Y</b>", "bekor qilish / qaytarish"],
            ["<b>Ctrl + S</b>", "saqlash"],
            ["<b>Ctrl + F</b>", "qidirish"],
            ["<b>Ctrl + A</b>", "hammasini belgilash"],
            ["<b>Ctrl + P</b>", "chop etish"],
            ["<b>Alt + Tab</b>", "oynalar orasida o‘tish"],
            ["<b>Win + Shift + S</b>", "ekran surati"],
          ],
          ru: [
            ["<b>Ctrl + C / X / V</b>", "копировать / вырезать / вставить"],
            ["<b>Ctrl + Z / Y</b>", "отменить / вернуть"],
            ["<b>Ctrl + S</b>", "сохранить"],
            ["<b>Ctrl + F</b>", "найти"],
            ["<b>Ctrl + A</b>", "выделить всё"],
            ["<b>Ctrl + P</b>", "печать"],
            ["<b>Alt + Tab</b>", "переключить окно"],
            ["<b>Win + Shift + S</b>", "снимок экрана"],
          ],
        },
        note: { uz: "Mac’da Ctrl o‘rniga Cmd.", ru: "На Mac вместо Ctrl — Cmd." },
      },
      {
        title: { uz: "Word", ru: "Word" },
        rows: {
          uz: [
            ["<b>Ctrl + B / I / U</b>", "qalin / kursiv / tagiga chiziq"],
            ["<b>Ctrl + L / E / R</b>", "chapga / markazga / o‘ngga"],
            ["<b>Ctrl + Enter</b>", "yangi sahifa"],
            ["<b>Shift + F3</b>", "katta-kichik harf"],
            ["<b>Sarlavha 1, 2</b>", "uslublari → avtomatik mundarija (Ссылки / References)"],
          ],
          ru: [
            ["<b>Ctrl + B / I / U</b>", "жирный / курсив / подчёркнутый"],
            ["<b>Ctrl + L / E / R</b>", "влево / по центру / вправо"],
            ["<b>Ctrl + Enter</b>", "новая страница"],
            ["<b>Shift + F3</b>", "регистр букв"],
            ["<b>Заголовок 1, 2</b>", "стили → автоматическое оглавление (Ссылки)"],
          ],
        },
      },
      {
        title: { uz: "Excel formulalari", ru: "Формулы Excel" },
        rows: {
          uz: [
            ["<code>=SUM(B2:B10)</code>", "yig‘indi"],
            ["<code>=AVERAGE(B2:B10)</code>", "o‘rtacha"],
            ["<code>=MAX(B2:B10)</code>", "eng kattasi (MIN — eng kichigi)"],
            ["<code>=IF(B2>=60;\"ha\";\"yo‘q\")</code>", "shartga qarab javob"],
            ["<code>=COUNTIF(C2:C30;5)</code>", "nechta «5» bor"],
            ["<code>=VLOOKUP(A2;Narx!A:B;2;0)</code>", "boshqa jadvaldan qiymat"],
          ],
          ru: [
            ["<code>=СУММ(B2:B10)</code>", "сумма"],
            ["<code>=СРЗНАЧ(B2:B10)</code>", "среднее"],
            ["<code>=МАКС(B2:B10)</code>", "наибольшее (МИН — наименьшее)"],
            ["<code>=ЕСЛИ(B2>=60;\"да\";\"нет\")</code>", "ответ по условию"],
            ["<code>=СЧЁТЕСЛИ(C2:C30;5)</code>", "сколько пятёрок"],
            ["<code>=ВПР(A2;Цены!A:B;2;0)</code>", "значение из другой таблицы"],
          ],
        },
        note: {
          uz: "Ruscha Excel’da: СУММ, СРЗНАЧ, МАКС, ЕСЛИ, СЧЁТЕСЛИ, ВПР. Ajratgich — <b>;</b> (ba’zan <b>,</b>).",
          ru: "В английском Excel: SUM, AVERAGE, MAX, IF, COUNTIF, VLOOKUP. Разделитель — <b>;</b> (иногда <b>,</b>).",
        },
      },
      {
        title: { uz: "Excel hiylalari", ru: "Приёмы Excel" },
        rows: {
          uz: [
            ["<b>F4</b>", "<code>$A$1</code>: nusxalaganda o‘zgarmaydigan havola"],
            ["<b>Alt + =</b>", "avtoyig‘indi"],
            ["<b>Ctrl + T</b>", "oddiy diapazonni jadvalga aylantirish"],
            ["<b>Ctrl + Shift + L</b>", "filtr"],
            ["<b>Ctrl + ;</b>", "bugungi sana"],
            ["<b>Ikki marta bosish</b>", "katak burchagida: formulani pastga cho‘zish"],
          ],
          ru: [
            ["<b>F4</b>", "<code>$A$1</code>: ссылка не меняется при копировании"],
            ["<b>Alt + =</b>", "автосумма"],
            ["<b>Ctrl + T</b>", "превратить диапазон в таблицу"],
            ["<b>Ctrl + Shift + L</b>", "фильтр"],
            ["<b>Ctrl + ;</b>", "сегодняшняя дата"],
            ["<b>Двойной щелчок</b>", "по углу ячейки: протянуть формулу вниз"],
          ],
        },
      },
      {
        title: { uz: "PowerPoint", ru: "PowerPoint" },
        list: {
          uz: [
            "Bir slayd — bir fikr; 6 qatordan ko‘p matn yozmang.",
            "Shrift 24 pt dan kichik emas, fon va matn rangi keskin farq qilsin.",
            "<b>F5</b> — boshidan ko‘rsatish, <b>Shift + F5</b> — joriy slayddan.",
            "Namoyishda <b>B</b> — qora ekran, yana bosing — qaytish.",
          ],
          ru: [
            "Один слайд — одна мысль; не больше 6 строк текста.",
            "Шрифт не меньше 24 pt, фон и текст — контрастные.",
            "<b>F5</b> — показ с начала, <b>Shift + F5</b> — с текущего слайда.",
            "Во время показа <b>B</b> — чёрный экран, ещё раз — обратно.",
          ],
        },
      },
      {
        title: { uz: "Ko‘r usulda tez yozish", ru: "Слепая печать" },
        list: {
          uz: [
            "Barmoqlar asosiy qatorda: chap — <b>A&nbsp;S&nbsp;D&nbsp;F</b>, o‘ng — <b>J&nbsp;K&nbsp;L&nbsp;;</b>",
            "F va J dagi bo‘rtiqlar — klaviaturaga qaramasdan topish uchun.",
            "Avval to‘g‘rilik, keyin tezlik.",
            "Kuniga 10–15 daqiqa mashq bir soatlik mashqdan foydaliroq.",
          ],
          ru: [
            "Пальцы на основном ряду: левая — <b>Ф&nbsp;Ы&nbsp;В&nbsp;А</b>, правая — <b>О&nbsp;Л&nbsp;Д&nbsp;Ж</b>.",
            "Выступы на А и О (F и J) — чтобы находить их не глядя.",
            "Сначала точность, потом скорость.",
            "10–15 минут каждый день полезнее, чем час раз в неделю.",
          ],
        },
      },
    ],
  },
];

/** The part of every sheet under the cards: the trial lesson and where to follow us. */
export const FOOTER = {
  cta: { uz: "Birinchi sinov darsi <b>bepul</b>", ru: "Первый пробный урок <b>бесплатно</b>" },
  ctaText: {
    uz: "Yakkama-yakka, onlayn, 60 daqiqa.",
    ru: "Один на один, онлайн, 60 минут.",
  },
  trialLabel: { uz: "Sinov darsiga yozilish", ru: "Записаться на пробный" },
  channelLabel: { uz: "Telegram kanal", ru: "Telegram-канал" },
  instagramLabel: { uz: "Instagram", ru: "Instagram" },
  tag: { uz: "shpargalka", ru: "шпаргалка" },
};
