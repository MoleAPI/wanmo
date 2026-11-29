"use client";

import { CopyButton } from "@/components/elements/code/copy-button";
import { usePricingBrowseQuery } from "@/hooks/models/pricing-hook";
import {
  getAvailablePublicTiers,
  getPublicOffers,
  type ModelWithPublicPricing,
  type PublicPricingTier,
} from "@/lib/api/pricing";
import type { TranslationKey } from "@/lib/config/constants";
import { cn } from "@/lib/utils";
import type { PricingCatalogModel } from "@/openapi";
import { useTranslations } from "next-intl";
import { useMemo } from "react";

type TierCardConfig = {
  tier: PublicPricingTier;
  nameKey: TranslationKey;
  badgeKey: TranslationKey;
  summaryKey: TranslationKey;
  detailKey: TranslationKey;
  dotClass: string;
  accentClass: string;
};

const TIER_CONFIGS: Record<PublicPricingTier, TierCardConfig> = {
  default: {
    tier: "default",
    nameKey: "PRICING.TIERS.DEFAULT.NAME",
    badgeKey: "PRICING.TIERS.DEFAULT.BADGE",
    summaryKey: "PRICING.TIERS.DEFAULT.SUMMARY",
    detailKey: "PRICING.TIERS.DEFAULT.DETAIL",
    dotClass: "bg-(--mx-ink)",
    accentClass: "border-(--mx-line-strong)",
  },
  discount: {
    tier: "discount",
    nameKey: "PRICING.TIERS.DISCOUNT.NAME",
    badgeKey: "PRICING.TIERS.DISCOUNT.BADGE",
    summaryKey: "PRICING.TIERS.DISCOUNT.SUMMARY",
    detailKey: "PRICING.TIERS.DISCOUNT.DETAIL",
    dotClass: "bg-(--mx-accent)",
    accentClass: "border-(--mx-accent)/60",
  },
  relay: {
    tier: "relay",
    nameKey: "PRICING.TIERS.RELAY.NAME",
    badgeKey: "PRICING.TIERS.RELAY.BADGE",
    summaryKey: "PRICING.TIERS.RELAY.SUMMARY",
    detailKey: "PRICING.TIERS.RELAY.DETAIL",
    dotClass: "bg-(--wm-tier-relay)",
    accentClass: "border-(--wm-tier-relay)/40",
  },
  temp: {
    tier: "temp",
    nameKey: "PRICING.TIERS.TEMP.NAME",
    badgeKey: "PRICING.TIERS.TEMP.BADGE",
    summaryKey: "PRICING.TIERS.TEMP.SUMMARY",
    detailKey: "PRICING.TIERS.TEMP.DETAIL",
    dotClass: "bg-(--wm-tier-temp)",
    accentClass: "border-(--wm-tier-temp)/40",
  },
};

