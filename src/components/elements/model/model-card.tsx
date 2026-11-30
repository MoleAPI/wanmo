"use client";

import { modelPurposes } from "@/lib/studio/model-purposes";
import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import { Link } from "@/i18n/navigation";
import { deriveOutputModality } from "@/lib/api/model-modality";
import { capabilityTags, cardPrice } from "@/lib/api/multimodal-cover";
import {
  resolveModelPricing,
  type ModelWithPublicPricing,
} from "@/lib/api/pricing";
import type { TranslationKey } from "@/lib/config/constants";
import { modelHref } from "@/lib/utils/base";
import { formatPrice, formatTokenCount } from "@/lib/utils/format/number";
import type { PricingCatalogModel } from "@/openapi";
import { useLocale, useTranslations } from "next-intl";

const TAGS = {
  "image-generation": "MODELS.MULTIMODAL.TAG_IMAGE_GENERATION",
  "image-edit": "MODELS.MULTIMODAL.TAG_IMAGE_EDIT",
  "image-inpaint": "IMAGE.SUB_INPAINT",
  "video-generation": "MODELS.MULTIMODAL.TAG_VIDEO_GENERATION",
  "image-to-video": "MODELS.MULTIMODAL.TAG_IMAGE_TO_VIDEO",
  "speech-to-text": "MODELS.MULTIMODAL.TAG_SPEECH_TO_TEXT",
  "text-to-speech": "MODELS.MULTIMODAL.TAG_TEXT_TO_SPEECH",
  "native-audio": "MODELS.MULTIMODAL.TAG_NATIVE_AUDIO",
} as const satisfies Record<string, TranslationKey>;
export const PRICE_UNIT_LABEL = {
  million: "MODEL_PAGE.PER_MILLION_IN_OUT_UNIT",
  request: "MODEL_PAGE.PER_REQUEST_UNIT",
  second: "MODEL_PAGE.PER_SECOND_UNIT",
  image: "MODEL_PAGE.PER_IMAGE_UNIT",
} as const;

export function ModelCard({
  model,
  picker = false,
  heading: Heading = "h3",
}: {
  model: ModelWithPublicPricing<PricingCatalogModel>;
  picker?: boolean;
  heading?: "h1" | "h3";
}) {
  const t = useTranslations();
  const locale = useLocale();
  const kind = deriveOutputModality(model);
  const price = resolveModelPricing(model);
  const card = cardPrice(model, price);
  const tags = capabilityTags(model);
  const purposes =
    kind === "image" || kind === "video" ? modelPurposes(model, kind) : [];
  const badges = [
    ...tags.map((tag) => ({ id: tag, label: t(TAGS[tag]) })),
    ...purposes.map((purpose) => ({
      id: purpose,
      label: t(`STUDIO.PURPOSE.${purpose}`),
    })),
  ];
  const priced =
    model.is_free ||
    (card.kind === "tokens"
      ? card.input > 0 || card.output > 0
      : card.value > 0);
  const context =
    model.metadata?.contextWindow ?? model.metadata?.maxInputTokens;
  const media = kind === "image" || kind === "video";
  return (
    <article className="bg-card flex h-full min-w-0 flex-col gap-3 rounded-xl border p-4">
      <Link
        href={modelHref(model.model_name, model.vendor)}
        prefetch={false}
        className="flex min-w-0 items-start gap-2"
      >
        <VendorIcon
          vendor={model.vendor}
          size={22}
          color
          className="shrink-0"
        />
        <Heading className="text-foreground min-w-0 text-base font-semibold break-words">
          {model.model_name}
        </Heading>
      </Link>
      {context ? (
        <p className="text-muted-foreground text-sm">
          {formatTokenCount(context, locale)} {t("MODELS.LIST.CONTEXT")}
        </p>
      ) : null}
      {(media || badges.length > 0) && (
      <div className="flex min-h-6 items-center gap-1 overflow-hidden text-xs">
        {badges.slice(0, 4).map((badge) => (
          <span
            key={badge.id}
            title={badge.label}
            className="bg-muted min-w-0 truncate rounded px-2 py-1"
          >
            {badge.label}
          </span>
        ))}
        {badges.length > 4 && (
          <span className="shrink-0">+{badges.length - 4}</span>
        )}
      </div>
      )}
      <p className="text-foreground text-sm font-medium tabular-nums">
        {!priced
          ? t("STUDIO.COMMON.PRICE_UNKNOWN")
          : card.kind === "tokens"
            ? t("STUDIO.COMMON.PRICE_TOKENS", {
                input: formatPrice(card.input),
                output: formatPrice(card.output),
              }) + " / M"
            : `${formatPrice(card.value)} ${t(PRICE_UNIT_LABEL[card.unit])}`}
      </p>
      {card.kind === "fixed" && card.unit === "second" && (
        <p className="text-muted-foreground text-xs">
          {t("STUDIO.COMMON.VIDEO_ESTIMATE", {
            price: formatPrice(card.value * 8),
          })}
        </p>
      )}
      {price.comparisonKind === "provider_official" &&
        price.discountPct > 0 && (
          <p className="text-primary text-sm font-medium">
            −{price.discountPct}% · {t("HOME.GALLERY.VS_OFFICIAL")}
          </p>
        )}
      {model.description && (
        <p className="text-muted-foreground line-clamp-2 text-sm">
          {model.description}
        </p>
      )}
      {!picker && (
        <Link
          href={
            media
              ? {
                  pathname: "/create",
                  query: { model: model.model_name, tab: kind },
                }
              : { pathname: "/chat", query: { model: model.model_name } }
          }
          className="hover:bg-accent mt-auto inline-flex min-h-10 items-center justify-center rounded-lg border px-3 text-sm font-medium"
        >
          {t(media ? "MODELS.MULTIMODAL.TRY" : "HOME.GALLERY.CHAT")}
        </Link>
      )}
    </article>
  );
}
