"use client";

import { CopyButton } from "@/components/elements/code/copy-button";
import { APP_VALUES } from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { quickConnectEnvSnippet, quickConnectSiteUrl } from "./quick-connect";

const TABS = ["agent", "cli"] as const;
type QuickConnectTab = (typeof TABS)[number];

/**
 * Hero Quick Connect: a prompt the user pastes into their coding agent (it
 * reads /llms.txt and configures itself), or three env lines. Replaces the
 * static API base row the telemetry card used to carry.
 */
export function QuickConnectCard() {
  const t = useTranslations();
  const [active, setActive] = useState<QuickConnectTab>("agent");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const text =
    active === "agent"
      ? t("HOME.QUICK_CONNECT.PROMPT", {
          ...APP_VALUES,
          siteUrl: quickConnectSiteUrl(env.siteOrigin),
        })
      : quickConnectEnvSnippet(env.apiUrl);
  const labels: Record<QuickConnectTab, string> = {
    agent: t("HOME.QUICK_CONNECT.TAB_AGENT"),
    cli: t("HOME.QUICK_CONNECT.TAB_CLI"),
  };

  function onKeyDown(e: React.KeyboardEvent, idx: number) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next =
      (idx + (e.key === "ArrowRight" ? 1 : -1) + TABS.length) % TABS.length;
    setActive(TABS[next] ?? "agent");
    tabRefs.current[next]?.focus();
  }

  return (
    <div className="matrix-hud-card w-full">
      <div className="border-border flex items-center justify-between gap-2 border-b bg-(--mx-bar) pr-2">
        <div
          role="tablist"
          aria-label={t("HOME.QUICK_CONNECT.TITLE")}
          className="flex items-center"
        >
          {TABS.map((tab, idx) => {
            const selected = tab === active;
            return (
              <button
                key={tab}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                id={`quick-connect-tab-${tab}`}
                aria-selected={selected}
                aria-controls="quick-connect-panel"
                tabIndex={selected ? 0 : -1}
                onClick={() => setActive(tab)}
                onKeyDown={(e) => onKeyDown(e, idx)}
                className={cn(
                  "-mb-px min-h-9 border-b-2 px-3.5 py-2 font-mono text-xs transition-colors",
                  selected
                    ? "border-(--mx-accent) font-semibold text-(--mx-ink)"
                    : "hover:text-foreground border-transparent text-(--wm-text-secondary)",
                )}
              >
                {labels[tab]}
              </button>
            );
          })}
        </div>
        <CopyButton
          text={text}
          className="text-muted-foreground flex size-7 shrink-0 items-center justify-center rounded-[2px] transition-colors hover:text-(--mx-accent)"
        />
      </div>

      <div
        role="tabpanel"
        id="quick-connect-panel"
        aria-labelledby={`quick-connect-tab-${active}`}
        className="bg-card/90 px-4 py-3.5"
      >
        {active === "agent" ? (
          <p className="text-foreground text-sm leading-relaxed">{text}</p>
        ) : (
          <pre className="text-foreground overflow-x-auto font-mono text-xs leading-relaxed">
            {text}
          </pre>
        )}
      </div>
    </div>
  );
}