export function TierOverviewGrid() {
  const t = useTranslations();
  const browse = usePricingBrowseQuery();
  const models = useMemo(
    () =>
      (browse.data?.models ??
        []) as ModelWithPublicPricing<PricingCatalogModel>[],
    [browse.data?.models],
  );

  // Strict public whitelist: only show tiers returned by the backend (or standard 4 when legacy gateway has not deployed public_offers yet).
  const visibleTiers = useMemo(() => getAvailablePublicTiers(models), [models]);

  const tierStats = useMemo(() => {
    const map = new Map<
      PublicPricingTier,
      { count: number; minRatio: number; maxRatio: number }
    >();
    for (const model of models) {
      for (const offer of getPublicOffers(model)) {
        const cur = map.get(offer.tier);
        if (!cur) {
          map.set(offer.tier, {
            count: 1,
            minRatio: offer.ratio,
            maxRatio: offer.ratio,
          });
        } else {
          cur.count += 1;
          cur.minRatio = Math.min(cur.minRatio, offer.ratio);
          cur.maxRatio = Math.max(cur.maxRatio, offer.ratio);
        }
      }
    }
    return map;
  }, [models]);

  return (
    <div className="mb-14 space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <span className="matrix-kicker font-mono text-[11px] font-medium tracking-[0.18em] uppercase">
            {t("PRICING.TIERS.KICKER")}
          </span>
          <h2 className="font-display text-foreground text-2xl font-bold tracking-tight sm:text-3xl">
            {t("PRICING.TIERS.TITLE")}
          </h2>
          <p className="max-w-2xl font-sans text-sm leading-relaxed text-(--wm-text-secondary)">
            {t("PRICING.TIERS.SUBTITLE")}
          </p>
        </div>
        <span className="text-muted-foreground font-mono text-[11px]">
          Header: X-Group
        </span>
      </div>

      <div
        className={cn(
          "grid grid-cols-1 gap-4 sm:grid-cols-2",
          visibleTiers.length >= 4
            ? "lg:grid-cols-4"
            : visibleTiers.length === 3
              ? "lg:grid-cols-3"
              : "lg:grid-cols-2",
        )}
      >
        {visibleTiers.map((tier) => {
          const cfg = TIER_CONFIGS[tier];
          const stat = tierStats.get(tier);
          const headerSnippet = `X-Group: ${tier}`;
          return (
            <div
              key={tier}
              className={cn(
                "matrix-hud-card flex flex-col gap-3 p-5",
                cfg.accentClass,
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "h-2 w-2 shrink-0 rounded-full",
                      cfg.dotClass,
                    )}
                  />
                  <h3 className="font-display text-foreground text-base font-bold">
                    {t(cfg.nameKey)}
                  </h3>
                </div>
                <span className="border-border rounded-[2px] border bg-(--mx-soft) px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-(--mx-ink) uppercase">
                  {t(cfg.badgeKey)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                <code className="border-border bg-background/80 text-foreground rounded-[2px] border px-2 py-0.5">
                  {tier}
                </code>
                {stat && (
                  <span className="text-muted-foreground tabular-nums">
                    {stat.minRatio === stat.maxRatio
                      ? `${stat.minRatio}x`
                      : `${stat.minRatio}x–${stat.maxRatio}x`}
                  </span>
                )}
              </div>

              <p className="text-foreground/90 font-sans text-xs leading-relaxed font-medium">
                {t(cfg.summaryKey)}
              </p>

              <p className="font-sans text-xs leading-relaxed text-(--wm-text-secondary)">
                {t(cfg.detailKey)}
              </p>

              <div className="border-border bg-background/70 mt-auto flex items-center justify-between gap-2 rounded-[2px] border px-2.5 py-1.5 font-mono text-[11px]">
                <code className="text-muted-foreground truncate">
                  {headerSnippet}
                </code>
                <CopyButton
                  text={headerSnippet}
                  iconSize="h-3 w-3"
                  className="text-muted-foreground flex size-6 shrink-0 items-center justify-center rounded-[2px] hover:text-(--mx-accent)"
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Routing control modes */}
      <div className="matrix-hud-card divide-border grid grid-cols-1 divide-y md:grid-cols-3 md:divide-x md:divide-y-0">
        <div className="p-4">
          <div className="font-mono text-[11px] font-semibold text-(--mx-ink)">
            {t("PRICING.TIERS.CONTROL_AUTO_TITLE")}
          </div>
          <p className="mt-1 font-sans text-xs leading-relaxed text-(--wm-text-secondary)">
            {t("PRICING.TIERS.CONTROL_AUTO_DESC")}
          </p>
        </div>
        <div className="p-4">
          <div className="font-mono text-[11px] font-semibold text-(--mx-ink)">
            {t("PRICING.TIERS.CONTROL_PIN_TITLE")}
          </div>
          <p className="mt-1 font-sans text-xs leading-relaxed text-(--wm-text-secondary)">
            {t("PRICING.TIERS.CONTROL_PIN_DESC")}
          </p>
        </div>
        <div className="p-4">
          <div className="font-mono text-[11px] font-semibold text-(--mx-ink)">
            {t("PRICING.TIERS.CONTROL_HEADER_TITLE")}
          </div>
          <p className="mt-1 font-sans text-xs leading-relaxed text-(--wm-text-secondary)">
            {t("PRICING.TIERS.CONTROL_HEADER_DESC")}
          </p>
        </div>
      </div>
    </div>
  );
}
