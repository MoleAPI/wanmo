"use client";

import { useLiveStats } from "@/hooks/ui/use-live-stats";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { useLocale, useTranslations } from "next-intl";

/**
 * Hero telemetry (charter 4.4): a plain card, one row of live counts, the
 * whole card links to /status. A count that is 0 or unavailable is hidden,
 * and with none left the card is not rendered. Mobile keeps only Tokens
 * served. The dot is static: it marks "live", it does not pulse.
 */
export function StatsPanel() {
  const t = useTranslations();
  const locale = useLocale();
  const liveStats = useLiveStats();

  const columns = [
    {
      key: "tokens",
      label: t("HOME.STATS.PANEL.TOKENS_SERVED"),
      value: liveStats.tokens,
    },
    {
      key: "requests",
      label: t("HOME.STATS.PANEL.REQUESTS"),
      value: liveStats.requests,
    },
    {
      key: "tpm",
      label: t("HOME.STATS.PANEL.TOKENS_MIN"),
      value: liveStats.tpm,
    },
  ].filter((c) => Number.isFinite(c.value) && c.value > 0);

  if (columns.length === 0) return null;
  // Mobile shows Tokens served alone, so without it the card is desktop-only.
  const hasTokens = columns.some((c) => c.key === "tokens");

  return (
    <Link
      href="/status"
      aria-label={t("HOME.STATS.PANEL.STATUS_LABEL")}
      className={cn(
        "border-border bg-card w-full gap-6 rounded-lg border px-5 py-4 transition-colors hover:border-(--mx-line-strong)",
        hasTokens ? "flex" : "hidden sm:flex",
      )}
    >
      {columns.map((c, i) => (
        <div
          key={c.key}
          className={cn(
            "min-w-0",
            c.key === "tokens" ? "flex-[1.4]" : "hidden flex-1 sm:block",
          )}
        >
          <span className="text-muted-foreground flex items-center gap-2 text-sm">
            {i === 0 && (
              <span
                aria-hidden
                className="size-1.5 shrink-0 rounded-full bg-(--mx-accent)"
              />
            )}
            <span className="truncate">{c.label}</span>
          </span>
          <span
            suppressHydrationWarning
            className="text-foreground mt-1 block truncate font-mono text-xl font-semibold tabular-nums sm:text-2xl"
          >
            {/* Explicit locale: without one, number formatting follows the
                server runtime in SSR and the browser on the client. */}
            {c.value.toLocaleString(locale)}
          </span>
        </div>
      ))}
    </Link>
  );
}
