import { t, type Static } from "elysia";
import {
  deriveOutputModality,
  fixedPriceUnitLabel,
} from "@/lib/api/model-modality";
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
 * One bespoke cover per model (spec v2.3 §6.9): each slug below owns its own
 * 480x270 AVIF + WebP pair in public/images/models/ (AVIF <= 14 KB, WebP <=
 * 22 KB, pinned by multimodal-cover.test.ts). No two models share a file, so
 * a slug is listed only with its own artwork. Every other model gets
 * `proceduralArt`, hashed from its own id.
 */
export const MODEL_COVER_SLUGS = t.Union([
  t.Literal("doubao-seedream-5-5-261028"),
  t.Literal("gemini-2.5-flash-image"),
  t.Literal("gemini-3-pro-image"),
  t.Literal("gemini-3-pro-image-preview"),
  t.Literal("gemini-3.1-flash-image"),
  t.Literal("gemini-3.1-flash-image-preview"),
  t.Literal("gemini-3.1-flash-lite-image"),
  t.Literal("gemini-nano-banana-2.1"),
  t.Literal("veo-3.0-fast-generate-001"),
  t.Literal("veo-3.0-generate-001"),
  t.Literal("veo-3.1-fast-generate-preview"),
  t.Literal("veo-3.1-generate-preview"),
  t.Literal("gpt-4o-mini-transcribe"),
  t.Literal("gpt-4o-transcribe-diarize"),
  t.Literal("gpt-audio"),
  t.Literal("gpt-audio-1.5"),
  t.Literal("gpt-image-1.5"),
  t.Literal("gpt-image-2"),
  t.Literal("gpt-image-2.5-flare"),
  t.Literal("gpt-image-2.5-sunburst"),
  t.Literal("gpt-image-2.6-flare"),
  t.Literal("gpt-image-2.6-sunburst"),
]);
export type ModelCoverSlug = Static<typeof MODEL_COVER_SLUGS>;

export const MODEL_COVER_ORDER: readonly ModelCoverSlug[] =
  MODEL_COVER_SLUGS.anyOf.map((schema) => schema.const);

export const COVER_WIDTH = 480;
export const COVER_HEIGHT = 270;

/** The cover key for a model id: trimmed and lowercased, nothing else. A
 *  `:free` / `:flat` variant or a routed `vendor/id` is a different model and
 *  keeps its own procedural art, so a raster file never serves two rows. */
export function coverSlug(modelName: string): string {
  return modelName.trim().toLowerCase();
}

export function modelCoverSlug(modelName: string): ModelCoverSlug | null {
  const slug = coverSlug(modelName);
  return MODEL_COVER_ORDER.find((s) => s === slug) ?? null;
}

/** Geometry families of the procedural cover. */
export const PROCEDURAL_PATTERNS = t.Union([
  t.Literal("prism"),
  t.Literal("orbit"),
  t.Literal("facet"),
  t.Literal("horizon"),
  t.Literal("lattice"),
  t.Literal("pulse"),
]);
export type ProceduralPattern = Static<typeof PROCEDURAL_PATTERNS>;

const PATTERN_ORDER: readonly ProceduralPattern[] =
  PROCEDURAL_PATTERNS.anyOf.map((schema) => schema.const);

/**
 * Everything the procedural cover draws, derived from the model id alone.
 * Colours are theme variables only (`--wm-mod-*` for the modality, the
 * card's `--wm-tint` for the vendor), so the art follows light and dark.
 */
export type ProceduralArt = {
  seed: number;
  pattern: ProceduralPattern;
  /** Rotation of the geometry layer, degrees. */
  angle: number;
  /** Background gradient direction, degrees. */
  sweep: number;
  scale: number;
  dx: number;
  dy: number;
  /** Element count of the pattern. */
  density: number;
  /** Stroke opacity of the geometry layer. */
  opacity: number;
  /** The modality colour variable, e.g. `var(--wm-mod-video)`. */
  tint: string;
};

export type MultimodalCover =
  | { kind: "raster"; slug: ModelCoverSlug; avif: string; webp: string }
  | { kind: "procedural"; art: ProceduralArt };

/** FNV-1a 32-bit: stable across server, client and deploys. */
export function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/** An independent 32-bit draw from the seed (murmur3 finaliser), so each
 *  parameter reads its own bits instead of overlapping slices of one hash. */
export function seedBits(seed: number, salt: number): number {
  let h = (seed ^ Math.imul(salt + 1, 0x9e3779b9)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** The deterministic, per-model procedural cover parameters. */
export function proceduralArt(
  modelName: string,
  modality: MultimodalModality,
): ProceduralArt {
  const seed = fnv1a32(coverSlug(modelName));
  const draw = (salt: number) => seedBits(seed, salt);
  return {
    seed,
    pattern: PATTERN_ORDER[draw(0) % PATTERN_ORDER.length],
    angle: draw(1) % 360,
    sweep: 90 + (draw(2) % 180),
    scale: round2(0.8 + (draw(3) % 61) / 100),
    dx: (draw(4) % 97) - 48,
    dy: (draw(5) % 55) - 27,
    density: 5 + (draw(6) % 6),
    opacity: round2(0.2 + (draw(7) % 26) / 100),
    tint: `var(--wm-mod-${modality})`,
  };
}

/** A compact fingerprint of what the procedural cover draws. Two models with
 *  the same signature would render the same picture. */
export function proceduralSignature(art: ProceduralArt): string {
  return [
    art.seed.toString(16),
    art.pattern,
    art.angle,
    art.sweep,
    art.scale,
    art.dx,
    art.dy,
    art.density,
    art.opacity,
    art.tint,
  ].join(":");
}

/** The model's own raster cover, else its procedural art. Keyed by the model
 *  id only: a vendor never decides which picture a model gets. */
export function resolveMultimodalCover(
  modelName: string,
  modality: MultimodalModality,
): MultimodalCover {
  const slug = modelCoverSlug(modelName);
  if (slug)
    return {
      kind: "raster",
      slug,
      avif: `/images/models/${slug}.avif`,
      webp: `/images/models/${slug}.webp`,
    };
  return { kind: "procedural", art: proceduralArt(modelName, modality) };
}

/**
 * Capability short tags. Each one is read straight off the model id or the
 * catalog metadata: no resolution, frame rate or benchmark is ever implied.
 */
export const CAPABILITY_TAGS = t.Union([
  t.Literal("image-generation"),
  t.Literal("image-edit"),
  t.Literal("image-inpaint"),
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
  supported_endpoint_types?: readonly string[];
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
  const endpoints = (model.supported_endpoint_types ?? []).join(" ");
  const imageInput = inputs.includes("image");
  const tags: CapabilityTag[] = [];

  if (modality === "image") {
    tags.push("image-generation");
    if (
      imageInput ||
      /image2image|image-to-image|image[-_ /]?edit|inpaint/i.test(endpoints)
    )
      tags.push("image-edit");
  }
  if (modality === "video") {
    tags.push("video-generation");
    if (imageInput || /image2video|image-to-video|i2v/i.test(endpoints))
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
