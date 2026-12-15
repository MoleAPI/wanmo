import {
  byFlagship,
  galleryPrice,
  GALLERY_FLAGSHIP_POOL,
  isPaid,
  LIGHT_TIER,
  type GalleryModel,
} from "@/components/pages/navbar/home/model-gallery";
import {
  billingMethod,
  deriveOutputModality,
  isFlatVariant,
  type BillingMethod,
} from "@/lib/api/model-modality";
import { withResolvedVendor } from "@/lib/api/model-vendor";
import {
  modelDisplayName,
  resolveModelPricing,
  vendorDisplayName,
} from "@/lib/api/pricing";
import { hasRealVendor, modelHref, vendorSlug } from "@/lib/utils/base";
import { dayjs } from "@/lib/utils/format/date";
import { formatPrice } from "@/lib/utils/format/number";

/**
 * Pricing at a glance (enterprise page E02): a view model over the same
 * public catalog and the same price resolver the pricing and model pages use.
 * Nothing here is a hand-written price, and nothing is computed in the
 * browser beyond formatting.
 */

export type EnterprisePriceColumn = "input" | "output" | "cache";

export type EnterprisePriceRow = {
  modelId: string;
  modelName: string;
  /** Vendor as the catalog names it, for the row's vendor line. */
  vendor: string;
  /** Whole percent below the provider's own list price, only when the
   *  catalog carries a verified `provider_official` comparison above our
   *  price. null is "no badge", never a guessed or zero saving. */
  discountPct: number | null;
  /** Native wire formats the model is served over: OpenAI, Anthropic, Gemini. */
  nativeProtocols: string[];
  currency: "USD";
  /** What one unit of the price is. A per-image or per-second price is never
   *  folded into a per-token one. */
  unit: BillingMethod;
  /** Formatted price, or null when the catalog does not state one. null is
   *  "see details" in the UI, never zero. */
  input: string | null;
  output: string | null;
  cacheRead: string | null;
  cacheWrite: string | null;
  /** Columns that do not apply to this model at all ("N/A"), as opposed to a
   *  price that is merely unknown (null above). */
  notApplicable: EnterprisePriceColumn[];
  /** ISO day (UTC) from the catalog's own price timestamp. Never the render
   *  time; null when the source has none. */
  updatedAt: string | null;
  detailHref: ReturnType<typeof modelHref>;
};

/** Rows per vendor, and rows shown when none of the curated vendors is in
 *  the catalog. */
export const ENTERPRISE_ROWS_PER_VENDOR = 2;
export const ENTERPRISE_FALLBACK_ROW_MAX = 6;

/**
 * The vendors the table represents, in display order. A vendor is matched by
 * the catalog's vendor slug or, for a row the gateway left unattributed, by
 * the model id. Which models appear is decided by the live catalog alone.
 */
export const ENTERPRISE_VENDORS = [
  { key: "openai", slugs: ["openai"], id: /^(gpt-|chatgpt|o\d)/ },
  { key: "anthropic", slugs: ["anthropic", "claude"], id: /^claude/ },
  {
    key: "google",
    slugs: ["google", "google-ai", "google-vertex", "vertex-ai", "gemini"],
    id: /^gemini/,
  },
  { key: "deepseek", slugs: ["deepseek"], id: /^deepseek/ },
  {
    key: "qwen",
    slugs: ["alibaba", "alibaba-cloud", "aliyun", "qwen", "tongyi"],
    id: /^(qwen|qwq)/,
  },
  { key: "xai", slugs: ["xai", "x-ai", "grok"], id: /^grok/ },
] as const;

export type EnterpriseVendorKey = (typeof ENTERPRISE_VENDORS)[number]["key"];

/** Native protocols in display order. */
const NATIVE_PROTOCOLS = [
  { label: "OpenAI", endpoints: ["openai", "openai-response"] },
  { label: "Anthropic", endpoints: ["anthropic"] },
  { label: "Gemini", endpoints: ["gemini"] },
] as const;

