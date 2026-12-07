import { compareHref } from "@/components/pages/navbar/models/compare/compare-pairs";
import { Link } from "@/i18n/navigation";
import { vendorDisplayName } from "@/lib/api/pricing";
import type { TranslationKey } from "@/lib/config/constants";
import { modelHref } from "@/lib/utils/base";
import { formatPrice, formatTokenCount } from "@/lib/utils/format/number";
import { getLocale, getTranslations } from "next-intl/server";
import {
  contextTokens,
  metaOf,
  siblingTags,
  type SeoModel,
  type SiblingTag,
} from "./model-seo";
import { SeoHeading } from "./seo-heading";

const TAG_KEY: Record<SiblingTag, TranslationKey> = {
  CURRENT: "MODEL_SEO.TAG_CURRENT",
  CHEAPEST: "MODEL_SEO.TAG_CHEAPEST",
  LARGEST_CONTEXT: "MODEL_SEO.TAG_LARGEST_CONTEXT",
  NEWEST: "MODEL_SEO.TAG_NEWEST",
};

const TH = "px-3 py-2 text-left font-medium";
const TD = "px-3 py-2.5 align-top";

function priceCells(m: SeoModel): [string, string] {
  if (m.is_free) return ["$0", "$0"];
  if (m.is_fixed_price) return [formatPrice(m.fixed_price), "-"];
  return [formatPrice(m.input_price), formatPrice(m.output_price)];
}

/** Same-vendor comparison, current model first. Hidden when the vendor has no
 *  other live model. */
export async function CompareSiblingsSection(props: {
  model: SeoModel;
  siblings: readonly SeoModel[];
}) {
  if (props.siblings.length === 0) return null;
  const t = await getTranslations();
  const locale = await getLocale();
  const current = props.model;
  const rows = [current, ...props.siblings];
  const capLabel = (m: SeoModel) => {
    const meta = metaOf(m);
    const caps: string[] = [];
    if (meta.isReasoning) caps.push(t("MODELS.CAPABILITY.REASONING"));
    if (meta.supportsVision) caps.push(t("MODELS.CAPABILITY.VISION"));
    if (meta.supportsTools) caps.push(t("MODELS.CAPABILITY.TOOLS"));
    return caps;
  };

  return (
    <section id="compare-siblings" className="mt-10 scroll-mt-24">
      <SeoHeading description={t("MODEL_SEO.COMPARE_DESC")}>
        {t("MODEL_SEO.COMPARE_H2", {
          vendor: vendorDisplayName(current.vendor),
        })}
      </SeoHeading>
      <div className="border-border max-w-full min-w-0 overflow-x-auto rounded-md border">
        <table className="w-full min-w-[680px] text-sm">
          <thead className="bg-muted/30 text-muted-foreground text-xs">
            <tr>
              <th className={TH}>{t("MODEL_SEO.COL_MODEL")}</th>
              <th className={TH}>{t("MODEL_SEO.COL_CONTEXT")}</th>
              <th className={`${TH} text-right`}>{t("MODEL_SEO.COL_INPUT")}</th>
              <th className={`${TH} text-right`}>
                {t("MODEL_SEO.COL_OUTPUT")}
              </th>
              <th className={TH}>{t("MODEL_SEO.COL_POSITION")}</th>
              <th className={TH}>{t("MODEL_SEO.COL_LINKS")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => {
              const isCurrent = m.model_name === current.model_name;
              const ctx = contextTokens(m);
              const [input, output] = priceCells(m);
              const position = [
                ...siblingTags(m, rows, current.model_name).map((tag) =>
                  t(TAG_KEY[tag]),
                ),
                ...capLabel(m),
              ];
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
                  </td>
                  <td
                    className={`${TD} text-muted-foreground font-mono text-xs`}
                  >
                    {ctx ? formatTokenCount(ctx, locale) : "-"}
                  </td>
                  <td
                    className={`${TD} text-right font-mono text-xs whitespace-nowrap tabular-nums`}
                  >
                    {input}
                  </td>
                  <td
                    className={`${TD} text-right font-mono text-xs whitespace-nowrap tabular-nums`}
                  >
                    {output}
                  </td>
                  <td className={`${TD} text-muted-foreground text-xs`}>
                    {position.join(" · ") || "-"}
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
      <p className="text-muted-foreground mt-2 font-mono text-sm">
        {t("MODEL_SEO.COMPARE_UNIT_NOTE")}
      </p>
    </section>
  );
}
