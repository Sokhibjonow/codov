import type { ReactNode } from "react";
import { StudentCallProvider } from "@/components/online/StudentCall";
import { getDictionary } from "@/i18n/server";

// Above both student layouts (the cabinet with its menu and the full-screen editor): an online lesson's call
// lives here, so it isn't restarted when the student moves from the lesson to a task and back.
export default async function StudentRootLayout({ children }: { children: ReactNode }) {
  const { t } = await getDictionary();
  return <StudentCallProvider t={t.online}>{children}</StudentCallProvider>;
}
