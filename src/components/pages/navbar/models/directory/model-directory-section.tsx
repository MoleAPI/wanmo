import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import { priceSummary } from "@/components/pages/navbar/models/detail/seo/model-seo";
import { Link } from "@/i18n/navigation";
import { vendorDisplayName } from "@/lib/api/pricing";
import type { TranslationKey } from "@/lib/config/constants";
import { modelHref, vendorSlug } from "@/lib/utils/base";
import type { PricingCatalogModel } from "@/openapi";
import { getTranslations } from "next-intl/server";
import { isMultimodalModality } from "@/lib/api/multimodal-cover";
import { MultimodalModelCard } from "../browse/multimodal-model-card";
import { buildModelDirectory, type DirectoryModality } from "./model-directory";

const MODALITY_HEADING: Record<DirectoryModality, TranslationKey> = {
  text: "MODELS.MARKET.CHIP_LLM",
  image: "MODELS.MARKET.CHIP_IMAGE",
  video: "MODELS.MARKET.CHIP_VIDEO",
  audio: "MODELS.MARKET.CHIP_AUDIO",
};

/** Server-rendered link index (families + popular models per modality) so
 *  every model page has a plain crawlable link from /models. */
export async function ModelDirectorySection(props: {
  models: PricingCatalogModel[];
}) {
  const t = await getTranslations();
  const dir = buildModelDirectory(props.models);
  if (dir.families.length === 0 && dir.popular.length === 0) return null;

  return (
    <section
      aria-label={t("MODELS.MARKET.DIRECTORY_TITLE")}
      className="border-border/50 border-t px-4 py-10 md:px-6"
    >
      <div className="mx-auto w-full max-w-360 space-y-10">
        {dir.families.length > 0 && (
          <div>
            <h2 className="text-foreground text-lg font-semibold tracking-tight">
              {t("MODELS.MARKET.FAMILIES_TITLE")}
            </h2>
            <p className="text-muted-foreground mt-1 mb-4 text-sm">
              {t("MODELS.MARKET.FAMILIES_DESC")}
            </p>
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {dir.families.map((f) => (
                <li key={f.vendor}>
                  <Link
                    href={{
                      pathname: "/models/[...slug]",
                      params: { slug: [vendorSlug(f.vendor)] },
                    }}
                    prefetch={false}
                    className="border-border bg-card hover:border-foreground/30 flex items-center gap-2 rounded-md border px-3 py-2.5 transition-colors"
                  >
                    <VendorIcon vendor={f.vendor} size={18} color />
                    <span className="min-w-0">
                      <span className="text-foreground block truncate text-sm font-medium">
                        {t("MODELS.MARKET.FAMILY_LINK", { family: f.family })}
                      </span>
                      <span className="text-muted-foreground block truncate font-mono text-xs">
                        {vendorDisplayName(f.vendor)} ·{" "}
                        {t("MODELS.MARKET.MODEL_COUNT", { count: f.count })}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        {dir.popular.map((group) => (
          <div key={group.modality}>
            <h2 className="text-foreground text-lg font-semibold tracking-tight">
              {t(MODALITY_HEADING[group.modality])}
            </h2>
            <p className="text-muted-foreground mt-1 mb-4 text-sm">
              {t("MODELS.MARKET.POPULAR_DESC", {
                modality: t(MODALITY_HEADING[group.modality]),
              })}
            </p>
            {isMultimodalModality(group.modality) ? (
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {group.models.map((m) => (
                  <li key={m.model_name}>
                    <MultimodalModelCard model={m} />
                  </li>
                ))}
              </ul>
            ) : (
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {group.models.map((m) => (
                  <li key={m.model_name}>
                    <Link
                      href={modelHref(m.model_name, m.vendor)}
                      prefetch={false}
                      className="border-border bg-card hover:border-foreground/30 flex items-center gap-2.5 rounded-md border px-3 py-2.5 transition-colors"
                    >
                      <VendorIcon vendor={m.icon ?? m.vendor} size={18} color />
                      <span className="min-w-0 flex-1">
                        <span className="text-foreground block truncate font-mono text-xs font-medium">
                          {m.model_name}
                        </span>
                        <span className="text-muted-foreground block truncate font-mono text-xs">
                          {vendorDisplayName(m.vendor)} ·{" "}
                          {priceSummary(m, t("MODELS.PRICE.TIERED"))}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
