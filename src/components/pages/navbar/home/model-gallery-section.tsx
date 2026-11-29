"use client";

import { tintClass } from "@/components/elements/brand/tint";
import { VendorBrand } from "@/components/elements/brand/vendor-brand";
import { MultimodalCardActions } from "@/components/pages/navbar/models/browse/multimodal-card-actions";
import { MultimodalModelCard } from "@/components/pages/navbar/models/browse/multimodal-model-card";
import { Icon } from "@/components/ui/icon";
import {
  usePricingBrowseQuery,
  usePricingCountsQuery,
} from "@/hooks/models/pricing-hook";
import { Link } from "@/i18n/navigation";
import { resolveModelPricing } from "@/lib/api/pricing";
import { cn } from "@/lib/utils";
import { modelHref } from "@/lib/utils/base";
import { formatPrice } from "@/lib/utils/format/number";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { COLD_START_MIN_MODELS } from "./hero-value-strip";
import {
  selectGallery,
  verifiedSavingsPct,
  type GalleryText,
} from "./model-gallery";

/**
 * Home model gallery (spec v2.3 §6.4), right under the hero: image / video /
 * audio models, each on its own cover (§6.9), then one flagship text model
 * per vendor with its live price. Every card carries the vendor's colour mark
 * and name. Everything comes from the browse catalog
 * the home page prefetches, so the server and the first client render match
 * (React #418). With nothing to show, the section is not rendered.
 */
export function ModelGallerySection() {
  const t = useTranslations();
  const models = usePricingBrowseQuery().data?.models;
  const modelCount = usePricingCountsQuery().data?.models ?? 0;
  const gallery = useMemo(() => selectGallery(models ?? []), [models]);

  if (gallery.multimodal.length === 0 && gallery.text.length === 0) return null;

  return (
    <section className="relative z-10 py-16 lg:py-24">
      <div className="mx-auto max-w-[1200px] px-5 lg:px-10">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl space-y-3">
            <h2 className="font-display text-foreground text-2xl font-semibold tracking-tight md:text-3xl">
              {t("HOME.GALLERY.TITLE")}
            </h2>
            <p className="text-base text-(--wm-text-secondary) md:text-lg">
              {t("HOME.GALLERY.SUBTITLE")}
            </p>
          </div>
          <Link
            href="/models"
            className="matrix-link inline-flex shrink-0 items-center gap-1.5 text-sm font-medium"
          >
            <span suppressHydrationWarning>
              {modelCount >= COLD_START_MIN_MODELS
                ? t("HOME.GALLERY.BROWSE_ALL", {
                    modelCount: String(modelCount),
                  })
                : t("HOME.GALLERY.BROWSE_ALL_COLD")}
            </span>
            <Icon name="arrow-right" className="h-3.5 w-3.5 rtl:rotate-180" />
          </Link>
        </div>

        {gallery.multimodal.length > 0 && (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {gallery.multimodal.map(({ model }) => (
              <li key={model.model_name} className="min-w-0">
                <MultimodalModelCard model={model} docs={false} />
              </li>
            ))}
          </ul>
        )}

        {gallery.text.length > 0 && (
          <ul
            className={cn(
              "grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4",
              gallery.multimodal.length > 0 && "mt-4",
            )}
          >
            {gallery.text.map((item) => (
              <li key={item.model.model_name} className="min-w-0">
                <FlagshipCard item={item} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

/**
 * A flagship text model: a 2px line in its vendor colour, the vendor's colour
 * mark + name, the model name, input / output price per 1M tokens and, only against a verified
 * provider_official list price, a "Save X%" pill. The body is the detail
 * link; Copy ID and Try in Chat sit below it as siblings.
 */
function FlagshipCard(props: { item: GalleryText }) {
  const t = useTranslations();
  const { model, tint } = props.item;
  const price = resolveModelPricing(model);
  const savings = verifiedSavingsPct(price);

  return (
    <article
      className={cn(
        tintClass(tint),
        "wm-glow wm-bar bg-card flex h-full flex-col rounded-lg border",
      )}
    >
      <Link
        href={modelHref(model.model_name, model.vendor)}
        prefetch={false}
        className="flex flex-1 flex-col gap-3 p-4 pt-5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--mx-accent)"
      >
        <div className="flex items-center gap-2">
          <VendorBrand
            vendor={model.vendor}
            modelName={model.model_name}
            size={20}
            className="text-sm"
          />
          <span className="wm-tint-text wm-pill ms-auto inline-flex h-6 shrink-0 items-center rounded-sm px-2 text-xs font-medium">
            {t("MODELS.MULTIMODAL.MOD_TEXT")}
          </span>
        </div>
        <h3 className="text-foreground truncate text-base font-semibold">
          {model.model_name}
        </h3>
        <p className="mt-auto flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
          <span className="text-foreground font-mono text-lg font-semibold tabular-nums">
            {`${formatPrice(price.input)} / ${formatPrice(price.output)}`}
          </span>
          <span className="text-muted-foreground text-sm">
            {t("MODEL_PAGE.PER_MILLION_IN_OUT_UNIT")}
          </span>
          {savings !== null && (
            <span className="inline-flex h-6 items-center rounded-sm border border-(--mx-line-strong) bg-(--wm-discount-bg) px-2 font-mono text-xs font-semibold text-(--wm-discount-text) tabular-nums">
              {t("HOME.GALLERY.SAVE", { pct: savings })}
            </span>
          )}
        </p>
      </Link>
      <MultimodalCardActions
        modelName={model.model_name}
        vendor={model.vendor}
        docs={false}
      />
    </article>
  );
}
