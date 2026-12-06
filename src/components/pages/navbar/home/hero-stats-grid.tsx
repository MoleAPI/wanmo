"use client";

import { usePricingCountsQuery } from "@/hooks/models/pricing-hook";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";

/** OpenAI, Anthropic and Gemini wire formats (charter 10-2: static but true). */
const NATIVE_PROTOCOLS = 3;

/**
 * Charter 4.3: three borderless counts on the page itself, split by 1px
 * dividers. No card, no grid lines, no sub-labels. A count the API cannot
 * give (missing or 0) is not rendered, never a placeholder.
 */
export function HeroStatsGrid() {
  const t = useTranslations();
  const data = usePricingCountsQuery().data;
  const models = data?.models ?? 0;
  const vendors = data?.vendors ?? 0;

  const stats = [
    { label: t("HOME.STATS.MODELS"), value: models, display: String(models) },
    {
      label: t("HOME.STATS.PROVIDERS"),
      value: vendors,
      display: vendors > 1 ? `${vendors}+` : String(vendors),
    },
    {
      label: t("HOME.STATS.PROTOCOLS"),
      value: NATIVE_PROTOCOLS,
      display: String(NATIVE_PROTOCOLS),
    },
  ].filter((s) => s.value > 0);

  return (
    <ul className="divide-border mt-10 flex max-w-lg divide-x sm:mt-12">
      {stats.map((s) => (
        <li
          key={s.label}
          className="min-w-0 flex-1 px-4 first:pl-0 sm:flex-none sm:pr-8 sm:pl-8 sm:first:pl-0"
        >
          <Link href="/models" className="group block">
            {/* Counts come from the 5min pricing snapshot, which can refresh
                between the server render and hydration. The live client value
                wins (React error 418 otherwise). */}
            <span
              suppressHydrationWarning
              className="text-foreground block font-mono text-2xl font-semibold tabular-nums transition-colors group-hover:text-(--mx-accent) md:text-3xl"
            >
              {s.display}
            </span>
            <span className="text-muted-foreground mt-1 block text-sm">
              {s.label}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
