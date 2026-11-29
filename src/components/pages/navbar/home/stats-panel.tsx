"use client";

import { CopyButton } from "@/components/elements/code/copy-button";
import { Icon } from "@/components/ui/icon";
import { useLiveStats } from "@/hooks/ui/use-live-stats";
import { Link } from "@/i18n/navigation";
import { env } from "@/lib/config/env";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

const NODE_LABEL = `${env.appName.toUpperCase()}.NODE // TELEMETRY`;
const BAR_SEGMENTS = 24;

export function StatsPanel() {
  const t = useTranslations();
  const liveStats = useLiveStats();
  const baseUrl = `${env.apiUrl}/v1`;
  const tpsNum = Number.parseFloat(liveStats.tps);

  const activeSegments =
    liveStats.tokens <= 0
      ? 2
      : Math.min(
          BAR_SEGMENTS - 2,
          Math.max(
            6,
            Math.round(Math.log10(Math.max(10, liveStats.tokens)) * 3.1),
          ),
        );

  return (
    <div className="matrix-hud-card w-full backdrop-blur-md">
      <div className="matrix-term-bar">
        <span className="flex min-w-0 items-center gap-2">
          <span className="matrix-pulse" />
          <span className="truncate">{NODE_LABEL}</span>
        </span>
        <div className="flex shrink-0 items-center gap-2.5">
          <Link
            href="/status"
            className="matrix-ink text-[10px] tracking-[0.14em] uppercase hover:underline"
          >
            /status
          </Link>
          <span aria-hidden className="flex items-end gap-0.5">
            <span className="bg-primary/50 h-1.5 w-0.5" />
            <span className="bg-primary/70 h-2 w-0.5" />
            <span className="bg-primary h-2.5 w-0.5" />
            <span className="bg-primary h-3 w-0.5" />
          </span>
        </div>
      </div>

      <div className="bg-border flex flex-col gap-px">
        <div className="bg-card/90 flex flex-col justify-center p-4 sm:p-5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-muted-foreground flex items-center gap-2 font-mono text-[11px] font-medium tracking-[0.14em] uppercase">
              <span className="bg-primary h-1.5 w-1.5 animate-pulse rounded-full" />
              {t("HOME.STATS.PANEL.TOKENS_SERVED")}
            </span>
            <span
              suppressHydrationWarning
              className="matrix-ink flex items-center gap-1.5 font-mono text-[11px]"
            >
              {tpsNum > 0 ? (
                <span>
                  {liveStats.tps} {t("HOME.TICKER.TPS")}
                </span>
              ) : null}
              <Icon name="activity" className="h-3.5 w-3.5" />
            </span>
          </div>

          <div
            suppressHydrationWarning
            className="matrix-readout text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl"
          >
            {liveStats.tokens.toLocaleString()}
          </div>

          {/* Token consumption telemetry bar */}
          <div
            aria-hidden
            suppressHydrationWarning
            className="mt-3 flex items-center gap-1"
          >
            {Array.from({ length: BAR_SEGMENTS }, (_, idx) => {
              const lit = idx < activeSegments;
              const isHead = idx === activeSegments - 1 && liveStats.tpm > 0;
              return (
                <span
                  key={idx}
                  className={cn(
                    "h-1.5 flex-1 rounded-[1px] transition-colors duration-300",
                    lit ? "bg-(--mx-accent)" : "bg-primary/15",
                    isHead && "animate-pulse",
                  )}
                />
              );
            })}
          </div>
        </div>

        <div className="bg-border grid grid-cols-2 gap-px">
          <div className="bg-card/90 flex flex-col justify-between px-4 py-3.5 sm:px-5">
            <span className="mb-1 font-mono text-[10px] tracking-[0.14em] text-(--wm-text-secondary) uppercase">
              {t("HOME.STATS.PANEL.REQUESTS")}
            </span>
            <div
              suppressHydrationWarning
              className="matrix-readout text-lg font-bold sm:text-2xl"
            >
              {liveStats.requests.toLocaleString()}
            </div>
          </div>

          <div className="bg-card/90 flex flex-col justify-between px-4 py-3.5 sm:px-5">
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] tracking-[0.14em] text-(--wm-text-secondary) uppercase">
                {t("HOME.STATS.PANEL.TOKENS_MIN")}
              </span>
              <span className="matrix-ink font-mono text-[10px]">
                {t("HOME.STATS.PANEL.LIVE")}
              </span>
            </div>
            <div
              suppressHydrationWarning
              className="matrix-readout text-lg font-bold sm:text-2xl"
            >
              {liveStats.tpm.toLocaleString()}
            </div>
          </div>
        </div>

        <div className="bg-background/85 flex items-center justify-between gap-2.5 px-4 py-2 font-mono text-xs sm:px-5">
          <span className="text-muted-foreground shrink-0 text-[10px] tracking-[0.14em] uppercase">
            {t("HOME.HERO.ENDPOINT_LABEL")}
          </span>
          <code className="text-foreground min-w-0 flex-1 truncate text-[11px]">
            {baseUrl}
          </code>
          <CopyButton
            text={baseUrl}
            className="text-muted-foreground flex size-6 shrink-0 items-center justify-center rounded-[2px] transition-colors hover:text-(--mx-accent)"
          />
        </div>
      </div>
    </div>
  );
}
