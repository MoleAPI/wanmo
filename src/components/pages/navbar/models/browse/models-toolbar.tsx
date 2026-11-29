"use client";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { useModelsFilter } from "@/hooks/ui/use-models-hook";
import { Link } from "@/i18n/navigation";
import { showFreeSurfaces } from "@/lib/api/pricing";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { marketplaceCount } from "../directory/model-directory";
import { SortFilter } from "../filters/sort-filter";
import { ViewModeToggle } from "../filters/view-mode-toggle";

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
  // One public price per model: no lane switcher. Each chip renders only when
  // it can match something, so an empty catalog slice never gets a button.
  const showFree = showFreeSurfaces(m.freeCount);
  const showDiscounted = m.discountedCount > 0;
  if (!showFree && !showDiscounted) return null;

  return (
    <div className="mt-2.5 flex items-center gap-2 overflow-x-auto pb-1 font-mono text-xs">
      {showFree && (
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
      )}

      {/* Verified provider_official discounts only. */}
      {showDiscounted && (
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
          <span className="text-[10px] tabular-nums opacity-80">
            ({m.discountedCount})
          </span>
        </button>
      )}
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
