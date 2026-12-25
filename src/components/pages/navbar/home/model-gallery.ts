import {
  vendorTint,
  type Tint,
  type VendorTint,
} from "@/components/elements/brand/tint";
import { deriveOutputModality } from "@/lib/api/model-modality";
import { withResolvedVendor } from "@/lib/api/model-vendor";
import {
  capabilityTags,
  cardPrice,
  modelCoverSlug,
  multimodalModality,
  type MultimodalModality,
  type MultimodalPriceUnit,
} from "@/lib/api/multimodal-cover";
import {
  isVerifiedOfficialComparison,
  resolveModelPricing,
  type ModelWithPublicPricing,
  type ResolvedModelPricing,
} from "@/lib/api/pricing";
import type { TranslationKey } from "@/lib/config/constants";
import type { PricingCatalogModel } from "@/openapi";

export type GalleryModel = ModelWithPublicPricing<PricingCatalogModel>;

/** Row two shows the visual modalities only (spec v2.4 §5). */
export type GalleryMediaModality = Extract<
  MultimodalModality,
  "video" | "image"
>;

export type GalleryMedia = {
  model: GalleryModel;
  modality: GalleryMediaModality;
  tag: TranslationKey;
};

export type GalleryText = {
  model: GalleryModel;
  tint: Tint;
  tag: TranslationKey;
};

export type GallerySelection = {
  text: GalleryText[];
  media: GalleryMedia[];
};

/**
 * The one price line of a home card (Wave-4 1.2). A verified saving against
 * the provider's official list price is the whole line; anything else is the
 * live price with a compact unit. The full input / output table stays on the
 * model page.
 */
export type GalleryPrice =
  | { kind: "discount"; pct: number }
  | { kind: "price"; amount: number; unit: MultimodalPriceUnit }
  | { kind: "tiered" };

/** How many of a vendor's newest full-tier models compete for its slot. A
 *  verified saving may lift a model over a newer sibling inside this pool,
 *  never a retired generation over the current flagship. */
export const GALLERY_FLAGSHIP_POOL = 3;

/** Cards per row. Three are on screen at a time on desktop, so each row has
 *  two pages to flip through. */
export const GALLERY_ROW_MAX = 6;

/** Video and image alternate on the first pass, so the row opens with both. */
export const GALLERY_MEDIA_ORDER: readonly GalleryMediaModality[] = [
  "video",
  "image",
];

/** One flagship per vendor, in this order, before any other vendor. */
export const GALLERY_TEXT_VENDORS: readonly VendorTint[] = [
  "anthropic",
  "openai",
  "google",
  "deepseek",
  "bytedance",
];

// Light tiers lose to the full model of the same vendor, whatever their date.
export const LIGHT_TIER =
  /(^|[-_.])(mini|nano|lite|haiku|flash|small|tiny|instant|air)([-_.\d]|$)/;

const REASONING = /(^|[-_.])(reason|reasoner|thinking|think|r1|o\d)([-_.\d]|$)/;
const NATIVE_IMAGE = /gpt-image|gemini-[\w.-]*image|nano-banana/;
const IMAGE_TO_VIDEO = /(^|[-_.])i2v([-_.]|$)/;

export function isPaid(model: GalleryModel): boolean {
  if (model.is_free || /:free$/i.test(model.model_name)) return false;
  const price = resolveModelPricing(model);
  return price.input > 0 || price.output > 0 || price.fixed > 0;
}

/** A card can also carry a model that only bills by usage tier. */
const isShowable = (model: GalleryModel) =>
  isPaid(model) || resolveModelPricing(model).usageTiered;

// Code-unit order, not localeCompare: the server and the browser must agree.
export function byId(a: GalleryModel, b: GalleryModel): number {
  if (a.model_name === b.model_name) return 0;
  return a.model_name < b.model_name ? -1 : 1;
}

/** Newest release first, then the model id, so the pick is stable across the
 *  server render, hydration and every client. */
export function byNewest(a: GalleryModel, b: GalleryModel): number {
  return b.release_ts - a.release_ts || byId(a, b);
}

const isLight = (m: GalleryModel) =>
  LIGHT_TIER.test(m.model_name.toLowerCase()) ? 1 : 0;

