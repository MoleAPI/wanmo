"use client";

import { tintClass, vendorTint } from "@/components/elements/brand/tint";
import { VendorBrand } from "@/components/elements/brand/vendor-brand";
import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import { MultimodalCover } from "@/components/pages/navbar/models/browse/multimodal-model-card";
import { StudioEntryLink } from "../studio/studio-entry-link";
import { Link } from "@/i18n/navigation";
import type { MultimodalPriceUnit } from "@/lib/api/multimodal-cover";
import type { TranslationKey } from "@/lib/config/constants";
import { cn } from "@/lib/utils";
import { modelHref } from "@/lib/utils/base";
import { formatPrice } from "@/lib/utils/format/number";
import { useTranslations } from "next-intl";
import { TextShowcaseCover } from "./showcase-cover";
import {
  galleryPrice,
  mediaTag,
  textTag,
  type GalleryModel,
  type GalleryPrice,
} from "./model-gallery";

/** The live price with its compact unit ("$2.50 / M", "$0.04 / img"). The
 *  long unit sentence of the model page is deliberately not used here. */
const GALLERY_PRICE_LABEL: Record<MultimodalPriceUnit, TranslationKey> = {
  million: "HOME.GALLERY.PRICE.MILLION",
  image: "HOME.GALLERY.PRICE.IMAGE",
  request: "HOME.GALLERY.PRICE.CALL",
  second: "HOME.GALLERY.PRICE.SECOND",
};

/** Line 2. A verified saving is the whole line: the badge and a short cue.
 *  Without one, the compact price, never a percentage. */
function PriceLine(props: { price: GalleryPrice; free: boolean }) {
  const t = useTranslations();
  const { price } = props;
  return (
    <p
      data-card-line="price"
      className="flex min-h-8 min-w-0 items-center gap-2 whitespace-nowrap"
    >
      {price.kind === "discount" ? (
        <>
          <span
            dir="ltr"
            data-discount-badge=""
            className="bg-primary text-primary-foreground inline-flex h-8 shrink-0 items-center rounded-(--radius) px-2.5 font-mono text-lg font-bold tabular-nums sm:text-xl"
          >
            {`-${price.pct}%`}
          </span>
          <span className="text-muted-foreground min-w-0 truncate text-sm">
            {t("HOME.GALLERY.VS_OFFICIAL")}
          </span>
        </>
      ) : (
        <span className="text-foreground min-w-0 truncate font-mono text-base font-semibold tabular-nums">
          {props.free
            ? t("STUDIO.COMMON.PRICE_FREE")
            : price.kind === "tiered"
              ? t("MODELS.PRICE.TIERED")
              : price.amount > 0
                ? t(GALLERY_PRICE_LABEL[price.unit], {
                    amount: formatPrice(price.amount),
                  })
                : t("STUDIO.COMMON.PRICE_UNKNOWN")}
        </span>
      )}
    </p>
  );
}

/** Line 1: the vendor's colour mark and the model name. A mono-only mark
 *  takes the VENDOR colour, not the card's modality colour. */
function NameLine(props: { vendor: string; modelName: string }) {
  const tint = vendorTint(props.vendor, props.modelName);
  return (
    <h4
      data-card-line="name"
      className="text-foreground flex min-w-0 items-center gap-2 text-base font-semibold"
    >
      <VendorIcon
        vendor={props.vendor}
        size={18}
        color
        className={tint ? `${tintClass(tint)} text-(--wm-tint)` : undefined}
      />
      <span className="truncate">{props.modelName}</span>
    </h4>
  );
}

/** One catalogue card for discovery and the active workspace model. */
export function ModelShowcaseCard({
  model,
  modality,
  picker = false,
}: {
  model: GalleryModel;
  modality: "text" | "image" | "video";
  picker?: boolean;
}) {
  const t = useTranslations();
  const { vendor, model_name: name } = model;
  const tint =
    modality === "text" ? (vendorTint(vendor, name) ?? "text") : modality;
  const content = (
    <>
      <div
        className={cn(
          "border-border relative overflow-hidden",
          picker ? "w-24 shrink-0" : "aspect-video border-b",
        )}
      >
        {modality === "text" ? (
          <TextShowcaseCover vendor={vendor} modelName={name} tint={tint} />
        ) : (
          <MultimodalCover
            vendor={vendor}
            modelName={name}
            modality={modality}
          />
        )}
        {!picker && (
          <VendorBrand
            vendor={vendor}
            modelName={name}
            size={14}
            className="bg-card/95 border-border text-foreground absolute bottom-2 left-2 h-6 max-w-[calc(100%-1rem)] rounded-(--radius) border px-2 text-xs shadow-sm"
          />
        )}
      </div>
      <div
        data-card-lines=""
        className="flex min-w-0 flex-1 flex-col gap-1.5 px-4 pt-3.5 pb-4"
      >
        <NameLine vendor={vendor} modelName={name} />
        <PriceLine price={galleryPrice(model)} free={model.is_free} />
        <p
          data-card-line="tag"
          className="truncate text-sm text-(--wm-text-secondary)"
        >
          {t(modality === "text" ? textTag(model) : mediaTag(model, modality))}
        </p>
      </div>
    </>
  );
  return (
    <article
      className={cn(
        tintClass(tint),
        "wm-glow wm-phosphor wm-showcase-card group bg-card flex h-full overflow-hidden rounded-(--radius) border",
        !picker && "flex-col",
      )}
    >
      {picker ? (
        content
      ) : (
        <>
          <Link
            href={modelHref(name, vendor)}
            prefetch={false}
            className="flex flex-1 flex-col focus-visible:outline-2 focus-visible:-outline-offset-2"
          >
            {content}
          </Link>
          <StudioEntryLink
            data={{ kind: modality, model: name }}
            className="matrix-link mx-4 mb-3 inline-flex min-h-9 items-center self-start text-sm font-medium"
          >
            {t("STUDIO.COMMON.RECREATE")} →
          </StudioEntryLink>
        </>
      )}
    </article>
  );
}
