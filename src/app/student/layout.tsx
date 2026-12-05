import type { ReactNode } from "react";
import { StudentCallProvider } from "@/components/online/StudentCall";
import { getDictionary } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import { videoMode } from "@/lib/online/rooms";
import { lessonWindow, nextOnlineLesson } from "@/lib/online/schedule";

// Above both student layouts (the cabinet with its menu and the full-screen editor): an online lesson lives
// here, so it isn't restarted when the student moves from the lesson to a task and back. With Google Meet
// (the default) that is the student's lesson of today: while it is on, their current page is reported to the
// teacher and a small badge leads back to Meet. With Daily it is the call itself.
export default async function StudentRootLayout({ children }: { children: ReactNode }) {
  const [{ t }, user] = await Promise.all([getDictionary(), getCurrentUser()]);
  const video = videoMode();
  const lesson = video === "meet" && user?.role === "STUDENT" ? await nextOnlineLesson(user.id) : null;
  const current = lesson ? { lessonId: lesson.id, meetUrl: lesson.meetUrl, ...lessonWindow(lesson, "student") } : null;
  return (
    <StudentCallProvider t={t.online} video={video} current={current}>
      {children}
    </StudentCallProvider>
  );
}
