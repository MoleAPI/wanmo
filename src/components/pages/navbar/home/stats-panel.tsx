"use client";

import { Icon } from "@/components/ui/icon";
import { useLiveStats } from "@/hooks/ui/use-live-stats";
import { Link } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { statNumberClass } from "./stats-size";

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
 * Spec v2.5 item 1: compact padding so the card and the printer under it
 * sit level with the H1 (the hero grid is `lg:items-start`), and every number
 * steps its type size down by formatted length (stats-size.ts), so a
 * trillion-scale count stays whole on one line at 375, 1024 and 1280.
 *
 * Hydration (React #418): useLiveStats renders the prefetched snapshot on the
 * server and on the first client render, and only starts ticking inside its
 * effect, after hydration. Numbers format with the explicit page locale, so
 * the server runtime and the browser agree, on the digits and on the size
 * step they pick.
 */
export function StatsPanel() {
  const t = useTranslations();
  const locale = useLocale();
  const liveStats = useLiveStats();
  const format = (n: number) =>
    (Number.isFinite(n) && n > 0 ? Math.round(n) : 0).toLocaleString(locale);
  const tokens = format(liveStats.tokens);
  const requests = format(liveStats.requests);
  const tpm = format(liveStats.tpm);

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
