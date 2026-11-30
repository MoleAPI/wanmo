import {
  byFlagship,
  isPaid,
  type GalleryModel,
} from "@/components/pages/navbar/home/model-gallery";
import {
  deriveOutputModality,
  fmtFixedPrice,
  isFlatVariant,
} from "@/lib/api/model-modality";
import { withResolvedVendor } from "@/lib/api/model-vendor";
import {
  getDefaultPublicOffer,
  modelDisplayName,
  resolveModelPricing,
  type PublicPriceRates,
} from "@/lib/api/pricing";
import { hasRealVendor, modelHref, vendorSlug } from "@/lib/utils/base";
import { dayjs } from "@/lib/utils/format/date";
import type { PriceQuote, PriceUnit } from "@/lib/alternatives/types";

/**
 * The Wanmo side of C05: a view over the public catalog and the price
 * resolver the pricing and model pages already use. No price is typed here.
 * The catalog's own verified `provider_official` comparison (source URL and
 * check date attached by the gateway) is the only second price it carries.
 */

export type AlternativeModality = "text" | "image" | "video";

export type OfficialListPrice = {
  quote: PriceQuote;
  sourceUrl: string;
  /** ISO day (UTC) the gateway recorded for the source check. */
  checkedAt: string;
};

export type WanmoCatalogRow = {
  modelId: string;
  modelName: string;
  vendor: string;
  modality: AlternativeModality;
  detailHref: ReturnType<typeof modelHref>;
  /** null: the catalog states no usable price, its offer has ended, or the
   *  unit cannot be compared (see `listedPrice`). */
  quote: PriceQuote | null;
  /** A fixed video price exactly as the model page prints it. The public
   *  unit says "per call" while the catalog bills video by duration, so the
   *  price is shown but never multiplied into a workload cost. */
  listedPrice: string | null;
  /** ISO day of the catalog's own price timestamp. Never the render time. */
  priceUpdatedAt: string | null;
  /** The model vendor's official list price as the catalog records it. */
  official: OfficialListPrice | null;
};

export const ALTERNATIVE_ROW_MAX: Record<AlternativeModality, number> = {
  text: 3,
  image: 4,
  video: 4,
};

function utcDay(value: string | null | undefined): string | null {
  if (!value) return null;
  const day = dayjs.utc(value);
  return day.isValid() ? day.format("YYYY-MM-DD") : null;
}

function positive(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

// A zero or missing rate on a paid model is unknown, never free.
function toQuote(
  unit: PriceUnit,
  rates: { input?: number; output?: number; fixed?: number },
): PriceQuote | null {
  if (unit === "usd_per_million_tokens") {
    if (!positive(rates.input) || !positive(rates.output)) return null;
    return {
      unit,
      currency: "USD",
      rates: { input: rates.input, output: rates.output },
    };
  }
  if (!positive(rates.fixed)) return null;
  return { unit, currency: "USD", rates: { fixed: rates.fixed } };
}

function officialRates(rates: PublicPriceRates) {
  return { input: rates.input, output: rates.output, fixed: rates.fixed };
}

export function buildWanmoCatalogRow(
  raw: GalleryModel,
  now: number,
): WanmoCatalogRow {
  const model = withResolvedVendor(raw);
  const pricing = resolveModelPricing(model);
  const offer = getDefaultPublicOffer(model);
  // An offer past its end date must not be compared any more.
  const ended = !!pricing.endsAt && dayjs(pricing.endsAt).valueOf() < now;
  const modality = deriveOutputModality(model);
  const ambiguousVideo =
    modality === "video" && pricing.unit !== "usd_per_million_tokens";
  const quote =
    ended || ambiguousVideo
      ? null
      : toQuote(pricing.unit, {
          input: pricing.input,
          output: pricing.output,
          fixed: pricing.fixed,
        });
  const comparison = offer?.comparison;
  const checkedAt = utcDay(comparison?.source_checked_at);
  const officialQuote =
    comparison && offer && !ambiguousVideo
      ? toQuote(offer.unit, officialRates(comparison.rates))
      : null;

  return {
    modelId: model.model_name,
    modelName: modelDisplayName(model),
    vendor: model.vendor,
    modality: modality === "image" || modality === "video" ? modality : "text",
    detailHref: modelHref(model.model_name, model.vendor),
    quote,
    listedPrice:
      ambiguousVideo && !ended && positive(pricing.fixed)
        ? fmtFixedPrice(pricing.fixed, model)
        : null,
    priceUpdatedAt: utcDay(pricing.priceUpdatedAt),
    official:
      officialQuote && comparison?.source_url && checkedAt
        ? { quote: officialQuote, sourceUrl: comparison.source_url, checkedAt }
        : null,
  };
}

function hasOfficial(model: GalleryModel): number {
  return getDefaultPublicOffer(model)?.comparison ? 0 : 1;
}

/**
 * Models for one modality: public, callable now, priced, with a real vendor
 * page. Models carrying a verified official list price lead (they are the
 * ones a bar can be drawn for), one per vendor before a vendor repeats.
 * Deterministic, so the server render and hydration pick the same rows.
 */
export function selectAlternativeModels(
  raw: readonly GalleryModel[] | null | undefined,
  modality: AlternativeModality,
): GalleryModel[] {
  const eligible = (raw ?? [])
    .map(withResolvedVendor)
    .filter(
      (model) =>
        model.online &&
        isPaid(model) &&
        !isFlatVariant(model) &&
        hasRealVendor(model.vendor) &&
        deriveOutputModality(model) === modality,
    )
    .sort((a, b) => hasOfficial(a) - hasOfficial(b) || byFlagship(a, b));
  const max = ALTERNATIVE_ROW_MAX[modality];
  const picked: GalleryModel[] = [];
  const vendors = new Set<string>();
  for (const model of eligible) {
    if (picked.length >= max) break;
    const vendor = vendorSlug(model.vendor);
    if (vendors.has(vendor)) continue;
    vendors.add(vendor);
    picked.push(model);
  }
  for (const model of eligible) {
    if (picked.length >= max) break;
    if (!picked.includes(model)) picked.push(model);
  }
  return picked;
}

export function buildWanmoCatalogRows(
  models: readonly GalleryModel[] | null | undefined,
  modality: AlternativeModality,
  now: number,
): WanmoCatalogRow[] {
  return selectAlternativeModels(models, modality).map((model) =>
    buildWanmoCatalogRow(model, now),
  );
}
