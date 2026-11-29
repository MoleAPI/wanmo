import { t, type Static } from "elysia";
import {
  deriveOutputModality,
  fixedPriceUnitLabel,
} from "@/lib/api/model-modality";
import { inferVendorFromName } from "@/lib/api/model-vendor";
import {
  isVerifiedOfficialComparison,
  type PublicPriceUnit,
  type ResolvedModelPricing,
} from "@/lib/api/pricing";
import type { ModelMetadata } from "@/openapi";

export const MULTIMODAL_MODALITIES = t.Union([
  t.Literal("image"),
  t.Literal("video"),
  t.Literal("audio"),
]);
export type MultimodalModality = Static<typeof MULTIMODAL_MODALITIES>;

const MULTIMODAL_ORDER: readonly MultimodalModality[] =
  MULTIMODAL_MODALITIES.anyOf.map((schema) => schema.const);

export function isMultimodalModality(
  value: unknown,
): value is MultimodalModality {
  return MULTIMODAL_ORDER.some((m) => m === value);
}

/**
 * The shared vendor x modality covers in public/images/models/ (480x270, one
 * AVIF + one WebP each, 150 KB total budget). Never one per SKU: anything not
 * listed gets the CSS cover from `fallbackCoverStyle`.
 */
export const SHARED_COVER_KEYS = t.Union([
  t.Literal("openai-image"),
  t.Literal("openai-audio"),
  t.Literal("google-image"),
  t.Literal("google-video"),
  t.Literal("bytedance-image"),
]);
export type SharedCoverKey = Static<typeof SHARED_COVER_KEYS>;

export const SHARED_COVER_ORDER: readonly SharedCoverKey[] =
  SHARED_COVER_KEYS.anyOf.map((schema) => schema.const);

export const COVER_WIDTH = 480;
export const COVER_HEIGHT = 270;

// Vendor names and brand aliases as the gateway spells them, folded to the
// cover family. Keys are `vendorKey` output (lowercase, alphanumerics only).
const VENDOR_FAMILY: Record<string, string> = {
  openai: "openai",
  google: "google",
  googleai: "google",
  googlevertex: "google",
  googledeepmind: "google",
  vertex: "google",
  vertexai: "google",
  gemini: "google",
  imagen: "google",
  veo: "google",
  bytedance: "bytedance",
  bytedanceseed: "bytedance",
  doubao: "bytedance",
  seedream: "bytedance",
  volcengine: "bytedance",
  volcanoengine: "bytedance",
};

/** The cover family for a vendor string, else for the model id's owner
 *  (`gpt-image-*`, `imagen-*`, `doubao-seedream-*`). The id backstops a vendor
 *  the gateway sent as "Unknown" or under an alias missing above. */
export function coverFamily(
  vendor: string,
  modelName?: string,
): string | undefined {
  const byVendor = VENDOR_FAMILY[vendorKey(vendor)];
  if (byVendor) return byVendor;
  const owner = inferVendorFromName(modelName);
  return owner ? VENDOR_FAMILY[vendorKey(owner)] : undefined;
}

