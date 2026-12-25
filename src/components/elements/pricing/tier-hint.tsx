import type { ModelWithPublicPricing } from "@/lib/api/pricing";
import { cn } from "@/lib/utils";
import { formatTokenCount } from "@/lib/utils/format/number";
import { useLocale, useTranslations } from "next-intl";

/** The quoted price is the standard tier: says in words what else applies. */
export function TierHint(props: {
  model: Pick<ModelWithPublicPricing, "public_price" | "public_tiers">;
  className?: string;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const tiers = props.model.public_tiers ?? [];
  if (!props.model.public_price || tiers.length === 0) return null;
  const standard = tiers.find((tier) => tier.standard);
  const limit = standard?.max_len;
  const hints = [
    limit && !standard.min_len && tiers.some((tier) => tier.min_len === limit)
      ? `> ${formatTokenCount(limit, locale)}`
      : null,
    tiers.some((tier) => tier.min_len || tier.max_len) &&
      t("MODELS.PRICE.TIER_LONG_CONTEXT"),
    tiers.some((tier) => tier.time_based) && t("MODELS.PRICE.TIER_TIME"),
  ].filter(Boolean);
  if (hints.length === 0) return null;
  return (
    <span
      data-tier-hint=""
      className={cn("text-muted-foreground font-sans text-xs", props.className)}
    >
      {hints.join(" · ")}
    </span>
  );
}
