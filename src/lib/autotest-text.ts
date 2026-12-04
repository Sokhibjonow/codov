import { format, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import type { AutotestResult, AutotestRule } from "./autotests";

const FILE_NAMES = { html: "index.html", css: "style.css", js: "script.js" };

/** Human-readable description of a rule, shown to students and the teacher (and given to the AI). */
export function describeRule(t: Dictionary, rule: AutotestRule) {
  const d = t.autotests.describe;
  switch (rule.type) {
    case "exists":
      return rule.min > 1 ? format(d.existsMin, { selector: rule.selector, min: rule.min }) : format(d.exists, { selector: rule.selector });
    case "count":
      return format(d.count, { selector: rule.selector, count: rule.count });
    case "text":
      return format(d.text, { selector: rule.selector, text: rule.text });
    case "attribute":
      return rule.value
        ? format(d.attributeValue, { selector: rule.selector, attribute: rule.attribute, value: rule.value })
        : format(d.attribute, { selector: rule.selector, attribute: rule.attribute });
    case "style":
      return format(d.style, { selector: rule.selector, property: rule.property, value: rule.value });
    case "click":
      return format(d.click, { selector: rule.selector, target: rule.target, text: rule.text });
    case "input":
      return format(d.input, { selector: rule.selector, value: rule.value, button: rule.button, target: rule.target, text: rule.text });
    case "console":
      return format(d.console, { text: rule.text });
    case "noErrors":
      return d.noErrors;
    case "code":
      return format(d.code, { file: FILE_NAMES[rule.file], pattern: rule.pattern });
  }
}

export function describeFailure(t: Dictionary, result: AutotestResult) {
  const f = t.autotests.failure;
  const parts: string[] = [];
  if (result.reason && result.reason !== "mismatch") parts.push(f[result.reason]);
  // "Not found · Now: 0" says the same thing twice
  if (result.actual && result.reason !== "notFound") parts.push(format(f.actual, { actual: result.actual }));
  return parts.join(" · ");
}

// ───────────── Plain words for students ─────────────

type Words = Record<string, { uz: string; ru: string }>;

/** CSS properties in everyday words; {v} is the expected value */
const PROPERTY: Words = {
  "background-color": { uz: "fon rangi — {v}", ru: "цвет фона — {v}" },
  color: { uz: "matn rangi — {v}", ru: "цвет текста — {v}" },
  height: { uz: "balandligi — {v}", ru: "высота — {v}" },
  width: { uz: "kengligi — {v}", ru: "ширина — {v}" },
  "max-height": { uz: "eng katta balandligi — {v}", ru: "максимальная высота — {v}" },
  "font-size": { uz: "harf o‘lchami — {v}", ru: "размер шрифта — {v}" },
  "font-weight": { uz: "harf qalinligi — {v}", ru: "толщина шрифта — {v}" },
  "line-height": { uz: "qatorlar oralig‘i — {v}", ru: "межстрочный интервал — {v}" },
  "letter-spacing": { uz: "harflar oralig‘i — {v}", ru: "расстояние между буквами — {v}" },
  "text-indent": { uz: "birinchi qator chekinishi — {v}", ru: "отступ первой строки — {v}" },
  "padding-top": { uz: "ichki chekinish (yuqoridan) — {v}", ru: "внутренний отступ сверху — {v}" },
  "padding-left": { uz: "ichki chekinish (chapdan) — {v}", ru: "внутренний отступ слева — {v}" },
  "margin-bottom": { uz: "tashqi chekinish (pastdan) — {v}", ru: "внешний отступ снизу — {v}" },
  "margin-left": { uz: "tashqi chekinish (chapdan) — {v}", ru: "внешний отступ слева — {v}" },
  "border-top-left-radius": { uz: "burchaklari yumaloq — {v}", ru: "скругление углов — {v}" },
  "border-top-style": { uz: "ramka turi — {v}", ru: "тип рамки — {v}" },
  "border-left-style": { uz: "chap ramka turi — {v}", ru: "тип левой рамки — {v}" },
  "border-bottom-style": { uz: "pastki chiziq turi — {v}", ru: "тип нижней линии — {v}" },
  "border-top-color": { uz: "ramka rangi — {v}", ru: "цвет рамки — {v}" },
  "border-bottom-color": { uz: "pastki chiziq rangi — {v}", ru: "цвет нижней линии — {v}" },
  "column-gap": { uz: "ustunlar oralig‘i — {v}", ru: "расстояние между колонками — {v}" },
  "row-gap": { uz: "qatorlar oralig‘i — {v}", ru: "расстояние между рядами — {v}" },
  "flex-grow": { uz: "bo‘sh joyni egallash ulushi (flex-grow) — {v}", ru: "доля свободного места (flex-grow) — {v}" },
  float: { uz: "yon tomonga suriladi (float) — {v}", ru: "прижат к краю (float) — {v}" },
  clear: { uz: "suzuvchi bloklardan keyin turadi (clear) — {v}", ru: "встаёт после плавающих блоков (clear) — {v}" },
  top: { uz: "yuqoridan masofa — {v}", ru: "расстояние сверху — {v}" },
  bottom: { uz: "pastdan masofa — {v}", ru: "расстояние снизу — {v}" },
  left: { uz: "chapdan masofa — {v}", ru: "расстояние слева — {v}" },
  right: { uz: "o‘ngdan masofa — {v}", ru: "расстояние справа — {v}" },
  "z-index": { uz: "qatlam tartibi (z-index) — {v}", ru: "слой (z-index) — {v}" },
  opacity: { uz: "shaffofligi — {v}", ru: "прозрачность — {v}" },
  "animation-name": { uz: "«{v}» animatsiyasi ulangan", ru: "подключена анимация «{v}»" },
  "animation-duration": { uz: "animatsiya davomiyligi — {v}", ru: "длительность анимации — {v}" },
  "animation-delay": { uz: "animatsiya kechikishi — {v}", ru: "задержка анимации — {v}" },
  "animation-iteration-count": { uz: "animatsiya necha marta takrorlanadi — {v}", ru: "сколько раз повторяется анимация — {v}" },
  "animation-fill-mode": { uz: "animatsiya oxirida holat (fill-mode) — {v}", ru: "состояние после анимации (fill-mode) — {v}" },
  "animation-timing-function": { uz: "animatsiya tezlik egri chizig‘i — {v}", ru: "плавность анимации — {v}" },
  "animation-direction": { uz: "animatsiya yo‘nalishi — {v}", ru: "направление анимации — {v}" },
  "transition-duration": { uz: "o‘zgarish davomiyligi (transition) — {v}", ru: "длительность перехода (transition) — {v}" },
  "background-size": { uz: "fon rasmi o‘lchami — {v}", ru: "размер фоновой картинки — {v}" },
  "background-repeat": { uz: "fon rasmi takrorlanishi — {v}", ru: "повтор фоновой картинки — {v}" },
};

/** Some property + value pairs read better as a whole sentence */
const PROPERTY_VALUE: Words = {
  "display: flex": { uz: "ichidagi elementlar bir qatorda (display: flex)", ru: "элементы внутри стоят в ряд (display: flex)" },
  "display: grid": { uz: "setka qilib joylangan (display: grid)", ru: "раскладка сеткой (display: grid)" },
  "display: none": { uz: "ko‘rinmaydi (display: none)", ru: "скрыт (display: none)" },
  "display: block": { uz: "alohida qatorda turadi (display: block)", ru: "занимает отдельную строку (display: block)" },
  "position: absolute": { uz: "ota blok ichida erkin joylashgan (absolute)", ru: "свободно расположен внутри родителя (absolute)" },
  "position: relative": { uz: "ichidagilar uchun tayanch (relative)", ru: "опора для вложенных блоков (relative)" },
  "position: fixed": { uz: "ekranga mahkamlangan (fixed)", ru: "закреплён на экране (fixed)" },
  "text-align: center": { uz: "matn o‘rtada", ru: "текст по центру" },
  "text-align: right": { uz: "matn o‘ng tomonda", ru: "текст справа" },
  "text-align: justify": { uz: "matn ikki chetga tekislangan", ru: "текст по ширине" },
  "flex-direction: column": { uz: "elementlar ustma-ust (column)", ru: "элементы друг под другом (column)" },
  "justify-content: space-between": { uz: "elementlar chetlarga tarqalgan (space-between)", ru: "элементы разнесены по краям (space-between)" },
  "justify-content: center": { uz: "elementlar o‘rtada (justify-content: center)", ru: "элементы по центру (justify-content: center)" },
  "align-items: center": { uz: "elementlar balandlik bo‘yicha o‘rtada", ru: "элементы выровнены по центру по высоте" },
  "overflow: hidden": { uz: "chetdan chiqqan qismi yashirin (overflow: hidden)", ru: "лишнее обрезано (overflow: hidden)" },
  "font-style: italic": { uz: "matn qiya (italic)", ru: "текст курсивом (italic)" },
  "text-decoration-line: underline": { uz: "matn tagiga chizilgan", ru: "текст подчёркнут" },
  "text-decoration-line: line-through": { uz: "matn ustidan chizilgan", ru: "текст зачёркнут" },
  "text-decoration-line: none": { uz: "tagiga chiziq yo‘q", ru: "без подчёркивания" },
  "border-collapse: collapse": { uz: "jadval chiziqlari bitta bo‘lib qo‘shilgan", ru: "линии таблицы слиты в одну" },
  "object-fit: cover": { uz: "rasm blokni to‘liq qoplaydi (cover)", ru: "картинка заполняет блок целиком (cover)" },
  "cursor: pointer": { uz: "ustiga borganda «qo‘l» kursori", ru: "курсор-«рука» при наведении" },
  "text-transform: uppercase": { uz: "matn katta harflarda", ru: "текст заглавными буквами" },
  "box-sizing: border-box": { uz: "o‘lcham ramka bilan birga hisoblanadi (border-box)", ru: "размер считается вместе с рамкой (border-box)" },
};

const PLAIN: Record<Locale, Record<"style" | "code" | "count" | "existsOne", string>> = {
  uz: {
    style: "{selector}: {what}",
    code: "{file} faylida «{pattern}» ishlatilgan",
    count: "{selector}: aynan {count} ta",
    existsOne: "Sahifada {selector} bor",
  },
  ru: {
    style: "{selector}: {what}",
    code: "В {file} использовано «{pattern}»",
    count: "{selector}: ровно {count}",
    existsOne: "На странице есть {selector}",
  },
};

/**
 * What a check means for a student: the teacher's own words when the rule has them, otherwise a sentence
 * built from the rule. `tech` is the exact rule, shown small under the words for the curious.
 */
export function plainRule(t: Dictionary, rule: AutotestRule, locale: Locale): { text: string; tech: string | null } {
  const own = rule.label?.[locale]?.trim() || rule.label?.uz?.trim() || rule.label?.ru?.trim();
  if (own) return { text: own, tech: describeRule(t, rule) };
  const words = PLAIN[locale];
  switch (rule.type) {
    case "style": {
      const value = rule.value.trim();
      const pair = PROPERTY_VALUE[`${rule.property}: ${value}`]?.[locale];
      const prop = PROPERTY[rule.property]?.[locale];
      if (!pair && !prop) break;
      return { text: format(words.style, { selector: rule.selector, what: pair ?? prop!.replace("{v}", value) }), tech: null };
    }
    case "code":
      return { text: format(words.code, { file: FILE_NAMES[rule.file], pattern: rule.pattern }), tech: null };
    case "count":
      return { text: format(words.count, { selector: rule.selector, count: rule.count }), tech: null };
    case "exists":
      if (rule.min <= 1) return { text: format(words.existsOne, { selector: rule.selector }), tech: null };
      break;
  }
  return { text: describeRule(t, rule), tech: null };
}
