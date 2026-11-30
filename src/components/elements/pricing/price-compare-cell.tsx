"use client";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Icon } from "@/components/ui/icon";
import { fmtUnit, type PriceUnit } from "@/lib/api/model-modality";
import {
  isVerifiedOfficialComparison,
  type PublicPriceComparisonKind,
} from "@/lib/api/pricing";
import { cn } from "@/lib/utils";
import { discountPercent, formatPrice } from "@/lib/utils/format/number";
import { useTranslations } from "next-intl";
import { DiscountBadge } from "./discount-badge";

/**
 * Spec v2.3 §6.8: a fixed-width slot after the price for the "Save X%" badge.
 * An invisible two-digit badge sits in the same grid cell as the real one, so
 * the slot is exactly as wide in every row and every locale, and a column of
 * prices stays straight whether a row has a verified comparison or not.
 */
function BadgeSlot(props: { pct: number; alignRight: boolean }) {
  return (
    <span
      className={cn(
        "inline-grid shrink-0 *:[grid-area:1/1]",
        props.alignRight ? "justify-items-end" : "justify-items-start",
      )}
    >
      <DiscountBadge discountPct={88} className="invisible" />
      {props.pct > 0 && <DiscountBadge discountPct={props.pct} />}
    </span>
  );
}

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
  /** Reserve the fixed badge slot on the price line. Set it when any model in
   *  the list has a verified comparison, so every row lines up. */
  badgeSlot?: boolean;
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
        <span className="inline-flex items-center gap-1.5">
          <span className="font-semibold text-(--mx-accent)">$0.00</span>
          {props.badgeSlot && <BadgeSlot pct={0} alignRight={alignRight} />}
        </span>
      </div>
    );
  }

  if (props.unit === "dash" || props.value <= 0) {
    return (
      <span className="text-muted-foreground inline-flex items-center gap-1.5 font-mono">
        -{props.badgeSlot && <BadgeSlot pct={0} alignRight={alignRight} />}
      </span>
    );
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
        "flex flex-col gap-0.5 font-mono tabular-nums",
        alignRight ? "items-end" : "items-start",
        props.className,
      )}
    >
      <span className="inline-flex items-center gap-1.5">
        <span
          className={cn(
            props.emphasis
              ? "text-base font-bold text-(--mx-accent) sm:text-lg"
              : "text-foreground text-xs font-medium sm:text-sm",
          )}
        >
          {fmtUnit(props.value, props.unit, props.perCall)}
        </span>
        {props.badgeSlot && <BadgeSlot pct={pct} alignRight={alignRight} />}
      </span>

      {hasValidComparison && pct > 0 && props.original !== null && (
        <span className="flex flex-wrap items-center gap-1 text-xs">
          <Tooltip>
            <TooltipTrigger
              render={
                <span className="text-muted-foreground cursor-help line-through decoration-current/80" />
              }
            >
              {fmtUnit(props.original, props.unit, props.perCall)}
            </TooltipTrigger>
            <TooltipContent className="max-w-64 space-y-1 text-xs">
              <p className="font-semibold">
                {t("PRICING.COMPARE.OFFICIAL_LIST")}
              </p>
              <p className="opacity-85">
                {t("PRICING.COMPARE.OFFICIAL_TOOLTIP", {
                  date: props.checkedAt ? props.checkedAt.slice(0, 10) : "-",
                })}
              </p>
              <p className="truncate font-mono text-xs opacity-75">
                {props.sourceUrl}
              </p>
            </TooltipContent>
          </Tooltip>
          {!props.badgeSlot && <DiscountBadge discountPct={pct} />}
          {props.sourceUrl && (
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
        <span className="text-muted-foreground text-xs">
          {t("PRICING.COMPARE.CACHE_SHORT", {
            price: formatPrice(props.cacheRead),
          })}
        </span>
      )}
    </div>
  );
}