function nativeProtocols(model: GalleryModel): string[] {
  const served = model.supported_endpoint_types ?? [];
  return NATIVE_PROTOCOLS.filter((protocol) =>
    protocol.endpoints.some((endpoint) => served.includes(endpoint)),
  ).map((protocol) => protocol.label);
}

// A missing, zero or non-finite rate is unknown, not free.
function money(value: number | null | undefined): string | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? formatPrice(value)
    : null;
}

function sourceDay(value: string | null): string | null {
  if (!value) return null;
  const day = dayjs.utc(value);
  return day.isValid() ? day.format("YYYY-MM-DD") : null;
}

export function buildEnterprisePriceRow(raw: GalleryModel): EnterprisePriceRow {
  const model = withResolvedVendor(raw);
  const pricing = resolveModelPricing(model);
  const isFixed = pricing.unit !== "usd_per_million_tokens";
  const unit = billingMethod({ ...model, is_fixed_price: isFixed });
  const modality = deriveOutputModality(model);
  const notApplicable: EnterprisePriceColumn[] = [];

  let input: string | null = null;
  let output: string | null = null;
  let cacheRead: string | null = null;
  let cacheWrite: string | null = null;

  if (isFixed) {
    // One flat price: per image or per second of video on the output side,
    // per call on the input side. Token caching does not apply.
    const flat = money(pricing.fixed);
    if (unit === "image" || unit === "second") {
      output = flat;
      notApplicable.push("input");
    } else {
      input = flat;
      notApplicable.push("output");
    }
    notApplicable.push("cache");
  } else {
    input = money(pricing.input);
    output = money(pricing.output);
    if (modality === "embeddings") notApplicable.push("output");
    cacheRead = money(pricing.cacheRead);
    cacheWrite = money(pricing.cacheWrite);
    // A public offer that lists no cache rate means the model has none. A
    // legacy row without offers says nothing either way, so it stays unknown.
    if (!cacheRead && !cacheWrite && pricing.hasExplicitOffers)
      notApplicable.push("cache");
  }

  const price = galleryPrice(model);

  return {
    modelId: model.model_name,
    modelName: modelDisplayName(model),
    vendor: vendorDisplayName(model.vendor),
    discountPct: price.kind === "discount" ? price.pct : null,
    nativeProtocols: nativeProtocols(model),
    currency: "USD",
    unit,
    input,
    output,
    cacheRead,
    cacheWrite,
    notApplicable,
    updatedAt: sourceDay(pricing.priceUpdatedAt),
    detailHref: modelHref(model.model_name, model.vendor),
  };
}

// Public, callable now, priced, and with a real vendor page to link to.
function isRepresentative(model: GalleryModel): boolean {
  return (
    model.online &&
    isPaid(model) &&
    !isFlatVariant(model) &&
    hasRealVendor(model.vendor)
  );
}

