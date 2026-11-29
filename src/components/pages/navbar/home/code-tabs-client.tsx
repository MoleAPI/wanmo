"use client";

import { CopyButton } from "@/components/elements/code/copy-button";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

export type CodeTabItem = {
  id: string;
  label: string;
  filename: string;
  code: string;
  html: string;
};

export function CodeTabsClient(props: {
  tabs: CodeTabItem[];
  agentPrompt: string;
}) {
  const t = useTranslations();
  const [activeId, setActiveId] = useState(props.tabs[0]?.id ?? "claude-code");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const activeTab =
    props.tabs.find((tab) => tab.id === activeId) ?? props.tabs[0];

  function onKeyDown(e: React.KeyboardEvent, idx: number) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const delta = e.key === "ArrowRight" ? 1 : -1;
    const nextIdx = (idx + delta + props.tabs.length) % props.tabs.length;
    const nextTab = props.tabs[nextIdx];
    if (!nextTab) return;
    setActiveId(nextTab.id);
    tabRefs.current[nextIdx]?.focus();
  }

  return (
    <div className="space-y-4">
      <div className="matrix-hud-card w-full font-mono text-sm">
        {/* Scrollable 6-Tab Bar */}
        <div
          role="tablist"
          aria-label="Quick Start Integrations"
          className="border-border flex items-center gap-1 overflow-x-auto border-b bg-(--mx-bar) px-2 pt-2"
        >
          {props.tabs.map((tab, idx) => {
            const selected = tab.id === activeTab?.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                id={`code-tab-${tab.id}`}
                aria-selected={selected}
                aria-controls={`code-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveId(tab.id)}
                onKeyDown={(e) => onKeyDown(e, idx)}
                className={cn(
                  "min-h-9 shrink-0 rounded-t-[2px] border-b-2 px-3 py-1.5 text-xs transition-colors",
                  selected
                    ? "bg-card border-(--mx-accent) font-semibold text-(--mx-accent)"
                    : "hover:text-foreground border-transparent text-(--wm-text-secondary)",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Terminal title bar + Copy */}
        {activeTab && (
          <>
            <div className="matrix-term-bar">
              <span className="flex min-w-0 items-center gap-2.5">
                <span aria-hidden className="flex shrink-0 gap-1">
                  <span className="bg-primary/40 size-1.5" />
                  <span className="bg-primary/70 size-1.5" />
                  <span className="bg-primary size-1.5" />
                </span>
                <span className="truncate">{activeTab.filename}</span>
              </span>
              <CopyButton
                text={activeTab.code}
                label={t("COMMON.COPY")}
                className="shrink-0"
              />
            </div>

            <div
              role="tabpanel"
              id={`code-panel-${activeTab.id}`}
              aria-labelledby={`code-tab-${activeTab.id}`}
              className="overflow-x-auto p-5 sm:p-6 [&_code]:bg-transparent! [&_pre]:bg-transparent! [&_pre]:font-mono [&_pre]:text-xs [&_pre]:leading-relaxed md:[&_pre]:text-[13px]"
              dangerouslySetInnerHTML={{ __html: activeTab.html }}
            />
          </>
        )}
      </div>

      {/* Compact Agent llms.txt bar */}
      <div className="matrix-hud-card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="matrix-kicker font-mono text-[10px] tracking-[0.16em] uppercase">
            {t("HOME.AGENT_PROMPT.KICKER")}
          </span>
          <a
            href="/llms.txt"
            target="_blank"
            rel="noopener noreferrer"
            className="matrix-link inline-flex items-center gap-1 font-mono text-xs"
          >
            <span>{t("HOME.AGENT_PROMPT.CTA_VIEW")}</span>
            <Icon name="external-link" className="h-3 w-3" />
          </a>
        </div>
        <CopyButton
          text={props.agentPrompt}
          label={t("HOME.AGENT_PROMPT.CTA_COPY")}
        />
      </div>
    </div>
  );
}
