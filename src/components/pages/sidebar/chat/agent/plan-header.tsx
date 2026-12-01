"use client";

import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { useAuiState } from "@assistant-ui/react";
import { useTranslations } from "next-intl";
import { parsePlanChecklist } from "./plan-checklist";

// View-only summary of the reply's plan checklist (Agent Mode asks for one).
// Steps run through the existing tool cards; this header only shows progress.
export function AgentPlanHeader() {
  const t = useTranslations();
  const text = useAuiState((s) =>
    s.message.content
      .flatMap((part) => (part.type === "text" ? [part.text] : []))
      .join("\n"),
  );
  const items = parsePlanChecklist(text);
  if (!items) return null;
  const done = items.filter((item) => item.done).length;

  return (
    <div className="border-border bg-muted/40 mb-2 rounded-none border px-3 py-2 text-xs">
      <div className="text-muted-foreground mb-1 flex items-center gap-1.5 font-medium">
        <Icon name="list" className="size-3.5" />
        <span>{t("CHAT.AGENT.PLAN")}</span>
        <span className="ml-auto tabular-nums">
          {t("CHAT.AGENT.PLAN_PROGRESS", { done, total: items.length })}
        </span>
      </div>
      <ol className="space-y-0.5">
        {items.map((item, i) => (
          <li key={`${i}-${item.text}`} className="flex items-start gap-2">
            <span
              aria-hidden
              className={cn(
                "mt-px w-3 shrink-0 text-center",
                item.done ? "text-primary" : "text-muted-foreground",
              )}
            >
              {item.done ? "✓" : "○"}
            </span>
            <span
              className={cn(
                item.done ? "text-muted-foreground" : "text-foreground",
              )}
            >
              {item.text}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
