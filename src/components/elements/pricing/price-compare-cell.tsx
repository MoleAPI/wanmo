"use client";

import { fmtUnit, type PriceUnit } from "@/lib/api/model-modality";
import {
  isVerifiedOfficialComparison,
  type PublicPriceComparisonKind,
} from "@/lib/api/pricing";
import { cn } from "@/lib/utils";
import { discountPercent } from "@/lib/utils/format/number";
import { useTranslations } from "next-intl";
import { DiscountBadge } from "./discount-badge";

export function PriceCompareCell(props: {
  value: number;
  original: number | null;
  comparisonKind?: PublicPriceComparisonKind | null;
  sourceUrl?: string | null;
  unit: PriceUnit;
  perCall?: boolean;
  isFree?: boolean;
  align?: "left" | "right";
  sharedDiscount?: boolean;
  usageTiered?: boolean;
}) {
  const t = useTranslations();
  if (props.isFree) {
    return (
      <span className="font-mono text-sm font-semibold text-(--mx-accent)">
        $0.00
      </span>
    );
  }

  if (props.usageTiered) {
    return (
      <span className="text-muted-foreground text-xs">
        {t("MODELS.PRICE.TIERED")}
      </span>
    );
  }

  if (props.unit === "dash" || props.value <= 0) {
    return <span className="text-muted-foreground font-mono">-</span>;
  }

  // Honesty redline: strikethrough and "Save X%" only against a verified
  // provider_official list price with its https source, never an internal
  // baseline.
  const hasValidComparison =
    isVerifiedOfficialComparison(props.comparisonKind, props.sourceUrl) &&
    props.original != null &&
    props.original > props.value;
  const pct = hasValidComparison
    ? discountPercent(props.value, props.original)
    : 0;

  return (
    <div
      className={cn(
        "flex flex-col font-mono tabular-nums",
        props.align === "left" ? "items-start" : "items-end",
      )}
    >
      <span className="text-foreground text-sm font-medium">
        {fmtUnit(props.value, props.unit, props.perCall)}
      </span>
      {hasValidComparison && pct > 0 && props.original !== null && (
        <span
          className={cn(
            "flex items-center gap-x-1 text-[11px] leading-[15px]",
            props.align === "left" ? "flex-wrap" : "w-max",
          )}
        >
          <s className="text-muted-foreground decoration-current/80">
            {fmtUnit(props.original, props.unit, props.perCall)}
          </s>
          {!props.sharedDiscount && (
            <DiscountBadge
              discountPct={pct}
              className="border-0 bg-transparent p-0 text-[11px] leading-[15px]"
            />
          )}
        </span>
      )}
    </div>
  );
}
