"use client";

import { tintClass, type Tint } from "@/components/elements/brand/tint";
import { Icon } from "@/components/ui/icon";
import { useLiveStats } from "@/hooks/ui/use-live-stats";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { useLocale, useTranslations } from "next-intl";

/** The three wire formats we speak natively. Brand names, not copy. */
const PROTOCOLS: readonly { name: string; tint: Tint }[] = [
  { name: "OpenAI", tint: "openai" },
  { name: "Anthropic", tint: "anthropic" },
  { name: "Gemini", tint: "google" },
];

/**
 * Hero live card (spec v2.3 §6.1), top of the right column: tokens served,
 * requests and tokens per minute, a breathing live dot and the three native
 * protocols as coloured pills. The whole card links to /status.
 *
 * Hydration (React #418): useLiveStats renders the prefetched snapshot on the
 * server and on the first client render, and only starts ticking inside its
 * effect, after hydration. A count that is 0 or unavailable is hidden, and
 * with none left the card is not rendered: no invented numbers on a cold
 * start. Mobile keeps only Tokens served.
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
        "wm-live-card group border-border bg-card w-full flex-col gap-4 rounded-lg border px-5 pt-5 pb-4 transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-(--mx-line-strong) hover:shadow-lg motion-reduce:hover:translate-y-0",
        hasTokens ? "flex" : "hidden sm:flex",
      )}
    >
      <div className="flex gap-6">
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
                  className="wm-live-pulse size-1.5 shrink-0 rounded-full bg-(--mx-accent)"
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
      </div>

      <div className="border-border flex items-center gap-2 border-t pt-3">
        {PROTOCOLS.map((p) => (
          <span
            key={p.name}
            className={cn(
              tintClass(p.tint),
              "wm-pill inline-flex h-6 items-center rounded-sm px-2 text-xs font-medium",
            )}
          >
            {p.name}
          </span>
        ))}
        <Icon
          name="arrow-right"
          aria-hidden
          className="text-muted-foreground ms-auto size-4 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:text-(--mx-accent) rtl:rotate-180"
        />
      </div>
    </Link>
  );
}
