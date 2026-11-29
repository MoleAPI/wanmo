"use client";

import { COLD_START_MIN_MODELS } from "@/components/pages/navbar/home/hero-subtitle";
import { usePricingCountsQuery } from "@/hooks/models/pricing-hook";
import { useTranslations } from "next-intl";

/**
 * "Why Wanmo" in one row: three anchors, each a bold claim plus one line.
 * No icons, no prose, semantic tokens only.
 */
export function HeroValueStrip() {
  const t = useTranslations();
  const modelCount = usePricingCountsQuery().data?.models ?? 0;
  const catalogDesc =
    modelCount >= COLD_START_MIN_MODELS
      ? t("HOME.HERO.VALUE.CATALOG.DESC", { modelCount: String(modelCount) })
      : t("HOME.HERO.VALUE.CATALOG.DESC_COLD");

  const anchors = [
    { title: t("HOME.HERO.VALUE.CATALOG.TITLE"), desc: catalogDesc },
    {
      title: t("HOME.HERO.VALUE.PURE.TITLE"),
      desc: t("HOME.HERO.VALUE.PURE.DESC"),
    },
    {
      title: t("HOME.HERO.VALUE.FAILOVER.TITLE"),
      desc: t("HOME.HERO.VALUE.FAILOVER.DESC"),
    },
  ];

  return (
    <ul className="border-border grid max-w-xl grid-cols-1 gap-3 border-t pt-4 sm:grid-cols-3 sm:gap-0">
      {anchors.map((a, i) => (
        <li
          key={i}
          className="border-border min-w-0 sm:border-l sm:px-4 sm:first:border-l-0 sm:first:pl-0"
        >
          <p className="text-foreground text-sm font-semibold">{a.title}</p>
          <p
            suppressHydrationWarning
            className="mt-0.5 text-xs leading-snug text-(--wm-text-secondary)"
          >
            {a.desc}
          </p>
        </li>
      ))}
    </ul>
  );
}
