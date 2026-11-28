"use client";

import { usePricingCountsQuery } from "@/hooks/models/pricing-hook";
import { APP_VALUES } from "@/lib/config/constants";
import { useTranslations } from "next-intl";

const COLD_START_MIN_MODELS = 20;

export function HeroSubtitle() {
  const t = useTranslations();
  const modelCount = usePricingCountsQuery().data?.models ?? 0;
  const showModelCount = modelCount >= COLD_START_MIN_MODELS;

  return (
    <p
      suppressHydrationWarning
      className="mx-auto max-w-xl font-sans text-base leading-relaxed font-normal text-(--wm-text-secondary) lg:mx-0"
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
