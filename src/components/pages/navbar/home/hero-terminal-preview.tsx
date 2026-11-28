"use client";

import { Icon } from "@/components/ui/icon";
import { usePricingCountsQuery } from "@/hooks/models/pricing-hook";
import { useLiveStats } from "@/hooks/ui/use-live-stats";
import { Link } from "@/i18n/navigation";
import { env } from "@/lib/config/env";
import { useTranslations } from "next-intl";

const COLD_START_MIN_TOKENS = 1_000_000;
const COLD_START_MIN_MODELS = 20;

export function HeroTerminalPreview() {
  const t = useTranslations();
  const liveStats = useLiveStats();
  const counts = usePricingCountsQuery().data;
  const models = counts?.models ?? 0;
  const totalTokens = liveStats.tokens ?? 0;

  // Cold-start guard: never expose small staging/bootstrap numbers on the hero.
  const showLiveMetrics =
    totalTokens >= COLD_START_MIN_TOKENS && models >= COLD_START_MIN_MODELS;

  const apiHost = (() => {
    try {
      return new URL(env.apiUrl).host;
    } catch {
      return env.apiUrl;
    }
  })();

  return (
    <div className="matrix-hud-card mx-auto w-full max-w-xl lg:mx-0">
      <div className="matrix-term-bar">
        <span className="flex min-w-0 items-center gap-2">
          <span className="matrix-pulse" />
          <span className="truncate uppercase">
            {`${env.appName.toUpperCase()}.ROUTER // MULTI-PROTOCOL`}
          </span>
        </span>
        <Link
          href="/status"
          className="matrix-ink hover:underline shrink-0 text-[10px] tracking-[0.14em] uppercase"
        >
          /status
        </Link>
      </div>

      <div className="space-y-3 p-4 font-mono text-xs sm:p-5">
        <div className="border-border bg-background/80 space-y-1.5 rounded-[2px] border p-3">
          <div className="flex items-center justify-between text-[10px] text-muted-foreground">
            <span>$ claude --model claude-sonnet-4-5</span>
            <span className="text-(--mx-ink)">POST /v1/messages</span>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-foreground">
            <span className="text-(--mx-accent)">&gt;</span>
            <span className="truncate">
              {`ANTHROPIC_BASE_URL=https://${apiHost}`}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[10px] text-(--wm-text-secondary)">
            <span>
              <span className="text-muted-foreground">X-Group:</span>{" "}
              <span className="text-(--mx-ink)">auto</span>
            </span>
            <span>
              <span className="text-muted-foreground">Protocol:</span>{" "}
              <span>Anthropic Native</span>
            </span>
            <span>
              <span className="text-muted-foreground">Cache:</span>{" "}
              <span className="text-(--mx-ink)">Passthrough</span>
            </span>
          </div>
        </div>

        {/* Route health pipeline */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
            <span>{t("HOME.TERMINAL.ROUTING_LABEL")}</span>
            <span className="text-(--mx-ink)">
              {t("HOME.TERMINAL.FAILOVER_READY")}
            </span>
          </div>
          <div className="border-border bg-border grid grid-cols-1 gap-px rounded-[2px] border">
            <div className="bg-card flex items-center justify-between gap-2 px-3 py-2 text-[11px]">
              <span className="flex items-center gap-2 text-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-(--mx-accent)" />
                <span>discount</span>
                <span className="text-muted-foreground">·</span>
                <span className="text-(--wm-text-secondary)">
                  {t("PRICING.TIERS.DISCOUNT.NAME")}
                </span>
              </span>
              <span className="rounded-[2px] bg-(--wm-discount-bg) px-1.5 py-0.5 text-[10px] font-semibold text-(--wm-discount-text)">
                {t("HOME.TERMINAL.STATE_ACTIVE")}
              </span>
            </div>
            <div className="bg-card flex items-center justify-between gap-2 px-3 py-2 text-[11px]">
              <span className="flex items-center gap-2 text-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-(--mx-ink)" />
                <span>default</span>
                <span className="text-muted-foreground">·</span>
                <span className="text-(--wm-text-secondary)">
                  {t("PRICING.TIERS.DEFAULT.NAME")}
                </span>
              </span>
              <span className="text-[10px] text-muted-foreground">
                {t("HOME.TERMINAL.STATE_STANDBY")}
              </span>
            </div>
            <div className="bg-card flex items-center justify-between gap-2 px-3 py-2 text-[11px]">
              <span className="flex items-center gap-2 text-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-(--wm-tier-relay)" />
                <span>relay</span>
                <span className="text-muted-foreground">·</span>
                <span className="text-(--wm-text-secondary)">
                  {t("PRICING.TIERS.RELAY.NAME")}
                </span>
              </span>
              <span className="text-[10px] text-muted-foreground">
                {t("HOME.TERMINAL.STATE_FALLBACK")}
              </span>
            </div>
          </div>
        </div>

        {/* Footer capabilities OR live telemetry once threshold is met */}
        <div
          suppressHydrationWarning
          className="border-border bg-border grid grid-cols-3 gap-px rounded-[2px] border"
        >
          {showLiveMetrics ? (
            <>
              <div className="bg-card p-2.5">
                <div className="text-[10px] text-muted-foreground uppercase">
                  {t("HOME.STATS.PANEL.TOKENS_SERVED")}
                </div>
                <div className="matrix-readout mt-1 text-sm font-bold">
                  {totalTokens.toLocaleString()}
                </div>
              </div>
              <div className="bg-card p-2.5">
                <div className="text-[10px] text-muted-foreground uppercase">
                  {t("HOME.STATS.MODELS")}
                </div>
                <div className="matrix-readout mt-1 text-sm font-bold">
                  {`${models}+`}
                </div>
              </div>
              <div className="bg-card p-2.5">
                <div className="text-[10px] text-muted-foreground uppercase">
                  {t("HOME.STATS.FREE")}
                </div>
                <div className="matrix-readout mt-1 text-sm font-bold">
                  {counts ? String(counts.free) : ":free"}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="bg-card p-2.5">
                <div className="text-[10px] text-muted-foreground uppercase">
                  {t("HOME.TERMINAL.CAP_PROTOCOLS")}
                </div>
                <div className="mt-1 text-xs font-semibold text-foreground">
                  OpenAI / Claude / Gemini
                </div>
              </div>
              <div className="bg-card p-2.5">
                <div className="text-[10px] text-muted-foreground uppercase">
                  {t("HOME.TERMINAL.CAP_BILLING")}
                </div>
                <div className="mt-1 text-xs font-semibold text-(--mx-ink)">
                  :free · PAYG
                </div>
              </div>
              <div className="bg-card p-2.5">
                <div className="text-[10px] text-muted-foreground uppercase">
                  {t("HOME.TERMINAL.CAP_VERIFY")}
                </div>
                <Link
                  href="/ai-api-model-tester"
                  className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-(--mx-ink) hover:underline"
                >
                  <span>Model Tester</span>
                  <Icon name="arrow-right" className="h-3 w-3" />
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
