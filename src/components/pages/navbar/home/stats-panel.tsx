"use client";

import { Icon } from "@/components/ui/icon";
import { useLiveStats } from "@/hooks/ui/use-live-stats";
import { Link } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";

/**
 * Hero live card (spec v2.4 §2), top of the right column, in its original
 * two-tier layout: Tokens served across the full width with a breathing live
 * dot, then Requests and Tokens / min side by side, split by 1px rules (the
 * `gap-px` over a border-coloured fill). Nothing else in the box.
 *
 * Always rendered, a cold or test catalog included: a count of 0 shows as 0,
 * it never hides the card. The receipt printer (call-receipt-printer.tsx)
 * docks under its bottom edge.
 *
 * Hydration (React #418): useLiveStats renders the prefetched snapshot on the
 * server and on the first client render, and only starts ticking inside its
 * effect, after hydration. Numbers format with the explicit page locale, so
 * the server runtime and the browser agree.
 */
export function StatsPanel() {
  const t = useTranslations();
  const locale = useLocale();
  const liveStats = useLiveStats();
  const format = (n: number) =>
    (Number.isFinite(n) && n > 0 ? Math.round(n) : 0).toLocaleString(locale);

  return (
    <div className="wm-stats-panel wm-phosphor bg-border border-border flex w-full flex-col gap-px overflow-hidden rounded-(--radius) border">
      <div className="bg-card flex flex-col justify-center px-6 pt-6 pb-7 sm:px-8 sm:pt-7 sm:pb-8">
        <div className="mb-4 flex items-center justify-between gap-3">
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
          className="text-foreground truncate text-4xl font-bold tracking-tight tabular-nums sm:text-5xl lg:text-4xl xl:text-5xl"
        >
          {format(liveStats.tokens)}
        </div>
      </div>

      <div className="bg-border grid grid-cols-2 gap-px">
        <div className="bg-card flex h-full flex-col justify-between gap-2 px-6 py-5 sm:px-8 sm:py-6">
          <span className="text-muted-foreground font-mono text-xs">
            {t("HOME.STATS.PANEL.REQUESTS")}
          </span>
          <div
            suppressHydrationWarning
            className="text-foreground truncate text-xl font-bold tabular-nums sm:text-2xl"
          >
            {format(liveStats.requests)}
          </div>
        </div>
        <div className="bg-card flex h-full flex-col justify-between gap-2 px-6 py-5 sm:px-8 sm:py-6">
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
            className="text-foreground truncate text-xl font-bold tabular-nums sm:text-2xl"
          >
            {format(liveStats.tpm)}
          </div>
        </div>
      </div>
    </div>
  );
}
