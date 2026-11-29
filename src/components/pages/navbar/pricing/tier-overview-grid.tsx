"use client";

import { CopyButton } from "@/components/elements/code/copy-button";
import { Icon } from "@/components/ui/icon";
import { InfoPopover } from "@/components/ui/popover";
import { Link } from "@/i18n/navigation";
import { usePricingBrowseQuery } from "@/hooks/models/pricing-hook";
import {
  getAvailablePublicTiers,
  getPublicOffers,
  type ModelWithPublicPricing,
  type PublicPricingTier,
} from "@/lib/api/pricing";
import {
  PRICE_BAND_PRESET_LABEL_KEYS,
  PRICE_BAND_PRESETS,
  priceBandRangeLabel,
} from "@/lib/api/price-band";
import type { TranslationKey } from "@/lib/config/constants";
import { cn } from "@/lib/utils";
import type { PricingCatalogModel } from "@/openapi";
import { useTranslations } from "next-intl";
import { useMemo } from "react";

type TierCardConfig = {
  tier: PublicPricingTier;
  nameKey: TranslationKey;
  summaryKey: TranslationKey;
  detailKey: TranslationKey;
  dotClass: string;
  accentClass: string;
};

const TIER_CONFIGS: Record<PublicPricingTier, TierCardConfig> = {
  default: {
    tier: "default",
    nameKey: "PRICING.TIERS.DEFAULT.NAME",
    summaryKey: "PRICING.TIERS.DEFAULT.SUMMARY",
    detailKey: "PRICING.TIERS.DEFAULT.DETAIL",
    dotClass: "bg-(--mx-ink)",
    accentClass: "border-(--mx-line-strong)",
  },
  discount: {
    tier: "discount",
    nameKey: "PRICING.TIERS.DISCOUNT.NAME",
    summaryKey: "PRICING.TIERS.DISCOUNT.SUMMARY",
    detailKey: "PRICING.TIERS.DISCOUNT.DETAIL",
    dotClass: "bg-(--mx-accent)",
    accentClass: "border-(--mx-accent)/60",
  },
  relay: {
    tier: "relay",
    nameKey: "PRICING.TIERS.RELAY.NAME",
    summaryKey: "PRICING.TIERS.RELAY.SUMMARY",
    detailKey: "PRICING.TIERS.RELAY.DETAIL",
    dotClass: "bg-(--wm-tier-relay)",
    accentClass: "border-(--wm-tier-relay)/35",
  },
  temp: {
    tier: "temp",
    nameKey: "PRICING.TIERS.TEMP.NAME",
    summaryKey: "PRICING.TIERS.TEMP.SUMMARY",
    detailKey: "PRICING.TIERS.TEMP.DETAIL",
    dotClass: "bg-(--wm-tier-temp)",
    accentClass: "border-(--wm-tier-temp)/35",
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
    <div className="mb-12 space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <span className="matrix-kicker font-mono text-[11px] font-medium tracking-[0.18em] uppercase">
            {t("PRICING.TIERS.KICKER")}
          </span>
          <h2 className="font-display text-foreground text-2xl font-bold tracking-tight">
            {t("PRICING.TIERS.TITLE")}
          </h2>
        </div>
        <span className="text-muted-foreground font-mono text-[11px]">
          Header: X-Group
        </span>
      </div>

      <div
        className={cn(
          "grid grid-cols-1 gap-3 sm:grid-cols-2",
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
                "matrix-hud-card flex flex-col gap-2 p-4",
                cfg.accentClass,
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={cn(
                      "h-2 w-2 shrink-0 rounded-full",
                      cfg.dotClass,
                    )}
                  />
                  <h3 className="font-display text-foreground truncate text-sm font-bold">
                    {t(cfg.nameKey)}
                  </h3>
                  <InfoPopover text={t(cfg.detailKey)} />
                </div>
                {stat && (
                  <span className="text-muted-foreground shrink-0 font-mono text-[11px] tabular-nums">
                    {stat.minRatio === stat.maxRatio
                      ? `${stat.minRatio}x`
                      : `${stat.minRatio}x–${stat.maxRatio}x`}
                  </span>
                )}
              </div>

              <p className="font-sans text-xs leading-snug text-(--wm-text-secondary)">
                {t(cfg.summaryKey)}
              </p>

              <div className="border-border bg-background/70 mt-auto flex items-center justify-between gap-2 rounded-[2px] border px-2.5 py-1 font-mono text-[11px]">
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

      {/* Price bands: the user picks the lane, the data shows the ratio. */}
      <div className="matrix-hud-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[11px]">
          <span className="font-semibold tracking-wider text-(--mx-ink) uppercase">
            {t("PRICING.TIERS.BANDS_TITLE")}
          </span>
          {PRICE_BAND_PRESETS.map((preset) => {
            const range = priceBandRangeLabel(preset);
            return (
              <span key={preset.id} className="text-foreground">
                {t(PRICE_BAND_PRESET_LABEL_KEYS[preset.id])}
                {range && (
                  <span className="text-muted-foreground ml-1">{range}</span>
                )}
              </span>
            );
          })}
        </div>
        <Link
          href="/token"
          className="matrix-link inline-flex shrink-0 items-center gap-1 font-mono text-xs"
        >
          {t("PRICING.TIERS.BANDS_CTA")}
          <Icon name="arrow-right" className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