function vendorKey(vendor: string): string {
  return vendor.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export type MultimodalCover =
  | { kind: "raster"; key: SharedCoverKey; avif: string; webp: string }
  | { kind: "fallback"; variant: number };

/** Gradient / accent variants for the CSS fallback cover. */
export const FALLBACK_VARIANTS = 5;

/** djb2 over the string: stable across server, client and deploys. */
function stableHash(input: string): number {
  let hash = 5381;
  for (let i = 0; i < input.length; i++)
    hash = ((hash << 5) + hash + input.charCodeAt(i)) >>> 0;
  return hash;
}

/** One of the shared raster covers for a known vendor x modality, else a
 *  deterministic CSS fallback keyed by vendor and modality. Pass the model id
 *  so an aliased or "Unknown" vendor still lands on its owner's cover. */
export function resolveMultimodalCover(
  vendor: string,
  modality: MultimodalModality,
  modelName?: string,
): MultimodalCover {
  const family = coverFamily(vendor, modelName);
  const candidate = family ? `${family}-${modality}` : "";
  const key = SHARED_COVER_ORDER.find((k) => k === candidate);
  if (key)
    return {
      kind: "raster",
      key,
      avif: `/images/models/${key}.avif`,
      webp: `/images/models/${key}.webp`,
    };
  return {
    kind: "fallback",
    variant: stableHash(`${vendorKey(vendor)}:${modality}`) % FALLBACK_VARIANTS,
  };
}

/**
 * Theme tokens per fallback variant. Only semantic variables, so the cover
 * follows the light (Modular Wan blue) and dark (Matrix green) themes.
 */
export function fallbackCoverStyle(variant: number): {
  from: string;
  to: string;
  angle: number;
} {
  const v =
    ((variant % FALLBACK_VARIANTS) + FALLBACK_VARIANTS) % FALLBACK_VARIANTS;
  return {
    from: `var(--chart-${v + 1})`,
    to: "var(--mx-accent)",
    angle: 115 + v * 35,
  };
}

/**
 * Capability short tags. Each one is read straight off the model id or the
 * catalog metadata: no resolution, frame rate or benchmark is ever implied.
 */
export const CAPABILITY_TAGS = t.Union([
  t.Literal("image-generation"),
  t.Literal("image-edit"),
  t.Literal("video-generation"),
  t.Literal("image-to-video"),
  t.Literal("speech-to-text"),
  t.Literal("text-to-speech"),
  t.Literal("native-audio"),
]);
export type CapabilityTag = Static<typeof CAPABILITY_TAGS>;

type TaggedModel = {
  model_name: string;
  type: string;
  metadata?: ModelMetadata;
};

function canonicalId(name: string): string {
  return name
    .toLowerCase()
    .replace(/:(free|flat)$/, "")
    .replace(/^.*\//, "");
}

export function multimodalModality(
  model: TaggedModel,
): MultimodalModality | null {
  const modality = deriveOutputModality(model);
  return isMultimodalModality(modality) ? modality : null;
}

export function capabilityTags(model: TaggedModel): CapabilityTag[] {
  const modality = multimodalModality(model);
  if (!modality) return [];
  const id = canonicalId(model.model_name);
  const inputs = model.metadata?.inputModalities ?? [];
  const tags: CapabilityTag[] = [];

  if (modality === "image") {
    tags.push("image-generation");
    if (/(^|[-_.])edit([-_.]|$)/.test(id) || inputs.includes("image"))
      tags.push("image-edit");
  }
  if (modality === "video") {
    tags.push("video-generation");
    if (/(^|[-_.])i2v([-_.]|$)/.test(id) || inputs.includes("image"))
      tags.push("image-to-video");
  }
  if (modality === "audio") {
    if (/transcribe|whisper|(^|[-_.])(stt|asr)([-_.]|$)/.test(id))
      tags.push("speech-to-text");
    if (/(^|[-_.])tts([-_.\d]|$)/.test(id)) tags.push("text-to-speech");
    if (/(^|[-_.])audio([-_.]|$)/.test(id)) tags.push("native-audio");
  }
  return tags;
}

export type MultimodalPriceUnit = "million" | "request" | "second" | "image";

/**
 * The unit the card quotes its single public price in. A per-token price is
 * "/ 1M tokens"; a fixed price follows the gateway's offer unit, else the
 * catalog's fixed-price convention (video per second, image per image,
 * everything else per request).
 */
export function multimodalPriceUnit(
  model: TaggedModel & { is_fixed_price: boolean },
  offerUnit: PublicPriceUnit,
): MultimodalPriceUnit {
  if (offerUnit === "usd_per_image") return "image";
  if (!model.is_fixed_price && offerUnit !== "usd_per_call") return "million";
  return fixedPriceUnitLabel(model);
}

export type FixedPriceUnitKey = Exclude<MultimodalPriceUnit, "million">;

/** The one price line a card shows, always with its unit. */
export type CardPrice =
  | {
      kind: "fixed";
      value: number;
      // A verified provider_official list price only, else null.
      official: number | null;
      unit: FixedPriceUnitKey;
    }
  | { kind: "tokens"; input: number; output: number; unit: "million" };

export function cardPrice(
  model: TaggedModel & { is_fixed_price: boolean },
  resolved: Pick<
    ResolvedModelPricing,
    | "isFree"
    | "unit"
    | "input"
    | "output"
    | "fixed"
    | "comparisonKind"
    | "comparisonFixed"
    | "comparisonSourceUrl"
  >,
): CardPrice {
  const unit = multimodalPriceUnit(model, resolved.unit);
  if (unit === "million")
    return {
      kind: "tokens",
      input: resolved.isFree ? 0 : resolved.input,
      output: resolved.isFree ? 0 : resolved.output,
      unit,
    };
  const value = resolved.isFree ? 0 : resolved.fixed;
  const verified =
    isVerifiedOfficialComparison(
      resolved.comparisonKind,
      resolved.comparisonSourceUrl,
    ) &&
    resolved.comparisonFixed !== null &&
    resolved.comparisonFixed > value;
  return {
    kind: "fixed",
    value,
    official: verified ? resolved.comparisonFixed : null,
    unit,
  };
}
