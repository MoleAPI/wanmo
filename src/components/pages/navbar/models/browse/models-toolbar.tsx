"use client";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { useModelsFilter } from "@/hooks/ui/use-models-hook";
import { Link } from "@/i18n/navigation";
import type { PublicPricingTier } from "@/lib/api/pricing";
import type { TranslationKey } from "@/lib/config/constants";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { marketplaceCount } from "../directory/model-directory";
import { SortFilter } from "../filters/sort-filter";
import { ViewModeToggle } from "../filters/view-mode-toggle";

const TIER_LABEL_KEY: Record<PublicPricingTier, TranslationKey> = {
  default: "PRICING.TIERS.DEFAULT.NAME",
  discount: "PRICING.TIERS.DISCOUNT.NAME",
  relay: "PRICING.TIERS.RELAY.NAME",
  temp: "PRICING.TIERS.TEMP.NAME",
};

// Rendered twice (toolbar above lg, standalone below) so the two cannot drift.
export function SearchBox(props: { className: string }) {
  const t = useTranslations();
  const m = useModelsFilter();
  return (
    <SearchInput
      className={props.className}
      placeholder={t("MODELS.SEARCH_PLACEHOLDER")}
      value={m.search}
      onChange={m.setSearch}
    />
  );
}

export function SearchInput(props: {
  className: string;
  placeholder: string;
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <div className={props.className}>
      <Icon
        name="search"
        className="text-muted-foreground absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
      />
      <Input
        aria-label={props.placeholder}
        placeholder={props.placeholder}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        className="h-10 rounded-[2px] pl-10 text-base sm:h-9 sm:text-sm"
      />
    </div>
  );
}

export function ResetFiltersButton(props: {
  activeFilterCount: number;
  onReset: () => void;
}) {
  const t = useTranslations();
  return (
    <Button
      variant="default"
      size="sm"
      onClick={props.onReset}
      className="h-9 rounded-[2px] px-2 lg:px-3"
    >
      <Icon name="filter-x" className="h-4 w-4 lg:mr-1.5" />
      <span className="hidden lg:inline">{t("MODELS.FILTER.RESET")}</span>
      {props.activeFilterCount > 0 && (
        <span className="bg-background/25 ml-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-none font-semibold">
          {props.activeFilterCount}
        </span>
      )}
    </Button>
  );
}

export function ModelsQuickFilterBar() {
  const t = useTranslations();
  const m = useModelsFilter();

  return (
    <div className="mt-2.5 flex items-center gap-2 overflow-x-auto pb-1 font-mono text-xs">
      {/* Four-tier segmented control */}
      <div
        role="group"
        aria-label={t("MODELS.FILTER.TIER_GROUP")}
        className="border-border bg-card flex shrink-0 items-center rounded-[2px] border p-0.5"
      >
        <button
          type="button"
          onClick={() => m.setSelectedTier("all")}
          aria-pressed={m.selectedTier === "all"}
          className={cn(
            "min-h-8 rounded-[2px] px-2.5 py-1 text-[11px] transition-colors",
            m.selectedTier === "all"
              ? "bg-(--mx-soft) font-semibold text-(--mx-accent)"
              : "hover:text-foreground text-(--wm-text-secondary)",
          )}
        >
          {t("MODELS.FILTER.TIER_ALL")}
        </button>
        {m.availableTiers.map((tier) => {
          const active = m.selectedTier === tier;
          return (
            <button
              key={tier}
              type="button"
              onClick={() => m.setSelectedTier(tier)}
              aria-pressed={active}
              className={cn(
                "min-h-8 rounded-[2px] px-2.5 py-1 text-[11px] transition-colors",
                active
                  ? "bg-(--mx-soft) font-semibold text-(--mx-accent)"
                  : "hover:text-foreground text-(--wm-text-secondary)",
              )}
            >
              <span>{t(TIER_LABEL_KEY[tier])}</span>
              <span className="ml-1 hidden text-[10px] opacity-70 sm:inline">
                {tier}
              </span>
            </button>
          );
        })}
      </div>

      {/* One-click Free only (:free) chip */}
      <button
        type="button"
        onClick={() => m.setFreeOnly(!m.freeOnly)}
        aria-pressed={m.freeOnly}
        className={cn(
          "inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-[2px] border px-3 py-1.5 text-[11px] transition-colors",
          m.freeOnly
            ? "border-(--mx-accent) bg-(--wm-free-bg) font-semibold text-(--wm-free-text)"
            : "border-border bg-card hover:text-foreground text-(--wm-text-secondary) hover:border-(--mx-line-strong)",
        )}
      >
        <Icon name="gift" className="h-3.5 w-3.5 shrink-0" />
        <span>{t("MODELS.FILTER.FREE_ONLY")}</span>
        <span className="text-[10px] tabular-nums opacity-80">
          ({m.freeCount})
        </span>
      </button>

      {/* One-click Discounted chip */}
      <button
        type="button"
        onClick={() => m.setDiscountedOnly(!m.discountedOnly)}
        aria-pressed={m.discountedOnly}
        className={cn(
          "inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-[2px] border px-3 py-1.5 text-[11px] transition-colors",
          m.discountedOnly
            ? "border-(--mx-accent) bg-(--wm-discount-bg) font-semibold text-(--wm-discount-text)"
            : "border-border bg-card hover:text-foreground text-(--wm-text-secondary) hover:border-(--mx-line-strong)",
        )}
      >
        <Icon name="zap" className="h-3.5 w-3.5 shrink-0" />
        <span>{t("MODELS.FILTER.DISCOUNT_CHIP")}</span>
        {m.discountedCount > 0 && (
          <span className="text-[10px] tabular-nums opacity-80">
            ({m.discountedCount})
          </span>
        )}
      </button>
    </div>
  );
}

export function ModelsToolbar(props: {
  showReset: boolean;
  activeFilterCount: number;
  onReset: () => void;
}) {
  const t = useTranslations();
  const total = useModelsFilter().models.length;
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <div className="mr-2 basis-full @5xl:basis-auto">
        <h1 className="text-lg font-semibold tracking-tight sm:text-xl">
          {total > 0
            ? t("MODELS.MARKET.H1", { count: marketplaceCount(total) })
            : t("MODELS.MARKET.H1_NO_COUNT")}
        </h1>
        <p className="text-muted-foreground mt-0.5 text-xs sm:text-sm">
          {t("MODELS.MARKET.SUBTITLE")}
        </p>
      </div>
      <div className="ml-auto flex flex-1 items-center justify-end gap-2">
        {props.showReset && (
          <ResetFiltersButton
            activeFilterCount={props.activeFilterCount}
            onReset={props.onReset}
          />
        )}
        <SearchBox className="relative hidden w-full max-w-xs lg:block" />
        <Button
          variant="outline"
          size="sm"
          nativeButton={false}
          render={<Link href="/compare" />}
          className="h-9 rounded-[2px] px-2 lg:px-3"
          aria-label={t("MODELS.COMPARE.BADGE")}
        >
          <Icon name="chart-column" className="h-4 w-4 lg:mr-1.5" />
          <span className="hidden lg:inline">{t("MODELS.COMPARE.BADGE")}</span>
        </Button>
        <SortFilter />
        <ViewModeToggle />
      </div>
    </div>
  );
}
