"use client";

import { Code2, MonitorPlay } from "lucide-react";
import { useState } from "react";
import { CodeTabsEditor } from "@/components/code/CodeTabsEditor";
import { PreviewPane } from "@/components/code/PreviewPane";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import type { CodeFiles } from "@/lib/preview";

/** The child's page as it works, and the code behind it (read only). No model solution here. */
export function WorkViewer({ t, code }: { t: Dictionary; code: CodeFiles }) {
  const [tab, setTab] = useState<"result" | "code">("result");
  const tabs = [
    { key: "result", label: t.parent.workResult, icon: MonitorPlay },
    { key: "code", label: t.parent.workCode, icon: Code2 },
  ] as const;

  return (
    <div className="card flex h-[75vh] min-h-[480px] flex-col overflow-hidden p-0">
      <div role="tablist" className="flex shrink-0 gap-1 border-b border-border px-2 pt-2">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-bold ${
              tab === key ? "border-primary text-primary" : "border-transparent text-muted hover:text-foreground"
            }`}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1">
        {tab === "result" ? <PreviewPane code={code} t={t} className="h-full" /> : <CodeTabsEditor code={code} readOnly className="h-full" />}
      </div>
    </div>
  );
}
