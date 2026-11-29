"use client";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Icon } from "@/components/ui/icon";
import { fmtUnit, type PriceUnit } from "@/lib/api/model-modality";
import type { PublicPriceComparisonKind } from "@/lib/api/pricing";
import { cn } from "@/lib/utils";
import { discountPercent, formatPrice } from "@/lib/utils/format/number";
import { useTranslations } from "next-intl";
import { DiscountBadge } from "./discount-badge";

export function PriceCompareCell(props: {
  value: number;
  original: number | null;
  comparisonKind?: PublicPriceComparisonKind | null;
  sourceUrl?: string | null;
  checkedAt?: string | null;
  unit: PriceUnit;
  perCall?: boolean;
  isFree?: boolean;
  cacheRead?: number | null;
  align?: "left" | "right";
  emphasis?: boolean;
  className?: string;
}) {
  const t = useTranslations();
  const alignRight = (props.align ?? "right") === "right";

  if (props.isFree) {
    return (
      <div
        className={cn(
          "flex flex-col gap-0.5 font-mono tabular-nums",
          alignRight ? "items-end" : "items-start",
          props.className,
        )}
      >
        <span className="font-semibold text-(--mx-accent)">$0.00</span>
      </div>
    );
  }

  if (props.unit === "dash" || props.value <= 0) {
    return <span className="text-muted-foreground font-mono">-</span>;
  }

  const hasValidComparison =
    props.comparisonKind != null &&
    props.original != null &&
    props.original > props.value;
  const pct = hasValidComparison
    ? discountPercent(props.value, props.original)
    : 0;

  const comparisonLabel =
    props.comparisonKind === "provider_official"
      ? t("PRICING.COMPARE.OFFICIAL_LIST")
      : t("PRICING.COMPARE.STANDARD_LIST");

  const tooltipBody =
    props.comparisonKind === "provider_official"
      ? t("PRICING.COMPARE.OFFICIAL_TOOLTIP", {
          date: props.checkedAt ? props.checkedAt.slice(0, 10) : "-",
        })
      : t("PRICING.COMPARE.STANDARD_TOOLTIP");

  return (
    <div
      className={cn(
        "flex flex-col gap-0.5 font-mono tabular-nums",
        alignRight ? "items-end" : "items-start",
        props.className,
      )}
    >
      <span
        className={cn(
          props.emphasis
            ? "text-base font-bold text-(--mx-accent) sm:text-lg"
            : "text-foreground text-xs font-medium sm:text-sm",
        )}
      >
        {fmtUnit(props.value, props.unit, props.perCall)}
      </span>

      {hasValidComparison && pct > 0 && props.original !== null && (
        <span className="flex flex-wrap items-center gap-1 text-[10px]">
          <Tooltip>
            <TooltipTrigger
              render={
                <span className="text-muted-foreground cursor-help line-through decoration-current/80" />
              }
            >
              {fmtUnit(props.original, props.unit, props.perCall)}
            </TooltipTrigger>
            <TooltipContent className="max-w-64 space-y-1 text-xs">
              <p className="font-semibold">{comparisonLabel}</p>
              <p className="opacity-85">{tooltipBody}</p>
              {props.comparisonKind === "provider_official" &&
                props.sourceUrl && (
                  <p className="truncate font-mono text-[10px] opacity-75">
                    {props.sourceUrl}
                  </p>
                )}
            </TooltipContent>
          </Tooltip>
          <DiscountBadge discountPct={pct} />
          {props.comparisonKind === "provider_official" && props.sourceUrl && (
            <a
              href={props.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="text-muted-foreground hover:text-foreground relative z-10 inline-flex items-center gap-0.5 underline decoration-dotted underline-offset-2"
            >
              {t("PRICING.COMPARE.VS_OFFICIAL")}
              <Icon name="external-link" className="size-2.5 shrink-0" />
            </a>
          )}
        </span>
      )}

      {props.cacheRead != null && props.cacheRead > 0 && (
        <span className="text-muted-foreground text-[10px]">
          {t("PRICING.COMPARE.CACHE_SHORT", {
            price: formatPrice(props.cacheRead),
          })}
        </span>
      )}
    </div>
  );
}
