import { tintClass, type Tint } from "@/components/elements/brand/tint";
import { VendorBrand } from "@/components/elements/brand/vendor-brand";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import {
  resolveModelPricing,
  startingRatioValue,
  type ModelWithPublicPricing,
} from "@/lib/api/pricing";
import {
  capabilityTags,
  cardPrice,
  COVER_HEIGHT,
  COVER_WIDTH,
  multimodalModality,
  resolveMultimodalCover,
  type CapabilityTag,
  type MultimodalModality,
  type MultimodalPriceUnit,
} from "@/lib/api/multimodal-cover";
import type { TranslationKey } from "@/lib/config/constants";
import type { IconName } from "@/lib/config/icon-map";
import { cn } from "@/lib/utils";
import { modelHref } from "@/lib/utils/base";
import { formatPrice } from "@/lib/utils/format/number";
import type { PricingCatalogModel } from "@/openapi";
import { useTranslations } from "next-intl";
import { MultimodalCardActions } from "./multimodal-card-actions";
import { ProceduralCover } from "./procedural-cover";

const MODALITY_META: Record<
  MultimodalModality,
  { icon: IconName; label: TranslationKey; tint: Tint }
> = {
  image: { icon: "image", label: "MODELS.MULTIMODAL.MOD_IMAGE", tint: "image" },
  video: { icon: "video", label: "MODELS.MULTIMODAL.MOD_VIDEO", tint: "video" },
  audio: { icon: "mic", label: "MODELS.MULTIMODAL.MOD_AUDIO", tint: "audio" },
};

const TAG_LABEL: Record<CapabilityTag, TranslationKey> = {
  "image-generation": "MODELS.MULTIMODAL.TAG_IMAGE_GENERATION",
  "image-edit": "MODELS.MULTIMODAL.TAG_IMAGE_EDIT",
  "video-generation": "MODELS.MULTIMODAL.TAG_VIDEO_GENERATION",
  "image-to-video": "MODELS.MULTIMODAL.TAG_IMAGE_TO_VIDEO",
  "speech-to-text": "MODELS.MULTIMODAL.TAG_SPEECH_TO_TEXT",
  "text-to-speech": "MODELS.MULTIMODAL.TAG_TEXT_TO_SPEECH",
  "native-audio": "MODELS.MULTIMODAL.TAG_NATIVE_AUDIO",
};

export const PRICE_UNIT_LABEL: Record<MultimodalPriceUnit, TranslationKey> = {
  million: "MODEL_PAGE.PER_MILLION_IN_OUT_UNIT",
  request: "MODEL_PAGE.PER_REQUEST_UNIT",
  second: "MODEL_PAGE.PER_SECOND_UNIT",
  image: "MODEL_PAGE.PER_IMAGE_UNIT",
};

/**
 * Visual card for image / video / audio models (Charter §5.2, spec v2.3): a
 * 16:9 cover of the model's own (§6.9: one model, one picture, never shared)
 * with ONE modality pill in its functional colour and the vendor's colour mark
 * + name in the opposite corner, then the model name, vendor mark + name + one
 * capability, and the public price
 * with its explicit unit. A token-priced image model also says so in words:
 * it is never billed per image. Cover and text are the detail link; the quick
 * actions sit below it as siblings, so nothing interactive nests. Text models
 * keep the table / list views. The home gallery reuses it with `docs={false}`.
 */
