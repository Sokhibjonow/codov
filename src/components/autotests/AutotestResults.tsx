import { Check, PartyPopper, X } from "lucide-react";
import { format, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/ru";
import { describeFailure, plainRule } from "@/lib/autotest-text";
import type { AutotestResult, AutotestRule } from "@/lib/autotests";

type AutotestResultsProps = {
  t: Dictionary;
  locale: Locale;
  rules: AutotestRule[];
  /** null = not run yet: the list only shows what will be checked */
  results: AutotestResult[] | null;
};

/**
 * The checks as a checklist: each one in plain words (the exact rule small underneath), a numbered circle that
 * turns into a tick or a cross, and a progress bar that fills as the work comes together.
 */
export function AutotestResults({ t, locale, rules, results }: AutotestResultsProps) {
  const byId = new Map(results?.map((r) => [r.id, r]));
  const passed = results?.filter((r) => r.passed).length ?? 0;
  const allPassed = results !== null && rules.length > 0 && passed === rules.length;

  return (
    <div className="space-y-3">
      {results && (
        <div className="space-y-2">
          <div className="flex gap-1" aria-hidden="true">
            {rules.map((rule) => {
              const result = byId.get(rule.id);
              return (
                <span
                  key={rule.id}
                  className={`h-2 flex-1 rounded-full transition-colors duration-500 ${result?.passed ? "bg-success" : result ? "bg-danger/60" : "bg-border"}`}
                />
              );
            })}
          </div>
          {allPassed ? (
            <p className="flex items-center gap-2 font-extrabold text-success">
              <PartyPopper size={18} className="shrink-0" />
              {t.autotests.allPassed}
            </p>
          ) : (
            <p className="text-sm font-extrabold">
              {format(t.autotests.summary, { passed, total: rules.length, percent: Math.round((passed / Math.max(rules.length, 1)) * 100) })}
              <span className="font-semibold text-muted"> · {format(t.autotests.stepsLeft, { n: rules.length - passed })}</span>
            </p>
          )}
        </div>
      )}

      <ol className="space-y-1">
        {rules.map((rule, index) => {
          const result = byId.get(rule.id);
          const failure = result && !result.passed ? describeFailure(t, result) : "";
          const { text, tech } = plainRule(t, rule, locale);
          return (
            <li
              key={rule.id}
              className={`flex items-start gap-3 rounded-xl px-2 py-2 transition-colors ${result?.passed ? "bg-success/5" : ""}`}
            >
              <span
                className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                  result?.passed ? "check-pop bg-success text-on-color" : result ? "bg-danger-soft text-danger" : "border border-border bg-surface text-muted"
                }`}
              >
                {result?.passed ? <Check size={14} strokeWidth={3} /> : result ? <X size={14} strokeWidth={3} /> : index + 1}
              </span>
              <span className="min-w-0 flex-1 text-sm">
                <span className="block break-words font-semibold">{text}</span>
                {tech && <code className="mt-0.5 block break-words font-mono text-[11px] text-muted">{tech}</code>}
                {failure && <span className="mt-0.5 block break-words text-xs font-semibold text-danger/80">{failure}</span>}
              </span>
              {rule.points > 1 && <span className="mt-0.5 shrink-0 rounded-md bg-background px-1.5 text-xs font-bold text-muted">+{rule.points}</span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
