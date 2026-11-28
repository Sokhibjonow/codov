import type { ReactNode } from "react";
import { AssistantWidget } from "@/components/assistant/AssistantWidget";
import { getDictionary } from "@/i18n/server";
import { geminiConfigured } from "@/lib/ai/gemini";
import { requireUser } from "@/lib/auth";

// Full-screen pages (the code workspace) without the sidebar
export default async function StudentFocusLayout({ children }: { children: ReactNode }) {
  const user = await requireUser("STUDENT");
  const { t } = await getDictionary();
  return (
    <>
      {children}
      {geminiConfigured() && <AssistantWidget t={t.assistant} firstName={user.firstName} withSidebar={false} />}
    </>
  );
}
