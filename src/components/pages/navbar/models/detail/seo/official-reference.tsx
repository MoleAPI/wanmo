import {
  isVerifiedOfficialComparison,
  resolveModelPricing,
  type ModelWithPublicPricing,
} from "@/lib/api/pricing";
import { formatPrice } from "@/lib/utils/format/number";
import type { PricingCatalogDetail } from "@/openapi";
import { getTranslations } from "next-intl/server";

/** "Official list price" line, only for a verified provider_official
 *  comparison (https source + check date); never an estimate. */
export async function OfficialReference(props: {
  model: ModelWithPublicPricing<PricingCatalogDetail>;
}) {
  const p = resolveModelPricing(props.model);
  if (
    !isVerifiedOfficialComparison(p.comparisonKind, p.comparisonSourceUrl) ||
    !p.comparisonSourceUrl
  )
    return null;
  const t = await getTranslations();
  const price =
    p.comparisonFixed != null
      ? formatPrice(p.comparisonFixed)
      : [p.comparisonInput, p.comparisonOutput]
          .filter((v): v is number => v != null)
          .map(formatPrice)
          .join(" / ");
  if (!price) return null;
  return (
    <p className="text-muted-foreground flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-1 text-xs">
      <span>{t("PRICING.COMPARE.OFFICIAL_LIST")}</span>
      <span
        dir="ltr"
        className="text-foreground/80 font-mono whitespace-nowrap tabular-nums"
      >
        {price}
      </span>
      <a
        href={p.comparisonSourceUrl}
        target="_blank"
        rel="noopener noreferrer"
        title={
          p.comparisonCheckedAt
            ? t("MODEL_SEO.OFFICIAL_CHECKED", {
                date: p.comparisonCheckedAt.slice(0, 10),
              })
            : undefined
        }
        className="focus-visible:ring-ring rounded-sm underline decoration-dotted underline-offset-2 focus-visible:ring-2"
      >
        {t("PRICING.COMPARE.VS_OFFICIAL")}
      </a>
    </p>
  );
}