export function MultimodalModelCard(props: {
  model: ModelWithPublicPricing<PricingCatalogModel>;
  docs?: boolean;
}) {
  const t = useTranslations();
  const model = props.model;
  const modality = multimodalModality(model) ?? "image";
  const meta = MODALITY_META[modality];
  const resolved = resolveModelPricing(model);
  const price = cardPrice(model, resolved);
  const startRatio = startingRatioValue(
    resolved.ratio,
    resolved.offerCount,
    resolved.isFree,
  );
  const tag = capabilityTags(model)[0];

  return (
    <article
      className={cn(
        tintClass(meta.tint),
        "wm-glow group bg-card flex h-full flex-col overflow-hidden rounded-lg border",
      )}
    >
      <Link
        href={modelHref(model.model_name, model.vendor)}
        prefetch={false}
        className="flex flex-1 flex-col focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--mx-accent)"
      >
        <div className="border-border relative aspect-video overflow-hidden border-b">
          <MultimodalCover
            vendor={model.vendor}
            modelName={model.model_name}
            modality={modality}
          />
          <span className="wm-pill absolute top-2 left-2 inline-flex h-6 items-center gap-1 rounded-sm px-2 text-xs font-medium">
            <Icon name={meta.icon} className="size-3.5 shrink-0" />
            {t(meta.label)}
          </span>
          <VendorBrand
            vendor={model.vendor}
            modelName={model.model_name}
            size={14}
            className="bg-card/95 border-border text-foreground absolute bottom-2 left-2 h-6 max-w-[calc(100%-1rem)] rounded-sm border px-2 text-xs shadow-sm"
          />
        </div>

        <div className="flex flex-1 flex-col gap-1 p-4">
          <h3 className="text-foreground truncate text-base font-semibold">
            {model.model_name}
          </h3>
          <p className="text-muted-foreground flex min-w-0 items-center gap-1.5 text-sm">
            <VendorBrand vendor={model.vendor} modelName={model.model_name} />
            {tag && (
              <span className="truncate before:me-1.5 before:content-['·']">
                {t(TAG_LABEL[tag])}
              </span>
            )}
          </p>
          <p className="mt-auto flex flex-wrap items-baseline gap-x-1.5 pt-1">
            <span className="text-foreground font-mono text-lg font-semibold tabular-nums">
              {price.kind === "tokens"
                ? `${formatPrice(price.input)} / ${formatPrice(price.output)}`
                : formatPrice(price.value)}
            </span>
            <span className="text-muted-foreground text-sm">
              {t(PRICE_UNIT_LABEL[price.unit])}
            </span>
            {price.kind === "fixed" && price.official !== null && (
              <span className="text-muted-foreground font-mono text-sm tabular-nums line-through">
                {formatPrice(price.official)}
              </span>
            )}
            {startRatio && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded bg-(--mx-soft) px-1.5 py-0.5 font-mono text-xs text-(--mx-accent) tabular-nums">
                <Icon name="layers" className="size-3 shrink-0" />
                {t("MODELS.PRICE.FROM_RATIO", { ratio: startRatio })}
              </span>
            )}
          </p>
          {price.kind === "tokens" && modality === "image" && (
            <p className="text-muted-foreground text-xs">
              {t("MODELS.MULTIMODAL.IMAGE_TOKEN_CUE")}
            </p>
          )}
        </div>
      </Link>
      <MultimodalCardActions
        modelName={model.model_name}
        vendor={model.vendor}
        docs={props.docs}
      />
    </article>
  );
}

// Decorative: the corner pills and the text lines name the modality and vendor.
// The home showcase (model-gallery-section.tsx) draws the same cover.
export function MultimodalCover(props: {
  vendor: string;
  modelName: string;
  modality: MultimodalModality;
}) {
  const cover = resolveMultimodalCover(props.modelName, props.modality);

  if (cover.kind === "raster") {
    return (
      <picture>
        <source srcSet={cover.avif} type="image/avif" />
        {/* eslint-disable-next-line @next/next/no-img-element -- static, pre-sized covers; no optimizer round trip */}
        <img
          src={cover.webp}
          width={COVER_WIDTH}
          height={COVER_HEIGHT}
          loading="lazy"
          decoding="async"
          alt=""
          aria-hidden="true"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
        />
      </picture>
    );
  }

  return (
    <ProceduralCover
      art={cover.art}
      vendor={props.vendor}
      modelName={props.modelName}
      modalityIcon={MODALITY_META[props.modality].icon}
    />
  );
}
