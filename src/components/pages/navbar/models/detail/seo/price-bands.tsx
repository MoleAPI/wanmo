import { PriceCompareCell } from "@/components/elements/pricing/price-compare-cell";
import { Link } from "@/i18n/navigation";
import type { PriceUnit } from "@/lib/api/model-modality";
import {
  getPublicOffers,
  resolveModelPricing,
  type ModelWithPublicPricing,
  type PublicPriceOffer,
} from "@/lib/api/pricing";
import { PRICE_BAND_PRESET_LABEL_KEYS } from "@/lib/api/price-band";
import { formatPrice } from "@/lib/utils/format/number";
import type { PricingCatalogDetail } from "@/openapi";
import { getTranslations } from "next-intl/server";
import { SeoSubheading } from "./seo-heading";

function offerUnit(offer: PublicPriceOffer): {
  unit: PriceUnit;
  perCall: boolean;
} {
  if (offer.unit === "usd_per_image")
    return { unit: "perImage", perCall: false };
  if (offer.unit === "usd_per_call") return { unit: "perM", perCall: true };
  return { unit: "perM", perCall: false };
}

/** The model's live offers, one row per price band, cheapest first. Renders
 *  nothing when the gateway publishes no per-band offers for this model. */
export async function PriceBands(props: {
  model: ModelWithPublicPricing<PricingCatalogDetail>;
}) {
  const offers = [...getPublicOffers(props.model)].sort(
    (a, b) => a.ratio - b.ratio,
  );
  if (offers.length === 0) return null;
  const t = await getTranslations();
  const fixed = offers.some(
    (o) => o.unit !== "usd_per_million_tokens" || o.rates.fixed !== undefined,
  );

  return (
    <div className="mt-8">
      <SeoSubheading>{t("MODEL_SEO.PRICING_BANDS_H3")}</SeoSubheading>
      <p className="text-muted-foreground mb-3 text-sm">
        {t("MODEL_SEO.PRICING_BANDS_DESC")}{" "}
        <Link href="/pricing" className="underline underline-offset-4">
          {t("MODEL_SEO.PRICING_BANDS_LINK")}
        </Link>
      </p>
      <div className="border-border overflow-x-auto rounded-md border">
        <table className="w-full min-w-[480px] text-sm">
          <thead className="bg-muted/30 text-muted-foreground font-mono text-[10px] tracking-wider uppercase">
            <tr>
              <th className="px-3 py-2 text-left font-medium">
                {t("MODEL_SEO.BAND_COL_BAND")}
              </th>
              <th className="px-3 py-2 text-right font-medium">
                {t("MODEL_SEO.BAND_COL_RATIO")}
              </th>
              {fixed ? (
                <th className="px-3 py-2 text-right font-medium">
                  {t("MODEL_SEO.BAND_COL_PRICE")}
                </th>
              ) : (
                <>
                  <th className="px-3 py-2 text-right font-medium">
                    {t("MODEL_SEO.COL_INPUT")}
                  </th>
                  <th className="px-3 py-2 text-right font-medium">
                    {t("MODEL_SEO.COL_OUTPUT")}
                  </th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {offers.map((offer) => {
              const unit = offerUnit(offer);
              const cmp = offer.comparison;
              const cell = {
                comparisonKind: cmp?.kind ?? null,
                sourceUrl: cmp?.source_url ?? null,
                checkedAt: cmp?.source_checked_at ?? null,
                unit: unit.unit,
                perCall: unit.perCall,
              };
              return (
                <tr key={offer.tier} className="border-border border-t">
                  <td className="px-3 py-2.5">
                    <span className="text-foreground font-medium">
                      {t(PRICE_BAND_PRESET_LABEL_KEYS[offer.tier])}
                    </span>
                    <span className="text-muted-foreground ml-2 font-mono text-[10px]">
                      {offer.tier}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-xs tabular-nums">
                    {offer.ratio}x
                  </td>
                  {fixed ? (
                    <td className="px-3 py-2.5">
                      <PriceCompareCell
                        {...cell}
                        value={offer.rates.fixed ?? 0}
                        original={cmp?.rates.fixed ?? null}
                      />
                    </td>
                  ) : (
                    <>
                      <td className="px-3 py-2.5">
                        <PriceCompareCell
                          {...cell}
                          value={offer.rates.input ?? 0}
                          original={cmp?.rates.input ?? null}
                          cacheRead={offer.rates.cache_read ?? null}
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <PriceCompareCell
                          {...cell}
                          value={offer.rates.output ?? 0}
                          original={cmp?.rates.output ?? null}
                        />
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** "Official list price" line, only for a verified provider_official
 *  comparison (https source + check date); never an estimate. */
export async function OfficialReference(props: {
  model: ModelWithPublicPricing<PricingCatalogDetail>;
}) {
  const p = resolveModelPricing(props.model, "all");
  if (p.comparisonKind !== "provider_official" || !p.comparisonSourceUrl)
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
