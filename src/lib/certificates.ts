import crypto from "node:crypto";
import QRCode from "qrcode";
import { prisma } from "./db";
import { studentCourseWhere } from "./learning";
import { notify } from "./notifications";
import { fullName } from "./users";

// Course certificates: a student gets one automatically once the teacher has accepted every published task of
// a course (their latest attempt of each). Issued when a review accepts the last task; the progress page also
// catches up on courses finished before certificates existed.

// No 0/O/1/I: the code is read and typed by people
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () => Array.from(crypto.randomBytes(8), (b) => ALPHABET[b % ALPHABET.length]).join("");

/** The course is finished when it has published tasks and the student's latest attempt of each is accepted. */
async function finishedCourses(userId: string, courseIds: string[]) {
  if (courseIds.length === 0) return [];
  const assignments = await prisma.assignment.findMany({
    where: { isPublished: true, lesson: { isPublished: true, module: { courseId: { in: courseIds } } } },
    select: {
      id: true,
      lesson: { select: { id: true, module: { select: { courseId: true } } } },
      submissions: { where: { studentId: userId }, orderBy: { attempt: "desc" }, take: 1, select: { status: true } },
    },
  });
  const byCourse = new Map<string, { done: boolean; lessons: Set<string> }>();
  for (const a of assignments) {
    const courseId = a.lesson.module.courseId;
    const c = byCourse.get(courseId) ?? { done: true, lessons: new Set<string>() };
    c.lessons.add(a.lesson.id);
    if (a.submissions[0]?.status !== "ACCEPTED") c.done = false;
    byCourse.set(courseId, c);
  }
  return [...byCourse].filter(([, c]) => c.done).map(([courseId, c]) => ({ courseId, lessonsCount: c.lessons.size }));
}

/** Issues the certificates the student has earned and doesn't have yet; returns the new ones. */
export async function issueCertificates(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, firstName: true, lastName: true, certificates: { select: { courseId: true } } },
  });
  if (!user || user.role !== "STUDENT") return [];

  const have = new Set(user.certificates.map((c) => c.courseId));
  const courses = await prisma.course.findMany({
    where: { ...studentCourseWhere(userId), id: { notIn: [...have] } },
    select: { id: true, titleUz: true, titleRu: true },
  });
  const finished = await finishedCourses(userId, courses.map((c) => c.id));

  const issued = [];
  for (const { courseId, lessonsCount } of finished) {
    const course = courses.find((c) => c.id === courseId)!;
    try {
      issued.push(
        await prisma.certificate.create({
          data: { code: newCode(), userId, courseId, studentName: fullName(user), courseTitleUz: course.titleUz, courseTitleRu: course.titleRu, lessonsCount },
        }),
      );
    } catch (error) {
      // Unique (user, course): issued in the meantime by another request
      if ((error as { code?: string }).code !== "P2002") throw error;
    }
  }
  return issued;
}

/** Issues what the student has earned and tells them and their parents. */
export async function issueAndNotify(userId: string) {
  const issued = await issueCertificates(userId);
  if (issued.length === 0) return issued;
  const parents = await prisma.parentChild.findMany({ where: { childId: userId }, select: { parentId: true } });
  for (const c of issued) {
    const data = { certificateId: c.id, titleUz: c.courseTitleUz, titleRu: c.courseTitleRu };
    await notify([userId], "certificate.issued", data);
    await notify(parents.map((p) => p.parentId), "certificate.issued", { ...data, childId: userId, childName: c.studentName });
  }
  return issued;
}

export const certificateSelect = {
  id: true,
  code: true,
  userId: true,
  courseId: true,
  studentName: true,
  courseTitleUz: true,
  courseTitleRu: true,
  lessonsCount: true,
  issuedAt: true,
} as const;

/** "Модуль 1 · Знакомство с AI" / "1-modul · AI bilan tanishuv" → just the topic */
const topicTitle = (title: string) => title.replace(/^\s*((модуль|modul|module)\s*\d+|\d+\s*-\s*(modul|module))\s*[·.:—-]\s*/i, "").trim();

/**
 * What the certificate shows besides its own record: the course topics (its modules), the teacher who
 * accepted the student's work (the latest review), and a QR code of the check page.
 */
export async function certificateDetails(cert: { userId: string; courseId: string }, verifyUrl: string) {
  const [course, reviewed, qr] = await Promise.all([
    prisma.course.findUnique({
      where: { id: cert.courseId },
      select: { modules: { orderBy: [{ order: "asc" }, { createdAt: "asc" }], select: { titleUz: true, titleRu: true } } },
    }),
    prisma.submission.findFirst({
      where: { studentId: cert.userId, status: "ACCEPTED", reviewerId: { not: null }, assignment: { lesson: { module: { courseId: cert.courseId } } } },
      orderBy: { reviewedAt: "desc" },
      select: { reviewer: { select: { firstName: true, lastName: true } } },
    }),
    QRCode.toString(verifyUrl, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#141B2DFF", light: "#00000000" } }),
  ]);
  return {
    topics: (course?.modules ?? []).map((m) => ({ uz: topicTitle(m.titleUz), ru: topicTitle(m.titleRu) })).filter((t) => t.uz || t.ru),
    teacher: reviewed?.reviewer ? `${reviewed.reviewer.firstName} ${reviewed.reviewer.lastName}`.trim() : null,
    qr,
  };
}

export type CertificateDetails = Awaited<ReturnType<typeof certificateDetails>>;
