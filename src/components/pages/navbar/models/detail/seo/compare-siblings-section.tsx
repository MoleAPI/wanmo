import { compareHref } from "@/components/pages/navbar/models/compare/compare-pairs";
import { Link } from "@/i18n/navigation";
import { isUsageTiered, vendorDisplayName } from "@/lib/api/pricing";
import type { TranslationKey } from "@/lib/config/constants";
import { modelHref } from "@/lib/utils/base";
import { formatPrice, formatTokenCount } from "@/lib/utils/format/number";
import { getLocale, getTranslations } from "next-intl/server";
import {
  contextTokens,
  siblingTags,
  type SeoModel,
  type SiblingTag,
} from "./model-seo";
import { FixedPriceUnit } from "../shared/fixed-price-unit";
import { SeoHeading } from "./seo-heading";

const TAG_KEY: Record<SiblingTag, TranslationKey> = {
  CURRENT: "MODEL_SEO.TAG_CURRENT",
  CHEAPEST: "MODEL_SEO.TAG_CHEAPEST",
  LARGEST_CONTEXT: "MODEL_SEO.TAG_LARGEST_CONTEXT",
  NEWEST: "MODEL_SEO.TAG_NEWEST",
};

const TH = "px-3 py-2 text-start font-medium";
const TD = "px-3 py-2.5 align-top";

/** Same-vendor comparison, current model first. Hidden when the vendor has no
 *  other live model. */
export async function CompareSiblingsSection(props: {
  model: SeoModel;
  siblings: readonly SeoModel[];
  comparisonSet?: readonly SeoModel[];
}) {
  if (props.siblings.length === 0) return null;
  const t = await getTranslations();
  const locale = await getLocale();
  const current = props.model;
  const rows = [
    current,
    ...props.siblings.filter((m) => m.model_name !== current.model_name),
  ].slice(0, 5);
  const comparisonSet = props.comparisonSet ?? [current, ...props.siblings];
  return (
    <section id="compare-siblings" className="mt-10 scroll-mt-24">
      <SeoHeading>
        {t("MODEL_SEO.COMPARE_H2", {
          vendor: vendorDisplayName(current.vendor),
        })}
      </SeoHeading>
      <div className="border-border max-w-full min-w-0 overflow-x-auto rounded-md border">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="bg-muted/30 text-muted-foreground text-xs">
            <tr>
              <th className={TH}>{t("MODEL_SEO.COL_MODEL")}</th>
              <th className={TH}>{t("MODEL_SEO.COL_CONTEXT")}</th>
              <th className={`${TH} text-right`}>{t("MODEL_SEO.COL_INPUT")}</th>
              <th className={`${TH} text-right`}>
                {t("MODEL_SEO.COL_OUTPUT")}
              </th>
              <th className={TH}>{t("MODEL_SEO.COL_LINKS")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => {
              const isCurrent = m.model_name === current.model_name;
              const ctx = contextTokens(m);
              const variable = !!m.grid_pricing || isUsageTiered(m);
              const input = m.is_free
                ? "$0"
                : formatPrice(m.is_fixed_price ? m.fixed_price : m.input_price);
              const output = m.is_free ? "$0" : formatPrice(m.output_price);
              const position = siblingTags(
                m,
                comparisonSet,
                current.model_name,
              ).slice(0, 2);
              return (
                <tr
                  key={m.model_name}
                  className={
                    isCurrent
                      ? "bg-muted/20 border-border border-t"
                      : "border-border border-t"
                  }
                >
                  <td className={TD}>
                    {isCurrent ? (
                      <span className="text-foreground font-mono text-xs font-semibold wrap-anywhere">
                        {m.model_name}
                      </span>
                    ) : (
                      <Link
                        href={modelHref(m.model_name, m.vendor)}
                        prefetch={false}
                        className="text-foreground font-mono text-xs font-medium wrap-anywhere underline-offset-4 hover:underline"
                      >
                        {m.model_name}
                      </Link>
                    )}
                    <div className="mt-1 flex flex-wrap gap-1">
                      {position.map((tag) => (
                        <span
                          key={tag}
                          className="bg-muted text-muted-foreground rounded-sm px-1.5 py-0.5 text-xs"
                        >
                          {t(TAG_KEY[tag])}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td
                    className={`${TD} text-muted-foreground font-mono text-xs`}
                  >
                    {ctx ? formatTokenCount(ctx, locale) : "-"}
                  </td>
                  <td
                    className={`${TD} text-right font-mono text-xs whitespace-nowrap tabular-nums`}
                  >
                    {variable ? (
                      t(
                        m.grid_pricing
                          ? "MODEL_PAGE.GRID_PRICING_TITLE"
                          : "MODELS.PRICE.TIERED",
                      )
                    ) : (
                      <span dir="ltr">
                        {input}
                        {m.is_fixed_price && (
                          <>
                            {" "}
                            <FixedPriceUnit model={m} />
                          </>
                        )}
                      </span>
                    )}
                  </td>
                  <td
                    className={`${TD} text-right font-mono text-xs whitespace-nowrap tabular-nums`}
                  >
                    {variable || m.is_fixed_price ? "-" : output}
                  </td>
                  <td className={`${TD} text-xs whitespace-nowrap`}>
                    {!isCurrent && (
                      <Link
                        href={compareHref([current.model_name, m.model_name])}
                        prefetch={false}
                        className="underline underline-offset-4"
                      >
                        {t("MODEL_SEO.LINK_COMPARE")}
                      </Link>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
