import type { DirectionSlug, Text } from "./directions";

// The owner's own materials for the public site: the teacher, student works and reviews.
// Only real data goes here. An empty list hides its block completely — no placeholders.
// Pictures go to public/showcase/ (compressed .webp or .jpg, about 1200 px wide).

export type Teacher = {
  name: string;
  /** e.g. "/showcase/teacher.webp"; without a photo the block shows the initials */
  photo: string;
  text: Text;
  /** Big numbers under the text; a number like "500+" counts up when it comes into view */
  facts: { value: string; label: Text }[];
};

export type StudentWork = {
  /** Screenshot of the work, e.g. "/showcase/works/aziza-game.webp" */
  image?: string;
  /** A work from the platform (student-works.ts): shown alive in a sandbox instead of a screenshot */
  code?: { html: string; css: string; js: string };
  /** Its page in the student's open portfolio */
  href?: string;
  title: Text;
  /** First name only, with the student's (or parent's) consent */
  student: string;
  age?: number;
  direction: DirectionSlug;
  /** Public link to the published work */
  url?: string;
  /** Shown on the home page (the best three) */
  home?: boolean;
};

export type Review = {
  name: string;
  /** Who they are: «Ota-ona», «O‘quvchi, 15 yosh»… */
  who: Text;
  text: Text;
  direction: DirectionSlug;
  /** Screenshot of the original message or a video file in public/showcase */
  image?: string;
  video?: string;
  home?: boolean;
};

export const TEACHER: Teacher | null = {
  name: "Ozodbek Sokhibjonov",
  photo: "",
  text: {
    uz: "Deyarli 3 yildan beri dars beradi, 2022 yildan IT sohasida. 500 dan ortiq o‘quvchiga dasturlashni o‘rgatgan va 100 dan ortiq loyiha yaratgan, jumladan o‘quv markazlari uchun CRM.",
    ru: "Преподаёт почти 3 года, в IT с 2022 года. Научил программированию более 500 учеников и сделал более 100 проектов, среди них CRM для учебных центров.",
  },
  facts: [
    { value: "500+", label: { uz: "o‘quvchi", ru: "учеников" } },
    { value: "100+", label: { uz: "loyiha, jumladan CRM", ru: "проектов, среди них CRM" } },
    { value: "≈3", label: { uz: "yil dars beradi", ru: "года преподаёт" } },
    { value: "2022", label: { uz: "yildan IT sohasida", ru: "год прихода в IT" } },
  ],
};

export const WORKS: StudentWork[] = [];

export const REVIEWS: Review[] = [];

/** Platform screenshots for the four tabs on the home page (children's names hidden); empty = text only */
export const PLATFORM_SHOTS: Record<"student" | "parent" | "teacher" | "codic", string> = {
  student: "",
  parent: "",
  teacher: "",
  codic: "",
};

/** Screenshot of the parent's cabinet for the «Ota-onalarga» block on the Kids page */
export const PARENT_SHOT = "";

export function worksFor(direction?: DirectionSlug) {
  return direction ? WORKS.filter((w) => w.direction === direction) : WORKS.filter((w) => w.home).slice(0, 3);
}

export function reviewsFor(direction?: DirectionSlug) {
  return direction ? REVIEWS.filter((r) => r.direction === direction) : REVIEWS.filter((r) => r.home).slice(0, 3);
}
