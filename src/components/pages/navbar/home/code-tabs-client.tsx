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
  /** Chat Completions form of the same call, shown collapsed under it. */
  legacy?: { code: string; html: string };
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
      <div className="border-border bg-card w-full overflow-hidden rounded-lg border">
        {/* Scrollable tab bar */}
        <div
          role="tablist"
          aria-label="Quick Start Integrations"
          className="border-border flex items-center gap-1 overflow-x-auto border-b px-2"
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
                  "-mb-px h-10 shrink-0 border-b-2 px-3 text-sm font-medium transition-colors",
                  selected
                    ? "text-foreground border-(--mx-accent)"
                    : "text-muted-foreground hover:text-foreground border-transparent",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Code block header: file name + Copy */}
        {activeTab && (
          <>
            <div className="border-border flex items-center justify-between gap-3 border-b bg-(--mx-bar) px-4 py-2">
              <span className="text-muted-foreground min-w-0 truncate font-mono text-sm">
                {activeTab.filename}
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
              className="overflow-x-auto p-5 sm:p-6 [&_code]:bg-transparent! [&_pre]:bg-transparent! [&_pre]:font-mono [&_pre]:text-xs [&_pre]:leading-relaxed md:[&_pre]:text-sm"
              dangerouslySetInnerHTML={{ __html: activeTab.html }}
            />

            {/* Keyed by tab, so switching tabs closes it again. */}
            {activeTab.legacy ? (
              <details
                key={activeTab.id}
                className="group border-border border-t"
              >
                <summary className="text-muted-foreground hover:text-foreground flex h-11 cursor-pointer list-none items-center gap-1.5 px-4 text-sm transition-colors [&::-webkit-details-marker]:hidden">
                  <Icon
                    name="chevron-right"
                    className="size-4 shrink-0 transition-transform group-open:rotate-90"
                  />
                  <span className="min-w-0 truncate">
                    {t("HOME.CODE.LEGACY_CHAT_COMPLETIONS")}
                  </span>
                </summary>
                <div className="border-border flex items-center justify-between gap-3 border-t bg-(--mx-bar) px-4 py-2">
                  <span className="text-muted-foreground min-w-0 truncate font-mono text-sm">
                    /v1/chat/completions
                  </span>
                  <CopyButton
                    text={activeTab.legacy.code}
                    label={t("COMMON.COPY")}
                    className="shrink-0"
                  />
                </div>
                <div
                  className="overflow-x-auto p-5 sm:p-6 [&_code]:bg-transparent! [&_pre]:bg-transparent! [&_pre]:font-mono [&_pre]:text-xs [&_pre]:leading-relaxed md:[&_pre]:text-sm"
                  dangerouslySetInnerHTML={{ __html: activeTab.legacy.html }}
                />
              </details>
            ) : null}
          </>
        )}
      </div>

      {/* Compact agent llms.txt bar */}
      <div className="border-border bg-card flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3">
        <div className="min-w-0 space-y-1">
          <p className="text-sm text-(--wm-text-secondary)">
            {t("HOME.AGENT_PROMPT.DESC")}
          </p>
          <a
            href="/llms.txt"
            target="_blank"
            rel="noopener noreferrer"
            className="matrix-link inline-flex items-center gap-1 font-mono text-sm"
          >
            <span>{t("HOME.AGENT_PROMPT.CTA_VIEW")}</span>
            <Icon name="external-link" className="size-3.5" />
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
