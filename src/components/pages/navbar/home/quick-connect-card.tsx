"use client";

import { Icon } from "@/components/ui/icon";
import { APP_VALUES } from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import { cn } from "@/lib/utils";
import { copyText } from "@/lib/utils/client";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { quickConnectEnvSnippet, quickConnectSiteUrl } from "./quick-connect";

const TABS = ["agent", "cli"] as const;
type QuickConnectTab = (typeof TABS)[number];

/**
 * Hero Quick Connect (charter 4.4): a prompt the user pastes into their coding
 * agent (it reads /llms.txt and configures itself), or three env lines. An
 * opaque card, two tabs and a Copy button, nothing else.
 */
export function QuickConnectCard() {
  const t = useTranslations();
  const [active, setActive] = useState<QuickConnectTab>("agent");
  const [copied, setCopied] = useState(false);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const text =
    active === "agent"
      ? t("HOME.QUICK_CONNECT.PROMPT", {
          ...APP_VALUES,
          siteUrl: quickConnectSiteUrl(env.siteOrigin),
        })
      : quickConnectEnvSnippet(env.apiUrl);
  const labels: Record<QuickConnectTab, string> = {
    agent: t("HOME.QUICK_CONNECT.TAB_AI"),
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

  function onCopy() {
    void copyText(t, text).then((ok) => {
      if (!ok) return;
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }

  return (
    <div className="border-border bg-card w-full rounded-lg border">
      <div className="border-border flex items-center justify-between gap-2 border-b px-5">
        <div
          role="tablist"
          aria-label={t("HOME.QUICK_CONNECT.TITLE")}
          className="flex items-center gap-4"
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
                  "-mb-px h-11 border-b-2 text-sm font-medium transition-colors sm:h-10",
                  selected
                    ? "text-foreground border-(--mx-accent)"
                    : "text-muted-foreground hover:text-foreground border-transparent",
                )}
              >
                {labels[tab]}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={onCopy}
          className="text-muted-foreground hover:text-foreground -mr-2 inline-flex h-11 shrink-0 items-center gap-1.5 rounded-md px-2 text-sm transition-colors sm:h-9"
        >
          <Icon name={copied ? "check" : "copy"} className="size-4" />
          {copied
            ? t("HOME.QUICK_CONNECT.COPIED")
            : t("HOME.QUICK_CONNECT.COPY")}
        </button>
      </div>

      <div
        role="tabpanel"
        id="quick-connect-panel"
        aria-labelledby={`quick-connect-tab-${active}`}
        className="px-5 py-4"
      >
        <pre className="text-foreground font-mono text-sm leading-relaxed break-all whitespace-pre-wrap">
          {text}
        </pre>
      </div>
    </div>
  );
}
