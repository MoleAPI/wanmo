"use client";

import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import { CopyButton } from "@/components/elements/code/copy-button";
import { OwnPurposeBadge } from "@/components/elements/model/group-data-policy";
import {
  DiscountBadge,
  ZeroTrainBadge,
} from "@/components/elements/pricing/discount-badge";
import { PriceCompareCell } from "@/components/elements/pricing/price-compare-cell";
import { Icon } from "@/components/ui/icon";
import { usePricingBrowseQuery } from "@/hooks/models/pricing-hook";
import { Link } from "@/i18n/navigation";
import {
  deriveOutputModality,
  inputPriceUnit,
  outputPriceUnit,
} from "@/lib/api/model-modality";
import {
  catalogHasExplicitPublicOffers,
  getAvailablePublicTiers,
  modelMatchesPublicTier,
  resolveModelPricing,
  type ModelWithPublicPricing,
  type PublicPricingTier,
} from "@/lib/api/pricing";
import type { TranslationKey } from "@/lib/config/constants";
import { cn } from "@/lib/utils";
import { modelHref } from "@/lib/utils/base";
import { formatPrice, formatTokenCount } from "@/lib/utils/format/number";
import type { PricingCatalogModel } from "@/openapi";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";

type TierTab = PublicPricingTier | "free";

const TIER_META: Record<
  PublicPricingTier,
  { nameKey: TranslationKey; dotClass: string }
> = {
  default: { nameKey: "PRICING.TIERS.DEFAULT.NAME", dotClass: "bg-(--mx-ink)" },
  discount: {
    nameKey: "PRICING.TIERS.DISCOUNT.NAME",
    dotClass: "bg-(--mx-accent)",
  },
  relay: {
    nameKey: "PRICING.TIERS.RELAY.NAME",
    dotClass: "bg-(--wm-tier-relay)",
  },
  temp: { nameKey: "PRICING.TIERS.TEMP.NAME", dotClass: "bg-(--wm-tier-temp)" },
};

function rankFeatured(
  models: ModelWithPublicPricing<PricingCatalogModel>[],
  tab: TierTab,
): ModelWithPublicPricing<PricingCatalogModel>[] {
  const tierArg: PublicPricingTier | "all" = tab === "free" ? "all" : tab;
  return [...models].sort((a, b) => {
    const ra = resolveModelPricing(a, tierArg);
    const rb = resolveModelPricing(b, tierArg);
    if (tab === "discount" && rb.discountPct !== ra.discountPct) {
      return rb.discountPct - ra.discountPct;
    }
    const ta = a.type === "text" ? 0 : 1;
    const tb = b.type === "text" ? 0 : 1;
    if (ta !== tb) return ta - tb;
    return b.release_ts - a.release_ts;
  });
}

