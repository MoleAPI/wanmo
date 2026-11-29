import { formatPrice, formatPriceCompact } from "@/lib/utils/format/number";
import type { ModelMetadata } from "@/openapi";

type ModalityModel = {
  type: string;
  model_name?: string;
  metadata?: ModelMetadata;
};

export const EMPTY_METADATA: ModelMetadata = { releaseTs: 0 };
type PricedModel = ModalityModel & {
  is_fixed_price: boolean;
  input_price: number;
  output_price: number;
  fixed_price: number;
};

export const OUTPUT_MODALITIES = [
  "all",
  "text",
  "image",
  "audio",
  "video",
  "embeddings",
  "decisions",
] as const;
export type OutputModality = (typeof OUTPUT_MODALITIES)[number];

export const AGE_STEPS_DAYS = [0, 7, 30, 90, 365] as const;

// Per-call pricing splits a model into a per-token base and a `:flat` twin.
export const isFlatVariant = (model: { model_name: string }): boolean =>
  model.model_name.endsWith(":flat");

type ConcreteModality = Exclude<OutputModality, "all">;

export type InferredModality =
  "text" | "image" | "video" | "audio" | "embedding";

// Canonical-name families, checked in this order. Embedding first, so
// "gemini-embedding" never reads as Gemini text; video before image, so a
// "wan-2.5-i2v" or "seedance" id is not caught by a generic image pattern.
// `wan-` only counts as video with a video marker: Wan also ships image ids.
const NAME_MODALITY_RULES: readonly [InferredModality, RegExp][] = [
  [
    "embedding",
    /(^|[/-])(text-)?embed(ding)?s?([-_.]|$)|^bge-|^e5-|jina-embeddings|-embedding/,
  ],
  [
    "video",
    /^(veo|sora|kling|runway|luma|pika|hailuo)[-\d]|^seedance|^minimax-video|-video|(^|\/)wan[-\d.].*(t2v|i2v|video)/,
  ],
  [
    "image",
    /-image|^seedream|^imagen-|^dall-e|^gpt-image|^flux|^midjourney|^ideogram|^recraft|^sdxl|^stable-diffusion|^qwen-image|^nano-banana/,
  ],
  ["audio", /-audio|-transcribe|^whisper|^tts-|-tts|^eleven|^suno/],
];

/**
 * The modality a model id names when the gateway sends no usable `type`.
 * Only fills in for a missing / "text" / unknown type: an explicit non-text
 * type from the gateway always wins. Strips a vendor prefix and the :free /
 * :flat suffix before matching. Remove once wanmo-api infers it itself.
 */
