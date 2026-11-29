import { vendorTint, type VendorTint } from "@/components/elements/brand/tint";
import { deriveOutputModality } from "@/lib/api/model-modality";
import { withResolvedVendor } from "@/lib/api/model-vendor";
import {
  multimodalModality,
  resolveMultimodalCover,
  type MultimodalModality,
  type SharedCoverKey,
} from "@/lib/api/multimodal-cover";
import {
  isVerifiedOfficialComparison,
  resolveModelPricing,
  type ModelWithPublicPricing,
  type ResolvedModelPricing,
} from "@/lib/api/pricing";
import type { PricingCatalogModel } from "@/openapi";

export type GalleryModel = ModelWithPublicPricing<PricingCatalogModel>;

export type GalleryMultimodal = {
  model: GalleryModel;
  modality: MultimodalModality;
};

export type GalleryText = {
  model: GalleryModel;
  tint: VendorTint;
};

export type GallerySelection = {
  multimodal: GalleryMultimodal[];
  text: GalleryText[];
};

/** Cover order for the visual row: video, image, image, audio first, so four
 *  cards span three modalities and three vendors when the catalog has them. */
export const GALLERY_COVER_ORDER: readonly SharedCoverKey[] = [
  "google-video",
  "openai-image",
  "bytedance-image",
  "openai-audio",
  "google-image",
];

export const GALLERY_MULTIMODAL_MAX = 4;

/** One flagship per vendor, in this order. */
export const GALLERY_TEXT_VENDORS: readonly VendorTint[] = [
  "anthropic",
  "openai",
  "google",
  "deepseek",
];

// Light tiers lose to the full model of the same vendor, whatever their date.
const LIGHT_TIER =
  /(^|[-_.])(mini|nano|lite|haiku|flash|small|tiny|instant|air)([-_.\d]|$)/;

function isPaid(model: GalleryModel): boolean {
  if (model.is_free || /:free$/i.test(model.model_name)) return false;
  const price = resolveModelPricing(model);
  return price.input > 0 || price.output > 0 || price.fixed > 0;
}

// Code-unit order, not localeCompare: the server and the browser must agree.
function byId(a: GalleryModel, b: GalleryModel): number {
  if (a.model_name === b.model_name) return 0;
  return a.model_name < b.model_name ? -1 : 1;
}

/** Newest release first, then the model id, so the pick is stable across the
 *  server render, hydration and every client. */
function byNewest(a: GalleryModel, b: GalleryModel): number {
  return b.release_ts - a.release_ts || byId(a, b);
}

function byFlagship(a: GalleryModel, b: GalleryModel): number {
  const light = (m: GalleryModel) =>
    LIGHT_TIER.test(m.model_name.toLowerCase()) ? 1 : 0;
  return (
    light(a) - light(b) ||
    b.release_ts - a.release_ts ||
    resolveModelPricing(b).output - resolveModelPricing(a).output ||
    byId(a, b)
  );
}

function pickMultimodal(models: GalleryModel[]): GalleryMultimodal[] {
  const candidates = models
    .flatMap((model) => {
      const modality = multimodalModality(model);
      return modality && isPaid(model) ? [{ model, modality }] : [];
    })
    .sort((a, b) => byNewest(a.model, b.model));

  const coverKey = (c: GalleryMultimodal) => {
    const cover = resolveMultimodalCover(
      c.model.vendor,
      c.modality,
      c.model.model_name,
    );
    return cover.kind === "raster" ? cover.key : null;
  };

  // One model per shared cover first, so each vendor shows its own artwork.
  const picked: GalleryMultimodal[] = [];
  for (const key of GALLERY_COVER_ORDER) {
    if (picked.length >= GALLERY_MULTIMODAL_MAX) break;
    const hit = candidates.find((c) => coverKey(c) === key);
    if (hit) picked.push(hit);
  }

  // Then any vendor x modality not shown yet (CSS covers), newest first.
  const seen = new Set(picked.map((c) => `${c.model.vendor}:${c.modality}`));
  for (const c of candidates) {
    if (picked.length >= GALLERY_MULTIMODAL_MAX) break;
    const pair = `${c.model.vendor}:${c.modality}`;
    if (seen.has(pair)) continue;
    seen.add(pair);
    picked.push(c);
  }
  return picked;
}

function pickText(models: GalleryModel[]): GalleryText[] {
  const text = models.filter(
    (m) => deriveOutputModality(m) === "text" && isPaid(m),
  );
  return GALLERY_TEXT_VENDORS.flatMap((tint) => {
    const best = text
      .filter((m) => vendorTint(m.vendor, m.model_name) === tint)
      .sort(byFlagship)[0];
    return best ? [{ model: best, tint }] : [];
  });
}

/**
 * The home gallery's cards, read only from the prefetched browse catalog: up
 * to four image / video / audio models spread across the shared covers, and
 * one flagship text model per vendor. Free and unpriced models are left out
 * (the gallery is a price list). Pure and deterministic.
 */
export function selectGallery(raw: readonly GalleryModel[]): GallerySelection {
  const models = raw.map(withResolvedVendor);
  return { multimodal: pickMultimodal(models), text: pickText(models) };
}

/** "Save X%" only against a verified provider_official list price, else null.
 *  Never against our own lanes (the dropped wanmo_standard kind). */
export function verifiedSavingsPct(
  price: Pick<
    ResolvedModelPricing,
    "isFree" | "discountPct" | "comparisonKind" | "comparisonSourceUrl"
  >,
): number | null {
  if (price.isFree) return null;
  if (
    !isVerifiedOfficialComparison(
      price.comparisonKind,
      price.comparisonSourceUrl,
    )
  )
    return null;
  const pct = Math.round(price.discountPct);
  return pct > 0 ? pct : null;
}
