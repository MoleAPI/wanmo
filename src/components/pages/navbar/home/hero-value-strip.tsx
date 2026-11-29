"use client";

import { Icon } from "@/components/ui/icon";
import { usePricingCountsQuery } from "@/hooks/models/pricing-hook";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

/** Below this the catalog is cold-starting, so the first anchor drops the
 *  count. */
export const COLD_START_MIN_MODELS = 10;

/** The lead phrase of each anchor is the `<b>` tag in its message. */
const lead = (chunks: ReactNode) => (
  <span className="text-foreground font-semibold">{chunks}</span>
);

/**
 * Charter 4.3: three hard facts, each a check, a bold lead phrase and a few
 * plain words. Stacked on mobile, one row with 1px dividers from `md`.
 */
export function HeroValueStrip() {
  const t = useTranslations();
  const modelCount = usePricingCountsQuery().data?.models ?? 0;

  const anchors = [
    modelCount >= COLD_START_MIN_MODELS
      ? t.rich("HOME.HERO.PILLARS.MODELS", {
          modelCount: String(modelCount),
          b: lead,
        })
      : t.rich("HOME.HERO.PILLARS.MODELS_COLD", { b: lead }),
    t.rich("HOME.HERO.PILLARS.PASSTHROUGH", { b: lead }),
    t.rich("HOME.HERO.PILLARS.FAILOVER", { b: lead }),
  ];

  return (
    <ul className="mt-8 flex flex-col gap-2 text-base text-(--wm-text-secondary) md:flex-row md:flex-wrap md:items-center md:gap-y-2">
      {anchors.map((anchor, i) => (
        <li
          key={i}
          suppressHydrationWarning
          className="border-border flex items-start gap-2 md:items-center md:border-l md:px-6 md:whitespace-nowrap md:first:border-l-0 md:first:pl-0"
        >
          <Icon
            name="check"
            className="mt-1 size-4 shrink-0 text-(--mx-accent) md:mt-0"
            aria-hidden
          />
          <span>{anchor}</span>
        </li>
      ))}
    </ul>
  );
}
