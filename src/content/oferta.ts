// The public offer (oferta), task 11 of the landing spec. Paste the text between the backticks: Uzbek in `uz`,
// Russian in `ru`. While a language is empty, its page (/oferta, /ru/oferta) answers 404 and nothing links to it.
//
// How the text is laid out:
//   - a blank line starts a new paragraph;
//   - a line starting with "# " is the page title (optional, otherwise «Ommaviy oferta» / «Публичная оферта»);
//   - a line starting with "## " is a section heading (e.g. "## 1. Umumiy qoidalar");
//   - lines starting with "- " are a list.
// One thing to replace in the text: the backtick character ` (use ' instead).
//
// After the text is in: set OFERTA_UPDATED, then add the links (footer, the trial form) and the sitemap entry —
// see docs/operations.md, «Public offer».

/** Shown under the title, e.g. "2027-01-15". */
export const OFERTA_UPDATED = "2026-12-11";

export const OFERTA_TEXT = {
  uz: String.raw`
# Foydalanish shartlari

Ushbu shartlar codov.uz sayti, codov o‘quv platformasi (kabinetlar) va codov Telegram-botidan foydalanish qoidalarini belgilaydi. Saytda «Davom etish» tugmasini bosib ariza yuborganingizda, ro‘yxatdan o‘tganingizda yoki platformaga kirganingizda siz ushbu shartlarni va maxfiylik siyosatini qabul qilasiz.

## 1. Xizmatlar

- codov — jonli o‘qituvchi bilan onlayn dasturlash va IT kurslari: Codov Kids, Codov Code, Codov AI va Codov Office yo‘nalishlari.
- Darslar Google Meet’da guruhda yoki individual o‘tadi. Darslar, topshiriqlar, ularni tekshirish, baholar va natijalar codov platformasida.
- Platformada Codic — sun’iy intellekt yordamchisi bor. Ota-onalar o‘z kabinetida farzandining natijalarini ko‘radi.

## 2. Bepul sinov darsi

- Sinov darsi bepul, onlayn, guruhda, o‘qituvchi bilan, taxminan 60 daqiqa davom etadi.
- Ariza yuborganingizdan keyin administrator dars vaqtini kelishish uchun siz ko‘rsatgan raqamga qo‘ng‘iroq qiladi yoki Telegram’da yozadi.
- Sinov darsi sizni hech narsaga majburlamaydi: undan keyin o‘qishni davom ettirish yoki yo‘qligini o‘zingiz hal qilasiz.
- Farzand uchun arizani ota-ona yoki qonuniy vakil yuboradi.

## 3. Pullik o‘qish

- Kurs narxi, dars jadvali va to‘lov tartibi o‘qish boshlanishidan oldin administrator bilan kelishiladi.
- Pullik darslarga kirish to‘lovdan keyin ochiladi.
- To‘lovni qaytarish va darslarni ko‘chirish shartlari to‘lovdan oldin aytiladi va o‘sha kelishuv bo‘yicha amalga oshiriladi.
- Dars biz tomondan bo‘lmasa (o‘qituvchi kasal bo‘lsa va hokazo), u boshqa vaqtga ko‘chiriladi.

## 4. Akkaunt

- Platformaga telefon raqami (login) va parol bilan kirasiz. Parolni boshqalarga bermang: akkauntingizdagi harakatlar uchun o‘zingiz javob berasiz.
- O‘quvchi akkauntini o‘qituvchi ota-ona bilan kelishib ochishi mumkin. 18 yoshga to‘lmaganlar ota-ona yoki qonuniy vakil roziligi bilan o‘qiydi.
- Shartlar buzilsa, akkauntni vaqtincha yoki butunlay yopishimiz mumkin.

## 5. Foydalanish qoidalari

- Akkauntingizni boshqa odamga bermang va kurs materiallarini (darslar, topshiriqlar, videolar) tarqatmang yoki sotmang.
- Guruh chatida va darslarda boshqa o‘quvchilar va o‘qituvchiga hurmat bilan munosabatda bo‘ling.
- Platformani buzishga, boshqalarning akkauntiga kirishga yoki uning ishlashiga xalaqit berishga urinmang.
- Topshiriqlarni o‘zingiz bajaring. Codic va boshqa yordamchilardan o‘rganish uchun foydalanish mumkin, lekin tayyor ishni ko‘chirib topshirish mumkin emas.

## 6. Mualliflik huquqi

- Kurs materiallari, platforma va dizayn codov’ga tegishli. Ularni faqat o‘zingiz o‘qish uchun ishlatasiz.
- O‘quvchi yozgan kod o‘quvchiniki. Ochiq portfolio va saytdagi ishlar faqat ota-ona roziligi bilan ko‘rsatiladi va istalgan vaqtda yopiladi.

## 7. Javobgarlik

- Platforma va darslar uzluksiz ishlashi uchun harakat qilamiz, lekin internet-provayder, Google Meet, Telegram va boshqa xizmatlardagi uzilishlar uchun javob bermaymiz. Nosozlik bo‘lsa, uni imkon qadar tez tuzatamiz.
- Codic javoblari xato bo‘lishi mumkin. Ishni baholashda o‘qituvchining fikri asosiy hisoblanadi.

## 8. Shaxsiy ma’lumotlar

Shaxsiy ma’lumotlarni maxfiylik siyosatiga muvofiq qayta ishlaymiz: codov.uz/maxfiylik.

## 9. O‘zgarishlar

Shartlarni o‘zgartirishimiz mumkin. Yangi tahrir shu sahifada sanasi bilan e’lon qilinadi va e’lon qilingan kundan kuchga kiradi.

## 10. Aloqa

Savollar bo‘yicha Telegram’da yozing: @codov_admin. Instagram: @codovv.
`,
  ru: String.raw`
# Условия использования

Эти условия определяют правила пользования сайтом codov.uz, учебной платформой codov (кабинетами) и Telegram-ботом codov. Отправляя заявку кнопкой «Продолжить», регистрируясь или входя на платформу, вы принимаете эти условия и политику конфиденциальности.

## 1. Услуги

- codov — онлайн-курсы программирования и IT с живым преподавателем: направления Codov Kids, Codov Code, Codov AI и Codov Office.
- Уроки проходят в Google Meet, в группе или индивидуально. Уроки, задания, их проверка, оценки и результаты — на платформе codov.
- На платформе есть Codic — помощник на основе искусственного интеллекта. Родители видят результаты ребёнка в своём кабинете.

## 2. Бесплатный пробный урок

- Пробный урок бесплатный, онлайн, в группе, с преподавателем, около 60 минут.
- После заявки администратор позвонит на указанный номер или напишет в Telegram, чтобы согласовать время.
- Пробный урок ни к чему не обязывает: продолжать ли обучение, решаете вы.
- Заявку за ребёнка отправляет родитель или законный представитель.

## 3. Платное обучение

- Стоимость курса, расписание и порядок оплаты согласуются с администратором до начала обучения.
- Доступ к платным урокам открывается после оплаты.
- Условия возврата оплаты и переноса уроков сообщаются до оплаты и выполняются по этой договорённости.
- Если урок не состоялся по нашей причине (болезнь преподавателя и т. п.), он переносится на другое время.

## 4. Аккаунт

- На платформу вы входите по номеру телефона (логин) и паролю. Не передавайте пароль другим: за действия в аккаунте отвечаете вы.
- Аккаунт ученика может открыть преподаватель по договорённости с родителем. Ученики младше 18 лет учатся с согласия родителя или законного представителя.
- При нарушении условий мы можем временно или полностью закрыть аккаунт.

## 5. Правила пользования

- Не передавайте свой аккаунт другому человеку и не распространяйте и не продавайте материалы курсов (уроки, задания, видео).
- Уважительно относитесь к другим ученикам и преподавателю в групповом чате и на уроках.
- Не пытайтесь взломать платформу, войти в чужой аккаунт или мешать её работе.
- Выполняйте задания сами. Codic и другими помощниками можно пользоваться, чтобы учиться, но сдавать списанную готовую работу нельзя.

## 6. Авторские права

- Материалы курсов, платформа и дизайн принадлежат codov. Вы используете их только для собственного обучения.
- Код, написанный учеником, принадлежит ученику. Открытое портфолио и работы на сайте показываются только с согласия родителя и закрываются в любой момент.

## 7. Ответственность

- Мы стараемся, чтобы платформа и уроки работали без перерывов, но не отвечаем за сбои у интернет-провайдера, Google Meet, Telegram и других сервисов. При неполадке мы устраняем её как можно быстрее.
- Ответы Codic могут быть неточными. При оценке работы решающим считается мнение преподавателя.

## 8. Персональные данные

Персональные данные мы обрабатываем по политике конфиденциальности: codov.uz/maxfiylik.

## 9. Изменения

Мы можем менять условия. Новая редакция публикуется на этой странице с датой и действует со дня публикации.

## 10. Контакты

По вопросам пишите в Telegram: @codov_admin. Instagram: @codovv.
`,
};