const bareId = (model: GalleryModel) =>
  model.model_name
    .toLowerCase()
    .replace(/:[a-z]+$/, "")
    .replace(/^.*\//, "");

export function enterpriseVendorOf(
  model: GalleryModel,
): EnterpriseVendorKey | null {
  const slug = vendorSlug(model.vendor);
  const id = bareId(model);
  const hit = ENTERPRISE_VENDORS.find(
    (vendor) =>
      vendor.slugs.some((known) => known === slug) || vendor.id.test(id),
  );
  return hit?.key ?? null;
}

// A dated snapshot, a release-channel word or a premium re-pack names a
// variant of a model, not another model.
const SNAPSHOT = /[-_.@](20\d{2}[-_.]?\d{2}[-_.]?\d{2}|\d{4,8})(?=$|[-_.])/g;
const CHANNEL =
  /[-_.](latest|preview|exp|experimental|beta|stable)(?=$|[-_.])/g;
const PREMIUM = /[-_.](pro|max|ultra|plus|high|xhigh)$/;

const canonicalId = (model: GalleryModel) =>
  bareId(model).replace(SNAPSHOT, "").replace(CHANNEL, "");

/**
 * The product line a model belongs to: its id without snapshot, channel and
 * version numbers ("gpt-5.5" and "gpt-5.4" are both "gpt", "claude-opus-5"
 * is "claude-opus"). One line gives the table one row, its newest model.
 */
export function modelLine(model: GalleryModel): string {
  return canonicalId(model)
    .replace(/\d+([._]\d+)*[a-z]?/g, "")
    .replace(/[-_.]+/g, "-")
    .replace(/^-|-$/g, "");
}

const isLight = (model: GalleryModel) => LIGHT_TIER.test(bareId(model));
const hasSaving = (model: GalleryModel) =>
  galleryPrice(model).kind === "discount";

/**
 * One vendor's rows. Ranked full tier first and newest first, then:
 * a premium re-pack ("gpt-5.5-pro") is dropped while the model it re-packs
 * ("gpt-5.5") is on sale, so the table never stacks "pro" variants;
 * each product line keeps its newest model only, so an older generation
 * never sits next to the current one;
 * inside the first GALLERY_FLAGSHIP_POOL lines a verified saving goes first,
 * but a light tier never passes a full model.
 */
export function pickVendorFlagships(
  models: readonly GalleryModel[],
): GalleryModel[] {
  const ranked = [...models].sort(byFlagship);
  const onSale = new Set(ranked.map(canonicalId));
  const lines = new Set<string>();
  const representatives: GalleryModel[] = [];
  for (const model of ranked) {
    const id = canonicalId(model);
    if (PREMIUM.test(id) && onSale.has(id.replace(PREMIUM, ""))) continue;
    const line = modelLine(model);
    if (lines.has(line)) continue;
    lines.add(line);
    representatives.push(model);
  }
  return representatives
    .slice(0, GALLERY_FLAGSHIP_POOL)
    .map((model, index) => ({ model, index }))
    .sort(
      (a, b) =>
        Number(isLight(a.model)) - Number(isLight(b.model)) ||
        Number(!hasSaving(a.model)) - Number(!hasSaving(b.model)) ||
        a.index - b.index,
    )
    .slice(0, ENTERPRISE_ROWS_PER_VENDOR)
    .map((entry) => entry.model);
}

/**
 * The models in the table: for OpenAI, Anthropic, Google Gemini, DeepSeek,
 * Qwen and xAI in turn, up to two current flagship text models each (see
 * pickVendorFlagships). A catalog with none of those vendors shows one
 * flagship per vendor it does have, text models first. Deterministic, so the
 * server render and hydration pick the same rows.
 */
export function selectEnterpriseModels(
  raw: readonly GalleryModel[] | null | undefined,
): GalleryModel[] {
  const eligible = (raw ?? []).map(withResolvedVendor).filter(isRepresentative);
  const text = eligible.filter((m) => deriveOutputModality(m) === "text");

  const curated = ENTERPRISE_VENDORS.flatMap((vendor) =>
    pickVendorFlagships(
      text.filter((m) => enterpriseVendorOf(m) === vendor.key),
    ),
  );
  if (curated.length > 0) return curated;

  const picked: GalleryModel[] = [];
  const vendors = new Set<string>();
  const nonText = eligible.filter((m) => deriveOutputModality(m) !== "text");
  for (const model of [...text.sort(byFlagship), ...nonText.sort(byFlagship)]) {
    const vendor = vendorSlug(model.vendor);
    if (vendors.has(vendor) || picked.length >= ENTERPRISE_FALLBACK_ROW_MAX)
      continue;
    vendors.add(vendor);
    picked.push(model);
  }
  return picked;
}

/** The table rows. An unreadable or empty catalog gives no rows, and the page
 *  then says prices are unavailable instead of showing sample figures. */
export function buildEnterprisePriceRows(
  models: readonly GalleryModel[] | null | undefined,
): EnterprisePriceRow[] {
  return selectEnterpriseModels(models).map(buildEnterprisePriceRow);
}
