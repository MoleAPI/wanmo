"use client";

import { Icon } from "@/components/ui/icon";
import type { PublicTrainingPolicy } from "@/lib/api/pricing";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

export function DiscountBadge(props: {
  isFree?: boolean;
  discountPct: number;
  compact?: boolean;
  className?: string;
}) {
  const t = useTranslations();

  if (props.isFree) {
    return (
      <span
        className={cn(
          "inline-flex shrink-0 items-center gap-1 rounded-[2px] border border-emerald-500/35 bg-(--wm-free-bg) px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-(--wm-free-text) uppercase",
          props.className,
        )}
      >
        <Icon name="gift" className="h-3 w-3 shrink-0" />
        <span className={props.compact ? "hidden sm:inline" : undefined}>
          {t("MODELS.TABLE.FREE")}
        </span>
      </span>
    );
  }

  if (!Number.isFinite(props.discountPct) || props.discountPct <= 0) {
    return null;
  }

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-[2px] border border-emerald-500/30 bg-(--wm-discount-bg) px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-(--wm-discount-text)",
        props.className,
      )}
    >
      {t("MODELS.TABLE.OFF", { pct: Math.round(props.discountPct) })}
    </span>
  );
}

/**
 * Honesty redline: renders positive Zero-Train badge ONLY when the backend
 * explicitly asserts training_policy === "no_training". Never guesses when unknown.
 */
export function ZeroTrainBadge(props: {
  policy: PublicTrainingPolicy | null | undefined;
  compact?: boolean;
  className?: string;
}) {
  const t = useTranslations();
  if (props.policy !== "no_training") return null;

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-[2px] border border-emerald-500/25 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-(--mx-ink)",
        props.className,
      )}
    >
      <Icon name="shield-check" className="h-3 w-3 shrink-0" />
      <span>
        {props.compact
          ? t("PRICING.BADGE.ZERO_TRAIN_SHORT")
          : t("PRICING.BADGE.ZERO_TRAIN")}
      </span>
    </span>
  );
}
