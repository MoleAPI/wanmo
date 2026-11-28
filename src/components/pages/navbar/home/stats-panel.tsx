"use client";

import { useLiveStats } from "@/hooks/ui/use-live-stats";
import { env } from "@/lib/config/env";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/icon";

const NODE_LABEL = `${env.appName.toUpperCase()}.NODE // TELEMETRY`;

export function StatsPanel() {
  const t = useTranslations();
  const liveStats = useLiveStats();

  return (
    <div className="matrix-hud-card mx-auto w-full max-w-lg backdrop-blur-md lg:mx-0">
      <div className="matrix-term-bar">
        <span className="flex min-w-0 items-center gap-2.5">
          <span className="matrix-pulse" />
          <span className="truncate">{NODE_LABEL}</span>
        </span>
        <span aria-hidden className="flex shrink-0 items-end gap-0.5">
          <span className="bg-primary/50 h-1.5 w-0.5" />
          <span className="bg-primary/70 h-2 w-0.5" />
          <span className="bg-primary h-2.5 w-0.5" />
          <span className="bg-primary h-3 w-0.5" />
        </span>
      </div>

      <div className="bg-border flex flex-col gap-px">
        <div className="bg-card/85 flex flex-col justify-center p-5 sm:p-8">
          <div className="mb-4 flex items-center justify-between">
            <span className="text-muted-foreground flex items-center gap-2 font-mono text-[10px] tracking-widest uppercase">
              <span className="bg-primary h-1.5 w-1.5 animate-pulse rounded-full" />
              {t("HOME.STATS.PANEL.TOKENS_SERVED")}
            </span>
            <Icon name="activity" className="matrix-ink h-3.5 w-3.5" />
          </div>
          <div className="matrix-readout text-xl font-bold tracking-tight sm:text-3xl md:text-4xl">
            {liveStats.tokens.toLocaleString()}
          </div>
        </div>

        <div className="bg-border grid grid-cols-2 gap-px">
          <div className="bg-card/85 flex h-full flex-col justify-between p-4 sm:p-6">
            <span className="text-foreground/70 mb-2 font-mono text-[10px] tracking-widest uppercase">
              {t("HOME.STATS.PANEL.REQUESTS")}
            </span>
            <div className="matrix-readout text-lg font-bold sm:text-2xl">
              {liveStats.requests.toLocaleString()}
            </div>
          </div>
          <div className="bg-card/85 flex h-full flex-col justify-between p-4 sm:p-6">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-foreground/70 font-mono text-[10px] tracking-widest uppercase">
                {t("HOME.STATS.PANEL.TOKENS_MIN")}
              </span>
              <span className="matrix-ink font-mono text-[10px]">
                {t("HOME.STATS.PANEL.LIVE")}
              </span>
            </div>
            <div className="matrix-readout text-lg font-bold sm:text-2xl">
              {liveStats.tpm.toLocaleString()}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
