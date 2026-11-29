"use client";

import { usePricingCountsQuery } from "@/hooks/models/pricing-hook";
import { APP_VALUES } from "@/lib/config/constants";
import { useTranslations } from "next-intl";

/** Below this the catalog is cold-starting, so copy drops the count. */
export const COLD_START_MIN_MODELS = 10;

export function HeroSubtitle() {
  const t = useTranslations();
  const modelCount = usePricingCountsQuery().data?.models ?? 0;
  const showModelCount = modelCount >= COLD_START_MIN_MODELS;

  return (
    <p
      suppressHydrationWarning
      className="max-w-xl font-sans text-sm leading-relaxed font-normal text-(--wm-text-secondary) sm:text-[15px]"
    >
      {showModelCount
        ? t("HOME.HERO.SUBTITLE", {
            modelCount: String(modelCount),
            ...APP_VALUES,
          })
        : t("HOME.HERO.SUBTITLE_COLD", APP_VALUES)}
    </p>
  );
}