/** Full tier first, then newest, then the dearer output, then the id. */
export function byFlagship(a: GalleryModel, b: GalleryModel): number {
  return (
    isLight(a) - isLight(b) ||
    b.release_ts - a.release_ts ||
    resolveModelPricing(b).output - resolveModelPricing(a).output ||
    byId(a, b)
  );
}

/**
 * What a card prints. The percentage exists only against a verified
 * `provider_official` price that is above ours; it is never derived from our
 * own lanes or a guess. Token prices quote the output rate (the dearer side
 * of the pair), or the input rate for a model priced on input alone.
 */
export function galleryPrice(model: GalleryModel): GalleryPrice {
  const resolved = resolveModelPricing(model);
  const price = cardPrice(model, resolved);
  if (price.kind === "tiered") return price;
  if (price.kind === "tokens") {
    const pct = verifiedSavingsPct(resolved);
    if (pct !== null) return { kind: "discount", pct };
    return {
      kind: "price",
      amount: price.output > 0 ? price.output : price.input,
      unit: price.unit,
    };
  }
  // cardPrice keeps `official` only when it is verified and above our price.
  const pct =
    price.official === null
      ? 0
      : Math.round((1 - price.value / price.official) * 100);
  return pct > 0
    ? { kind: "discount", pct }
    : { kind: "price", amount: price.value, unit: price.unit };
}

/** 0 for a model whose card shows a verified saving, 1 otherwise: a sort key
 *  that puts real `-XX%` badges first. */
function withoutSaving(model: GalleryModel): number {
  return galleryPrice(model).kind === "discount" ? 0 : 1;
}

// Verified savings first, then a model with its own raster artwork ahead of
// one drawn procedurally, then the newest.
function byMediaAppeal(a: GalleryModel, b: GalleryModel): number {
  const art = (m: GalleryModel) => (modelCoverSlug(m.model_name) ? 0 : 1);
  return (
    withoutSaving(a) - withoutSaving(b) || art(a) - art(b) || byNewest(a, b)
  );
}

/**
 * One vendor's card: the flagship order decides who is in the running (the
 * first GALLERY_FLAGSHIP_POOL, and no light tier while a full model exists),
 * then a verified saving wins inside that pool.
 */
export function pickFlagship(
  models: readonly GalleryModel[],
): GalleryModel | undefined {
  const ranked = [...models].sort(byFlagship);
  const top = ranked[0];
  if (!top) return undefined;
  const pool = ranked
    .slice(0, GALLERY_FLAGSHIP_POOL)
    .filter((m) => isLight(m) === isLight(top));
  return pool.find((m) => withoutSaving(m) === 0) ?? top;
}

/**
 * The one-line audience tag under a text card, read off traits the catalog
 * states (tier, vendor, the reasoning flag), never a benchmark.
 */
export function textTag(model: GalleryModel): TranslationKey {
  const id = model.model_name.toLowerCase();
  if (LIGHT_TIER.test(id)) return "HOME.GALLERY.TAG.FAST";
  switch (vendorTint(model.vendor, model.model_name)) {
    case "anthropic":
      return "HOME.GALLERY.TAG.CLAUDE_CODE";
    case "openai":
      return REASONING.test(id)
        ? "HOME.GALLERY.TAG.REASONING"
        : "HOME.GALLERY.TAG.CODEX";
    case "deepseek":
      return "HOME.GALLERY.TAG.VALUE_REASONING";
    case "google":
      return "HOME.GALLERY.TAG.LONG_CONTEXT";
    default:
      return model.metadata?.isReasoning || REASONING.test(id)
        ? "HOME.GALLERY.TAG.REASONING"
        : "HOME.GALLERY.TAG.GENERAL";
  }
}

/** The one-line tag under a video / image card, from its capability tags. */
export function mediaTag(
  model: GalleryModel,
  modality: GalleryMediaModality,
): TranslationKey {
  const id = model.model_name.toLowerCase();
  if (modality === "video")
    return IMAGE_TO_VIDEO.test(id)
      ? "HOME.GALLERY.TAG.IMAGE_TO_VIDEO"
      : "HOME.GALLERY.TAG.CINEMA_VIDEO";
  if (NATIVE_IMAGE.test(id)) return "HOME.GALLERY.TAG.NATIVE_IMAGE";
  return capabilityTags(model).includes("image-edit")
    ? "HOME.GALLERY.TAG.IMAGE_EDIT"
    : "HOME.GALLERY.TAG.IMAGE_GEN";
}

