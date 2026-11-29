import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import {
  resolveModelPricing,
  vendorDisplayName,
  type ModelWithPublicPricing,
} from "@/lib/api/pricing";
import {
  capabilityTags,
  cardPrice,
  COVER_HEIGHT,
  COVER_WIDTH,
  fallbackCoverStyle,
  multimodalModality,
  resolveMultimodalCover,
  type CapabilityTag,
  type MultimodalModality,
  type MultimodalPriceUnit,
} from "@/lib/api/multimodal-cover";
import type { TranslationKey } from "@/lib/config/constants";
import type { IconName } from "@/lib/config/icon-map";
import { hasRealVendor, modelHref } from "@/lib/utils/base";
import { formatPrice } from "@/lib/utils/format/number";
import type { PricingCatalogModel } from "@/openapi";
import { useTranslations } from "next-intl";
import { MultimodalCardActions } from "./multimodal-card-actions";

const MODALITY_META: Record<
  MultimodalModality,
  { icon: IconName; label: TranslationKey }
> = {
  image: { icon: "image", label: "MODELS.MARKET.CHIP_IMAGE" },
  video: { icon: "video", label: "MODELS.MARKET.CHIP_VIDEO" },
  audio: { icon: "mic", label: "MODELS.MARKET.CHIP_AUDIO" },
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
 * Visual card for image / video / audio models (Charter §5.2): a 16:9 cover
 * with ONE modality icon, then the model name, vendor + one capability, and
 * the public price with its explicit unit. A token-priced image model also
 * says so in words: it is never billed per image. Cover and text are the
 * detail link; the three quick actions sit below it as siblings, so nothing
 * interactive nests. Text models keep the table / list views.
 */
export function MultimodalModelCard(props: {
  model: ModelWithPublicPricing<PricingCatalogModel>;
}) {
  const t = useTranslations();
  const model = props.model;
  const modality = multimodalModality(model) ?? "image";
  const meta = MODALITY_META[modality];
  const vendor = hasRealVendor(model.vendor)
    ? vendorDisplayName(model.vendor)
    : null;
  const price = cardPrice(model, resolveModelPricing(model));
  const tag = capabilityTags(model)[0];
  const subline = [vendor, tag ? t(TAG_LABEL[tag]) : null]
    .filter((part) => part !== null)
    .join(" · ");

  return (
    <article className="group border-border bg-card flex h-full flex-col overflow-hidden rounded-lg border transition-colors hover:border-(--mx-line-strong)">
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
          <span
            className="bg-background/90 border-border absolute top-2 left-2 flex size-7 items-center justify-center rounded-sm border"
            title={t(meta.label)}
          >
            <Icon name={meta.icon} className="size-4 text-(--mx-accent)" />
            <span className="sr-only">{t(meta.label)}</span>
          </span>
        </div>

        <div className="flex flex-1 flex-col gap-1 p-4">
          <h3 className="text-foreground truncate text-base font-semibold">
            {model.model_name}
          </h3>
          {subline && (
            <p className="text-muted-foreground truncate text-sm">{subline}</p>
          )}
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
      />
    </article>
  );
}

// Decorative: the icon chip and the text lines name the modality and vendor.
function MultimodalCover(props: {
  vendor: string;
  modelName: string;
  modality: MultimodalModality;
}) {
  const cover = resolveMultimodalCover(
    props.vendor,
    props.modality,
    props.modelName,
  );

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

  const style = fallbackCoverStyle(cover.variant);
  return (
    <div
      aria-hidden="true"
      className="bg-card relative h-full w-full"
      style={{
        backgroundImage: `linear-gradient(${style.angle}deg, color-mix(in oklab, ${style.from} 34%, transparent), color-mix(in oklab, ${style.to} 12%, transparent))`,
      }}
    >
      <FallbackAccent variant={cover.variant} color={style.from} />
      {/* Vendor stripe */}
      <span
        className="absolute inset-y-0 left-0 w-1"
        style={{ backgroundColor: style.from }}
      />
    </div>
  );
}

function FallbackAccent(props: { variant: number; color: string }) {
  const stroke = { stroke: props.color, strokeOpacity: 0.2, fill: "none" };
  return (
    <svg
      viewBox="0 0 160 90"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 h-full w-full"
    >
      {props.variant === 0 &&
        [14, 26, 38, 50].map((r) => (
          <circle key={r} cx="128" cy="18" r={r} {...stroke} />
        ))}
      {props.variant === 1 &&
        [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <line
            key={i}
            x1={i * 24 - 40}
            y1="90"
            x2={i * 24 + 10}
            y2="0"
            {...stroke}
          />
        ))}
      {props.variant === 2 &&
        [30, 45, 60].map((y) => (
          <path
            key={y}
            d={`M0 ${y} C 40 ${y - 18}, 80 ${y + 18}, 160 ${y - 6}`}
            {...stroke}
          />
        ))}
      {props.variant === 3 &&
        [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => (
          <rect
            key={i}
            x={10 + i * 12}
            y={70 - ((i * 37) % 50)}
            width="6"
            height={10 + ((i * 37) % 50)}
            {...stroke}
          />
        ))}
      {props.variant === 4 &&
        [0, 1, 2, 3, 4].map((i) => (
          <rect
            key={i}
            x={20 + i * 10}
            y={10 + i * 8}
            width={120 - i * 20}
            height={70 - i * 16}
            {...stroke}
          />
        ))}
    </svg>
  );
}
