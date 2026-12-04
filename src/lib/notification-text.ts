import { format, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import { formatDateTime, formatDay } from "./format";
import { pick } from "./learning-text";
import type { NotificationItem } from "./notifications";
import { formatPhone } from "./phone";
import type { Role } from "./session-token";

// What a notification says and where it leads. One place for both the bell on the site and the
// message in Telegram, so the two always say the same thing.

export type NotificationText = { text: string; href: string };

type Item = Pick<NotificationItem, "type" | "data">;

export function describeNotification(t: Pick<Dictionary, "notifications">, locale: Locale, role: Role, item: Item): NotificationText | null {
  const tn = t.notifications;
  // Notifications saved before titles were stored only had a combined `title`
  const title = (d: { titleUz?: string; titleRu?: string; title?: string }) => pick(locale, d.titleUz ?? "", d.titleRu ?? "") || d.title || "";
  const n = item as NotificationItem;

  switch (n.type) {
    case "submission.new":
      return {
        text: format(tn.submissionNew, { student: n.data.studentName ?? "", title: title(n.data) }),
        href: n.data.submissionId ? `/admin/submissions/${n.data.submissionId}` : "/admin/submissions",
      };
    case "submission.reviewed": {
      const d = n.data;
      const accepted = d.status === "ACCEPTED";
      const vars = { title: title(d), score: d.score ?? "—", max: d.maxScore ?? 100, child: d.childName ?? "" };
      const template = d.childName
        ? accepted ? tn.childReviewedAccepted : tn.childReviewedReturned
        : accepted ? tn.reviewedAccepted : tn.reviewedReturned;
      return {
        text: format(template, vars),
        href: role === "PARENT" && d.childId ? `/parent/children/${d.childId}` : `/student/assignments/${d.assignmentId}`,
      };
    }
    case "assignment.new":
      return { text: format(tn.assignmentNew, { title: title(n.data) }), href: `/student/assignments/${n.data.assignmentId}` };
    case "certificate.issued": {
      const d = n.data;
      return {
        text: format(d.childName ? tn.childCertificateIssued : tn.certificateIssued, { title: title(d), child: d.childName ?? "" }),
        href: role === "PARENT" && d.childId ? `/parent/children/${d.childId}` : `/student/certificates/${d.certificateId}`,
      };
    }
    case "lesson.opened":
      return { text: format(tn.lessonOpened, { title: title(n.data) }), href: `/student/lessons/${n.data.lessonId}` };
    case "deadline.soon":
      return {
        text: format(tn.deadlineSoon, { title: title(n.data), date: formatDateTime(new Date(n.data.dueAt), locale) }),
        href: `/student/assignments/${n.data.assignmentId}`,
      };
    case "attendance.absent":
      return {
        text: format(tn.attendanceAbsent, {
          child: n.data.childName,
          date: formatDay(n.data.date, locale, { day: "numeric", month: "long" }),
          group: n.data.groupName,
        }),
        href: `/parent/children/${n.data.childId}`,
      };
    case "help.requested": {
      const task = title(n.data);
      return {
        text: format(task ? tn.helpRequested : tn.helpRequestedGeneral, { student: n.data.studentName, title: task }),
        href: `/admin/help/${n.data.helpId}`,
      };
    }
    case "help.answered": {
      const task = title(n.data);
      return {
        text: task ? format(tn.helpAnswered, { title: task }) : tn.helpAnsweredGeneral,
        href: n.data.assignmentId ? `/student/assignments/${n.data.assignmentId}#help` : "/student#help",
      };
    }
    case "portfolio.requested":
      return { text: format(tn.portfolioRequested, { student: n.data.studentName }), href: `/admin/students/${n.data.studentId}` };
    case "portfolio.opened":
      return { text: tn.portfolioOpened, href: "/student/portfolio" };
    case "lead.new":
      return { text: format(tn.leadNew, { name: n.data.name, phone: formatPhone(n.data.phone) }), href: "/admin/leads" };
    case "announcement":
      return { text: n.data.text, href: role === "PARENT" ? "/parent" : role === "ADMIN" ? "/admin/announcements" : "/student" };
    default:
      return null;
  }
}