function pickMedia(models: GalleryModel[]): GalleryMedia[] {
  const candidates = models
    .flatMap((model) => {
      const modality = multimodalModality(model);
      return (modality === "video" || modality === "image") && isShowable(model)
        ? [{ model, modality }]
        : [];
    })
    .sort((a, b) => byMediaAppeal(a.model, b.model));

  const picked: { model: GalleryModel; modality: GalleryMediaModality }[] = [];
  const vendors = new Set<string>();
  const pairs = new Set<string>();
  const has = (m: GalleryModel) => picked.some((p) => p.model === m);
  const take = (c: (typeof candidates)[number]) => {
    picked.push(c);
    vendors.add(c.model.vendor);
    pairs.add(`${c.model.vendor}:${c.modality}`);
  };

  // Video and image in turn, each from a vendor not shown yet when possible.
  for (let round = 0; picked.length < GALLERY_ROW_MAX; round++) {
    let progressed = false;
    for (const modality of GALLERY_MEDIA_ORDER) {
      if (picked.length >= GALLERY_ROW_MAX) break;
      const open = candidates.filter(
        (c) => c.modality === modality && !has(c.model),
      );
      const hit =
        open.find((c) => !vendors.has(c.model.vendor)) ??
        open.find((c) => !pairs.has(`${c.model.vendor}:${c.modality}`));
      if (hit) {
        take(hit);
        progressed = true;
      }
    }
    if (!progressed || round > GALLERY_ROW_MAX) break;
  }

  // Then anything left, in the same order. Every model has its own cover,
  // so no two cards can show the same picture.
  for (const c of candidates) {
    if (picked.length >= GALLERY_ROW_MAX) break;
    if (!has(c.model)) take(c);
  }
  return picked.map((c) => ({ ...c, tag: mediaTag(c.model, c.modality) }));
}

function pickText(models: GalleryModel[]): GalleryText[] {
  const text = models.filter(
    (m) => deriveOutputModality(m) === "text" && isShowable(m),
  );
  const picked: GalleryModel[] = [];
  const take = (m: GalleryModel | undefined) => {
    if (m && picked.length < GALLERY_ROW_MAX && !picked.includes(m))
      picked.push(m);
  };

  const ofTint = (tint: VendorTint) =>
    text.filter(
      (m) => vendorTint(m.vendor, m.model_name) === tint && !picked.includes(m),
    );

  // 1. The five coloured vendors, one flagship each, in order.
  for (const tint of GALLERY_TEXT_VENDORS) take(pickFlagship(ofTint(tint)));

  // 2. Every other vendor's flagship: verified savings, then newest first.
  const others = new Map<string, GalleryModel[]>();
  for (const m of text) {
    if (vendorTint(m.vendor, m.model_name)) continue;
    others.set(m.vendor, [...(others.get(m.vendor) ?? []), m]);
  }
  const flagships = [...others.values()].flatMap((models) => {
    const flagship = pickFlagship(models);
    return flagship ? [flagship] : [];
  });
  for (const m of flagships.sort(
    (a, b) => withoutSaving(a) - withoutSaving(b) || byNewest(a, b),
  ))
    take(m);

  // 3. A small catalog fills up with each coloured vendor's runner-up.
  for (const tint of GALLERY_TEXT_VENDORS) take(pickFlagship(ofTint(tint)));

  // The row opens on the cards with a verified saving (three are on screen
  // at once), the vendor order kept inside each group.
  picked.sort((a, b) => withoutSaving(a) - withoutSaving(b));

  return picked.map((model) => ({
    model,
    tint: vendorTint(model.vendor, model.model_name) ?? "accent",
    tag: textTag(model),
  }));
}

/**
 * The home showcase's two rows, read only from the prefetched browse
 * catalog: up to six flagship text models (one per coloured vendor first) and
 * up to six video / image models alternating modality and spread across
 * vendors (own artwork first). In both rows a model with a verified
 * provider_official saving goes first among its peers, so real `-XX%` badges
 * lead the row as soon as official baselines exist. Free and unpriced models
 * are left out (the gallery is a price list). Pure and deterministic.
 */
export function selectGallery(raw: readonly GalleryModel[]): GallerySelection {
  const models = raw.map(withResolvedVendor);
  return { text: pickText(models), media: pickMedia(models) };
}

/** The saving only against a verified provider_official list price, else null.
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