export function FeaturedPricingSection(props: {
  showPillars?: boolean;
  maxCards?: number;
  maxTableRows?: number;
  className?: string;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const browse = usePricingBrowseQuery();
  const showPillars = props.showPillars ?? true;
  const maxCards = props.maxCards ?? 6;
  const maxTableRows = props.maxTableRows ?? 8;

  const models = useMemo(
    () =>
      (browse.data?.models ??
        []) as ModelWithPublicPricing<PricingCatalogModel>[],
    [browse.data?.models],
  );

  const hasExplicitOffers = useMemo(
    () => catalogHasExplicitPublicOffers(models),
    [models],
  );

  const availableTiers = useMemo(
    () => getAvailablePublicTiers(models),
    [models],
  );

  const hasFreeModels = useMemo(() => models.some((m) => m.is_free), [models]);

  const tabs = useMemo<TierTab[]>(() => {
    const list: TierTab[] = [];
    // Put discount first if available for immediate value discovery, followed by default, relay, temp, free.
    const preferredOrder: PublicPricingTier[] = [
      "discount",
      "default",
      "relay",
      "temp",
    ];
    for (const tier of preferredOrder) {
      if (availableTiers.includes(tier)) list.push(tier);
    }
    if (hasFreeModels) list.push("free");
    return list.length > 0 ? list : ["default"];
  }, [availableTiers, hasFreeModels]);

  const [selectedTab, setSelectedTab] = useState<TierTab | null>(null);

  const activeTab: TierTab = useMemo(() => {
    if (selectedTab && tabs.includes(selectedTab)) return selectedTab;
    // Pick the first tab that actually has matching models so the preview is never empty.
    for (const candidate of tabs) {
      if (candidate === "free") {
        if (hasFreeModels) return "free";
      } else if (
        models.some((m) =>
          modelMatchesPublicTier(m, candidate, hasExplicitOffers),
        )
      ) {
        return candidate;
      }
    }
    return tabs[0] ?? "default";
  }, [selectedTab, tabs, hasFreeModels, models, hasExplicitOffers]);

  const matchedModels = useMemo(() => {
    const filtered =
      activeTab === "free"
        ? models.filter((m) => m.is_free)
        : models.filter(
            (m) =>
              !m.is_free &&
              modelMatchesPublicTier(m, activeTab, hasExplicitOffers),
          );
    const effective =
      filtered.length > 0 ? filtered : models.filter((m) => !m.is_free);
    return rankFeatured(effective, activeTab);
  }, [models, activeTab, hasExplicitOffers]);

  const cards = matchedModels.slice(0, maxCards);
  const tableRows =
    matchedModels.length > 6 ? matchedModels.slice(0, maxTableRows) : [];
  const resolveTier: PublicPricingTier | "all" =
    activeTab === "free" ? "all" : activeTab;

  return (
    <section
      className={cn(
        "matrix-rule matrix-surface relative z-10 py-16 lg:py-24",
        props.className,
      )}
    >
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-2">
            <span className="matrix-kicker font-mono text-[11px] font-medium tracking-[0.18em] uppercase">
              {t("HOME.PRICING_PREVIEW.KICKER")}
            </span>
            <h2 className="font-display text-foreground text-2xl leading-[1.15] font-bold tracking-tight sm:text-3xl">
              {t("HOME.PRICING_PREVIEW.TITLE")}
            </h2>
            <p className="font-sans text-sm leading-relaxed text-(--wm-text-secondary)">
              {t("HOME.PRICING_PREVIEW.SUBTITLE")}
            </p>
          </div>
          <span className="text-muted-foreground font-mono text-[11px] tracking-[0.12em] uppercase">
            USD / 1M Tokens
          </span>
        </div>

        {showPillars && (
          <div className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="matrix-hud-card p-5">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="font-display text-foreground text-base font-bold">
                  {t("HOME.PRICING_PREVIEW.FREE_TITLE")}
                </h3>
                <span className="rounded-[2px] bg-(--wm-free-bg) px-1.5 py-0.5 font-mono text-[10px] font-semibold text-(--wm-free-text)">
                  $0
                </span>
              </div>
              <p className="font-sans text-xs leading-relaxed text-(--wm-text-secondary) sm:text-sm">
                {t("HOME.PRICING_PREVIEW.FREE_DESC")}
              </p>
            </div>
            <div className="matrix-hud-card p-5">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="font-display text-foreground text-base font-bold">
                  {t("HOME.PRICING_PREVIEW.PAYG_TITLE")}
                </h3>
                <span className="font-mono text-[10px] tracking-wider text-(--mx-ink) uppercase">
                  PAYG
                </span>
              </div>
              <p className="font-sans text-xs leading-relaxed text-(--wm-text-secondary) sm:text-sm">
                {t("HOME.PRICING_PREVIEW.PAYG_DESC")}
              </p>
            </div>
            <div className="matrix-hud-card p-5">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="font-display text-foreground text-base font-bold">
                  {t("HOME.PRICING_PREVIEW.TIERS_TITLE")}
                </h3>
                <span className="font-mono text-[10px] tracking-wider text-(--mx-ink) uppercase">
                  X-Group
                </span>
              </div>
              <p className="font-sans text-xs leading-relaxed text-(--wm-text-secondary) sm:text-sm">
                {t("HOME.PRICING_PREVIEW.TIERS_DESC")}
              </p>
            </div>
          </div>
        )}

        {/* Interactive 4-tier + :free switcher */}
        <div
          role="tablist"
          aria-label={t("HOME.PRICING_PREVIEW.KICKER")}
          className="mb-6 flex gap-2 overflow-x-auto pb-1"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab;
            if (tab === "free") {
              return (
                <button
                  key="free"
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedTab("free")}
                  className={cn(
                    "inline-flex min-h-10 shrink-0 items-center gap-2 rounded-[2px] border px-3.5 py-2 font-mono text-xs transition-colors",
                    active
                      ? "border-(--mx-accent) bg-(--wm-free-bg) font-semibold text-(--wm-free-text)"
                      : "border-border bg-card hover:text-foreground text-(--wm-text-secondary) hover:border-(--mx-line-strong)",
                  )}
                >
                  <Icon name="gift" className="h-3.5 w-3.5" />
                  <span>{t("MODELS.TABLE.FREE")}</span>
                  <span className="text-[10px] opacity-75">:free</span>
                </button>
              );
            }
            const meta = TIER_META[tab];
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedTab(tab)}
                className={cn(
                  "inline-flex min-h-10 shrink-0 items-center gap-2 rounded-[2px] border px-3.5 py-2 font-mono text-xs transition-colors",
                  active
                    ? "text-foreground border-(--mx-accent) bg-(--mx-soft) font-semibold"
                    : "border-border bg-card hover:text-foreground text-(--wm-text-secondary) hover:border-(--mx-line-strong)",
                )}
              >
                <span
                  className={cn("h-1.5 w-1.5 rounded-full", meta.dotClass)}
                />
                <span>{t(meta.nameKey)}</span>
                <span className="text-muted-foreground text-[10px]">{tab}</span>
              </button>
            );
          })}
        </div>

        {/* 4–6 Flagship comparison cards */}
        {cards.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map((model) => {
              const resolved = resolveModelPricing(model, resolveTier);
              const modality = deriveOutputModality(model);
              const ctx =
                model.metadata?.contextWindow ?? model.metadata?.maxInputTokens;
              const isFixed =
                model.is_fixed_price ||
                resolved.unit === "usd_per_call" ||
                resolved.unit === "usd_per_image";
              const inUnit = inputPriceUnit(modality, isFixed);
              const outUnit = outputPriceUnit(modality, isFixed);

              return (
                <div
                  key={model.model_name}
                  className="matrix-hud-card matrix-hover flex flex-col gap-3 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <VendorIcon
                        vendor={model.vendor}
                        size={18}
                        className="shrink-0"
                      />
                      <Link
                        href={modelHref(model.model_name, model.vendor)}
                        prefetch={false}
                        className="text-foreground truncate font-mono text-xs font-semibold hover:text-(--mx-ink) sm:text-sm"
                      >
                        {model.model_name}
                      </Link>
                      <CopyButton
                        text={model.model_name}
                        iconSize="h-3 w-3"
                        className="text-muted-foreground flex size-6 shrink-0 items-center justify-center rounded-[2px] transition-colors hover:text-(--mx-accent)"
                      />
                    </div>
                    <DiscountBadge
                      isFree={resolved.isFree}
                      discountPct={resolved.discountPct}
                    />
                  </div>

                  <div className="text-muted-foreground flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                    <span>{model.vendor}</span>
                    {ctx ? (
                      <>
                        <span>·</span>
                        <span>
                          {formatTokenCount(ctx, locale)}{" "}
                          {t("MODELS.LIST.CONTEXT")}
                        </span>
                      </>
                    ) : null}
                    {resolved.tier && resolved.tier !== "free" && (
                      <>
                        <span>·</span>
                        <span className="border-border text-foreground/80 rounded-[2px] border px-1 py-0.5">
                          {resolved.tier}
                        </span>
                      </>
                    )}
                    <ZeroTrainBadge policy={resolved.trainingPolicy} compact />
                    <OwnPurposeBadge ownPurpose={model.own_purpose} />
                  </div>

                  <div className="border-border mt-auto grid grid-cols-2 gap-3 border-t pt-3">
                    {isFixed ? (
                      <div className="col-span-2">
                        <div className="text-muted-foreground mb-1 font-mono text-[10px] tracking-wider uppercase">
                          {t("MODELS.DETAIL.PRICING")}
                        </div>
                        <PriceCompareCell
                          value={resolved.fixed}
                          original={resolved.comparisonFixed}
                          comparisonKind={resolved.comparisonKind}
                          sourceUrl={resolved.comparisonSourceUrl}
                          checkedAt={resolved.comparisonCheckedAt}
                          unit={outUnit === "dash" ? inUnit : outUnit}
                          perCall
                          isFree={resolved.isFree}
                          align="left"
                          emphasis
                        />
                      </div>
                    ) : (
                      <>
                        <div>
                          <div className="text-muted-foreground mb-1 font-mono text-[10px] tracking-wider uppercase">
                            {t("MODELS.TABLE.INPUT")}
                          </div>
                          <PriceCompareCell
                            value={resolved.input}
                            original={resolved.comparisonInput}
                            comparisonKind={resolved.comparisonKind}
                            sourceUrl={resolved.comparisonSourceUrl}
                            checkedAt={resolved.comparisonCheckedAt}
                            unit={inUnit}
                            isFree={resolved.isFree}
                            cacheRead={resolved.cacheRead}
                            align="left"
                            emphasis
                          />
                        </div>
                        <div>
                          <div className="text-muted-foreground mb-1 font-mono text-[10px] tracking-wider uppercase">
                            {t("MODELS.TABLE.OUTPUT")}
                          </div>
                          <PriceCompareCell
                            value={resolved.output}
                            original={resolved.comparisonOutput}
                            comparisonKind={resolved.comparisonKind}
                            sourceUrl={resolved.comparisonSourceUrl}
                            checkedAt={resolved.comparisonCheckedAt}
                            unit={outUnit}
                            isFree={resolved.isFree}
                            align="left"
                            emphasis
                          />
                        </div>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="matrix-hud-card text-muted-foreground p-6 text-center font-mono text-xs">
            {t("HOME.PRICING_PREVIEW.EMPTY_FALLBACK")}
          </div>
        )}

        {/* Compact comparison table (desktop only, shown when models > 6, capped at 8 rows) */}
        {tableRows.length > 0 && (
          <div className="matrix-hud-card mt-6 hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left font-mono text-xs">
                <thead>
                  <tr className="border-border text-muted-foreground border-b bg-(--mx-bar) text-[10px] tracking-[0.14em] uppercase">
                    <th className="px-4 py-3 font-medium">
                      {t("HOME.PRICING_PREVIEW.COL_MODEL")}
                    </th>
                    <th className="px-3 py-3 text-right font-medium">
                      {t("MODELS.TABLE.CONTEXT")}
                    </th>
                    <th className="px-3 py-3 text-right font-medium">
                      {t("MODELS.TABLE.INPUT")}
                    </th>
                    <th className="px-3 py-3 text-right font-medium">
                      {t("MODELS.TABLE.OUTPUT")}
                    </th>
                    <th className="px-3 py-3 text-right font-medium">
                      {t("HOME.PRICING_PREVIEW.COL_CACHE")}
                    </th>
                    <th className="px-4 py-3 text-right font-medium">
                      {t("HOME.PRICING_PREVIEW.COL_POLICY")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-border divide-y">
                  {tableRows.map((model) => {
                    const resolved = resolveModelPricing(model, resolveTier);
                    const modality = deriveOutputModality(model);
                    const ctx =
                      model.metadata?.contextWindow ??
                      model.metadata?.maxInputTokens;
                    const isFixed =
                      model.is_fixed_price ||
                      resolved.unit === "usd_per_call" ||
                      resolved.unit === "usd_per_image";
                    return (
                      <tr
                        key={model.model_name}
                        className="hover:bg-muted/40 transition-colors"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <VendorIcon vendor={model.vendor} size={16} />
                            <Link
                              href={modelHref(model.model_name, model.vendor)}
                              prefetch={false}
                              className="text-foreground max-w-60 truncate font-semibold hover:text-(--mx-ink)"
                            >
                              {model.model_name}
                            </Link>
                            <CopyButton
                              text={model.model_name}
                              iconSize="h-3 w-3"
                              className="text-muted-foreground flex size-5 shrink-0 items-center justify-center hover:text-(--mx-accent)"
                            />
                            <DiscountBadge
                              isFree={resolved.isFree}
                              discountPct={resolved.discountPct}
                            />
                          </div>
                        </td>
                        <td className="text-muted-foreground px-3 py-3 text-right tabular-nums">
                          {formatTokenCount(ctx, locale)}
                        </td>
                        <td className="px-3 py-3 text-right">
                          <PriceCompareCell
                            value={isFixed ? resolved.fixed : resolved.input}
                            original={
                              isFixed
                                ? resolved.comparisonFixed
                                : resolved.comparisonInput
                            }
                            comparisonKind={resolved.comparisonKind}
                            sourceUrl={resolved.comparisonSourceUrl}
                            checkedAt={resolved.comparisonCheckedAt}
                            unit={inputPriceUnit(modality, isFixed)}
                            perCall={isFixed}
                            isFree={resolved.isFree}
                          />
                        </td>
                        <td className="px-3 py-3 text-right">
                          <PriceCompareCell
                            value={isFixed ? 0 : resolved.output}
                            original={
                              isFixed ? null : resolved.comparisonOutput
                            }
                            comparisonKind={resolved.comparisonKind}
                            sourceUrl={resolved.comparisonSourceUrl}
                            checkedAt={resolved.comparisonCheckedAt}
                            unit={outputPriceUnit(modality, isFixed)}
                            perCall={isFixed}
                            isFree={resolved.isFree}
                          />
                        </td>
                        <td className="text-muted-foreground px-3 py-3 text-right tabular-nums">
                          {resolved.cacheRead != null && resolved.cacheRead > 0
                            ? formatPrice(resolved.cacheRead)
                            : "-"}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <ZeroTrainBadge
                              policy={resolved.trainingPolicy}
                              compact
                            />
                            <OwnPurposeBadge ownPurpose={model.own_purpose} />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <p className="text-muted-foreground max-w-2xl font-sans text-xs leading-relaxed">
            {t("HOME.PRICING_PREVIEW.TABLE_NOTE")}
          </p>
          <Link
            href="/models"
            className="matrix-cta-ghost inline-flex h-10 shrink-0 items-center gap-2 px-5 font-mono text-xs font-bold tracking-[0.12em] uppercase"
          >
            <span>{t("HOME.PRICING_PREVIEW.CTA_ALL")}</span>
            <Icon name="arrow-right" className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
