import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import { PriceCompareCell } from "@/components/elements/pricing/price-compare-cell";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import {
  resolveModelPricing,
  vendorDisplayName,
  type ModelWithPublicPricing,
} from "@/lib/api/pricing";
import {
  capabilityTags,
  COVER_HEIGHT,
  COVER_WIDTH,
  fallbackCoverStyle,
  multimodalModality,
  multimodalPriceUnit,
  resolveMultimodalCover,
  type CapabilityTag,
  type MultimodalModality,
  type MultimodalPriceUnit,
} from "@/lib/api/multimodal-cover";
import type { TranslationKey } from "@/lib/config/constants";
import type { IconName } from "@/lib/config/icon-map";
import { hasRealVendor, modelHref } from "@/lib/utils/base";
import type { PricingCatalogModel } from "@/openapi";
import { useTranslations } from "next-intl";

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

const UNIT_LABEL: Record<MultimodalPriceUnit, TranslationKey> = {
  million: "MODEL_PAGE.PER_MILLION_UNIT",
  request: "MODEL_PAGE.PER_REQUEST_UNIT",
  second: "MODEL_PAGE.PER_SECOND_UNIT",
  image: "MODEL_PAGE.PER_IMAGE_UNIT",
};

/**
 * Visual card for image / video / audio models: a 16:9 cover (one of five
 * shared vendor x modality images, else a deterministic CSS cover), the
 * modality and vendor, objective capability tags, the single public price and
 * a link to the model page. Text models keep the table / list views.
 */
export function MultimodalModelCard(props: {
  model: ModelWithPublicPricing<PricingCatalogModel>;
}) {
  const t = useTranslations();
  const model = props.model;
  const modality = multimodalModality(model) ?? "image";
  const meta = MODALITY_META[modality];
  const vendor = hasRealVendor(model.vendor) ? model.vendor : null;
  const resolved = resolveModelPricing(model);
  const unit = multimodalPriceUnit(model, resolved.unit);
  const tags = capabilityTags(model);
  const href = modelHref(model.model_name, model.vendor);

  return (
    <article className="matrix-hud-card matrix-hover group relative flex h-full flex-col overflow-hidden rounded-[2px]">
      <div className="border-border relative aspect-video overflow-hidden border-b">
        <MultimodalCover
          vendor={model.vendor}
          modality={modality}
          icon={meta.icon}
        />
        <div className="absolute top-2 left-2 flex max-w-[calc(100%-1rem)] flex-wrap items-center gap-1.5">
          <span className="bg-background/85 border-border text-foreground inline-flex items-center gap-1 rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-[0.08em] uppercase backdrop-blur-sm">
            <Icon name={meta.icon} className="h-3 w-3 text-(--mx-accent)" />
            {t(meta.label)}
          </span>
          {vendor && (
            <span className="bg-background/85 border-border text-foreground inline-flex min-w-0 items-center gap-1 rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] backdrop-blur-sm">
              <VendorIcon vendor={vendor} size={12} className="shrink-0" />
              <span className="truncate">{vendorDisplayName(vendor)}</span>
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-2.5 p-3.5">
        <h3 className="min-w-0">
          <Link
            href={href}
            prefetch={false}
            className="text-foreground block truncate font-mono text-sm font-semibold group-hover:text-(--mx-ink) after:absolute after:inset-0"
          >
            {model.model_name}
          </Link>
        </h3>

        {tags.length > 0 && (
          <ul className="flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <li
                key={tag}
                className="border-border rounded-[2px] border bg-(--mx-soft) px-1.5 py-0.5 font-mono text-[10px] text-(--wm-text-secondary)"
              >
                {t(TAG_LABEL[tag])}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-auto flex items-end justify-between gap-3 pt-1">
          <div className="flex min-w-0 items-baseline gap-1.5">
            {unit === "million" && !resolved.isFree ? (
              <div className="flex items-baseline gap-1 font-mono text-xs">
                <PriceCompareCell
                  value={resolved.input}
                  original={resolved.comparisonInput}
                  comparisonKind={resolved.comparisonKind}
                  sourceUrl={resolved.comparisonSourceUrl}
                  checkedAt={resolved.comparisonCheckedAt}
                  unit="perM"
                  align="left"
                />
                <span className="text-muted-foreground">/</span>
                <PriceCompareCell
                  value={resolved.output}
                  original={resolved.comparisonOutput}
                  comparisonKind={resolved.comparisonKind}
                  sourceUrl={resolved.comparisonSourceUrl}
                  checkedAt={resolved.comparisonCheckedAt}
                  unit="perM"
                  align="left"
                />
              </div>
            ) : (
              <PriceCompareCell
                value={resolved.fixed}
                original={resolved.comparisonFixed}
                comparisonKind={resolved.comparisonKind}
                sourceUrl={resolved.comparisonSourceUrl}
                checkedAt={resolved.comparisonCheckedAt}
                unit="perM"
                isFree={resolved.isFree}
                align="left"
                emphasis
              />
            )}
            {!resolved.isFree && (
              <span className="text-muted-foreground shrink-0 font-mono text-[10px]">
                {t(UNIT_LABEL[unit])}
              </span>
            )}
          </div>
          <span className="matrix-ink inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-medium">
            {t("MODELS.VIEW_DETAILS")}
            <Icon
              name="arrow-right"
              className="h-3 w-3 transition-transform group-hover:translate-x-0.5"
            />
          </span>
        </div>
      </div>
    </article>
  );
}

// Decorative: the badge row above already names the modality and vendor.
function MultimodalCover(props: {
  vendor: string;
  modality: MultimodalModality;
  icon: IconName;
}) {
  const cover = resolveMultimodalCover(props.vendor, props.modality);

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
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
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
      <span className="absolute inset-0 flex items-center justify-center">
        <span className="bg-background/70 border-border flex h-12 w-12 items-center justify-center rounded-full border backdrop-blur-sm">
          <Icon
            name={props.icon}
            className="h-5 w-5"
            style={{ color: style.from }}
          />
        </span>
      </span>
    </div>
  );
}

function FallbackAccent(props: { variant: number; color: string }) {
  const stroke = { stroke: props.color, strokeOpacity: 0.35, fill: "none" };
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
