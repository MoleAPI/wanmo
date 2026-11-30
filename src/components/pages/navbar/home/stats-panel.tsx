"use client";

import { usePricingCatalogQuery } from "@/hooks/models/pricing-hook";
import { platformStats, showLiveThroughput } from "./platform-stats";

import { Icon } from "@/components/ui/icon";
import { useLiveStats } from "@/hooks/ui/use-live-stats";
import { Link } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { statNumberClass } from "./stats-size";

/** Cold catalogs show readiness; both cumulative thresholds enable throughput. */
export function StatsPanel() {
  const t = useTranslations();
  const locale = useLocale();
  const liveStats = useLiveStats();
  const catalog = usePricingCatalogQuery();
  const ready = platformStats(catalog.data?.models ?? []);
  const format = (n: number) =>
    (Number.isFinite(n) && n > 0 ? Math.round(n) : 0).toLocaleString(locale);
  const tokens = format(liveStats.tokens);
  const requests = format(liveStats.requests);
  const tpm = format(liveStats.tpm);

  if (!showLiveThroughput(liveStats.tokens, liveStats.requests)) {
    const items = [
      ["HOME.STATS.MODELS", format(ready.models)],
      ["HOME.STATS.PROVIDERS", format(ready.vendors)],
      ["HOME.STATS.READY_SAVING", ready.saving > 0 ? `${ready.saving}%` : "—"],
      ["HOME.STATS.PROTOCOLS", format(ready.protocols)],
    ] as const;
    return (
      <div className="wm-stats-panel bg-card grid grid-cols-2 gap-6 border p-6">
        {items.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <p className="text-muted-foreground text-xs">{t(label)}</p>
            <p className="text-foreground mt-2 text-3xl font-semibold tabular-nums">
              {catalog.data ? value : "—"}
            </p>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="wm-stats-panel wm-phosphor bg-border border-border flex w-full flex-col gap-px overflow-hidden rounded-(--radius) border">
      <div className="bg-card flex min-w-0 flex-col justify-center px-5 py-4 sm:px-6 sm:py-5">
        <div className="mb-2 flex items-center justify-between gap-3">
          <span className="text-muted-foreground flex items-center gap-2 font-mono text-xs">
            <span
              aria-hidden
              className="wm-live-dot wm-live-pulse size-1.5 shrink-0 rounded-full"
            />
            {t("HOME.STATS.PANEL.TOKENS_SERVED")}
          </span>
          <Link
            href="/status"
            prefetch={false}
            aria-label={t("HOME.STATS.PANEL.STATUS_LABEL")}
            className="text-muted-foreground -m-2 inline-flex size-8 items-center justify-center rounded-(--radius) transition-colors hover:text-(--mx-accent) focus-visible:outline-2 focus-visible:outline-(--mx-accent)"
          >
            <Icon name="activity" className="size-4" />
          </Link>
        </div>
        <div
          suppressHydrationWarning
          className={`text-foreground leading-tight font-bold tracking-tight ${statNumberClass(tokens, "primary")}`}
        >
          {tokens}
        </div>
      </div>

      <div className="bg-border grid grid-cols-2 gap-px">
        <div className="bg-card flex h-full min-w-0 flex-col justify-between gap-1.5 px-5 py-3 sm:py-4">
          <span className="text-muted-foreground font-mono text-xs">
            {t("HOME.STATS.PANEL.REQUESTS")}
          </span>
          <div
            suppressHydrationWarning
            className={`text-foreground leading-tight font-bold ${statNumberClass(requests, "secondary")}`}
          >
            {requests}
          </div>
        </div>
        <div className="bg-card flex h-full min-w-0 flex-col justify-between gap-1.5 px-5 py-3 sm:py-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground truncate font-mono text-xs">
              {t("HOME.STATS.PANEL.TOKENS_MIN")}
            </span>
            <span className="wm-live-text shrink-0 font-mono text-xs font-medium">
              {t("HOME.STATS.PANEL.LIVE")}
            </span>
          </div>
          <div
            suppressHydrationWarning
            className={`text-foreground leading-tight font-bold ${statNumberClass(tpm, "secondary")}`}
          >
            {tpm}
          </div>
        </div>
      </div>
    </div>
  );
}
