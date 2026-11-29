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
    <p className="text-muted-foreground mt-2 font-mono text-[11px]">
      {t("PRICING.COMPARE.OFFICIAL_LIST")}:{" "}
      <span className="text-foreground/80">{price}</span>
      {p.comparisonCheckedAt && (
        <>
          {" · "}
          {t("MODEL_SEO.OFFICIAL_CHECKED", {
            date: p.comparisonCheckedAt.slice(0, 10),
          })}
        </>
      )}
      {" · "}
      <a
        href={p.comparisonSourceUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="underline decoration-dotted underline-offset-2"
      >
        {t("PRICING.COMPARE.VS_OFFICIAL")}
      </a>
    </p>
  );
}