export function inferModalityFromName(
  modelName: string | undefined,
  type: string | undefined,
): InferredModality {
  const known: readonly string[] = ["image", "video", "audio", "embedding"];
  if (type && known.includes(type)) return type as InferredModality;
  if (!modelName) return "text";
  const id = modelName
    .toLowerCase()
    .replace(/:(free|flat)$/, "")
    .replace(/^.*\//, "");
  for (const [modality, re] of NAME_MODALITY_RULES)
    if (re.test(id)) return modality;
  return "text";
}

// `type` and outputModalities have each been wrong upstream, so either one alone
// classifies (gpt-4o-image reports modality `text`). With neither set, the
// canonical model id decides (veo-3 arrived typed `text`).
export function deriveOutputModality(model: ModalityModel): ConcreteModality {
  const type = inferModalityFromName(model.model_name, model.type);
  if (type === "embedding") return "embeddings";
  const out = model.metadata?.outputModalities ?? [];
  if (out.includes("decisions")) return "decisions";
  if (type === "image" || out.includes("image")) return "image";
  if (type === "video" || out.includes("video")) return "video";
  if (type === "audio" || out.includes("audio")) return "audio";
  return "text";
}

export function matchesModality(
  model: ModalityModel,
  selected: OutputModality,
): boolean {
  return selected === "all" || deriveOutputModality(model) === selected;
}

export function countByOutputModality(
  models: ModalityModel[],
): Record<ConcreteModality, number> {
  const counts: Record<ConcreteModality, number> = {
    text: 0,
    image: 0,
    audio: 0,
    video: 0,
    embeddings: 0,
    decisions: 0,
  };
  for (const model of models) counts[deriveOutputModality(model)]++;
  return counts;
}

export type PriceUnit = "perM" | "perImage" | "perSecond" | "dash";

// A fixed-price model carries ONE price: image/video bill it per output artifact,
// everything else per input.
export function modelPriceColumns(model: PricedModel) {
  const modality = deriveOutputModality(model);
  const onOutput = modality === "image" || modality === "video";
  if (!model.is_fixed_price)
    return { input: model.input_price, output: model.output_price };
  const flat = model.fixed_price;
  return { input: onOutput ? 0 : flat, output: onOutput ? flat : 0 };
}

/** A price is never shown without its unit (a bare "$0.26" on a video card
 *  was unreadable): per-token rates carry "/M" (per 1M tokens), fixed prices
 *  "/img", "/s" or "/call". */
export function fmtUnit(
  value: number,
  unit: PriceUnit,
  perCall?: boolean,
): string {
  if (unit === "dash" || value <= 0) return "-";
  return `${formatPrice(value)}${unitSuffix(unit, perCall)}`;
}

function unitSuffix(unit: Exclude<PriceUnit, "dash">, perCall?: boolean) {
  if (unit === "perImage") return "/img";
  if (unit === "perSecond") return "/s";
  return perCall ? "/call" : "/M";
}

/** One short price for a scrolling row (home ModelTicker), always with its
 *  unit: "$1.25 / $10 /M" (input / output per 1M tokens), "$0.04/img",
 *  "$0.10/s", "$0.01/call". A free model reads "$0/M" (or "$0/img"...), never
 *  a bare "$0". */
export function compactUnitPrice(
  model: PricedModel & { is_free: boolean },
): string {
  const unit = model.is_fixed_price ? fixedPriceCompactUnit(model) : "perM";
  if (unit === "dash") return "-";
  const suffix = unitSuffix(unit, model.is_fixed_price);
  if (model.is_free) return `$0${suffix}`;
  if (model.is_fixed_price)
    return model.fixed_price > 0
      ? fmtFixedPrice(model.fixed_price, model)
      : "-";
  if (model.input_price <= 0 && model.output_price <= 0) return "-";
  return `${formatPriceCompact(model.input_price)} / ${formatPriceCompact(model.output_price)} ${suffix}`;
}

/** The compact unit a fixed price is quoted in, by modality. */
export function fixedPriceCompactUnit(model: ModalityModel): PriceUnit {
  const unit = fixedPriceUnitLabel(model);
  return unit === "second"
    ? "perSecond"
    : unit === "image"
      ? "perImage"
      : "perM";
}

/** "$0.04/img", "$0.10/s", "$0.01/call": a fixed price with its unit. */
export function fmtFixedPrice(value: number, model: ModalityModel): string {
  return fmtUnit(value, fixedPriceCompactUnit(model), true);
}

export function outputPriceUnit(
  modality: OutputModality,
  isFixedPrice?: boolean,
): PriceUnit {
  switch (modality) {
    case "image":
      return isFixedPrice ? "perImage" : "perM";
    case "video":
      return isFixedPrice ? "perSecond" : "perM";
    case "embeddings":
      return "dash";
    default:
      return "perM";
  }
}

export function fixedPriceUnitLabel(
  model: ModalityModel,
): "second" | "image" | "request" {
  const modality = deriveOutputModality(model);
  if (modality === "video") return "second";
  if (modality === "image") return "image";
  return "request";
}

export function inputPriceUnit(
  modality: OutputModality,
  isFixedPrice?: boolean,
): PriceUnit {
  return isFixedPrice && (modality === "image" || modality === "video")
    ? "dash"
    : "perM";
}

export type BillingMethod =
  | "image"
  | "second"
  | "request"
  | "tokens_image"
  | "tokens_video"
  | "tokens_audio"
  | "tokens";

/** How a call is charged, named on the model page next to the price so an
 *  image model on /v1/images/generations never shows unexplained token rates. */
export function billingMethod(
  model: ModalityModel & { is_fixed_price: boolean },
): BillingMethod {
  if (model.is_fixed_price) return fixedPriceUnitLabel(model);
  const modality = deriveOutputModality(model);
  if (modality === "image") return "tokens_image";
  if (modality === "video") return "tokens_video";
  if (modality === "audio") return "tokens_audio";
  return "tokens";
}
