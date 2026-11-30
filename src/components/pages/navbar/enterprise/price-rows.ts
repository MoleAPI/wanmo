import {
  byFlagship,
  isPaid,
  type GalleryModel,
} from "@/components/pages/navbar/home/model-gallery";
import {
  billingMethod,
  deriveOutputModality,
  isFlatVariant,
  type BillingMethod,
} from "@/lib/api/model-modality";
import { withResolvedVendor } from "@/lib/api/model-vendor";
import { modelDisplayName, resolveModelPricing } from "@/lib/api/pricing";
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

export const ENTERPRISE_PRICE_ROW_MAX = 6;

/** Native protocols in display order, each with the vendor whose flagship
 *  models represent it in the table. */
const NATIVE_PROTOCOLS = [
  {
    label: "OpenAI",
    endpoints: ["openai", "openai-response"],
    vendor: "openai",
  },
  { label: "Anthropic", endpoints: ["anthropic"], vendor: "anthropic" },
  { label: "Gemini", endpoints: ["gemini"], vendor: "google" },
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

  return {
    modelId: model.model_name,
    modelName: modelDisplayName(model),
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

/**
 * Up to six representative models: two flagship text models for each native
 * protocol first (OpenAI, Anthropic, Gemini in turn), then other models
 * served over a native protocol, then anything else. Deterministic, so the
 * server render and hydration pick the same rows.
 */
export function selectEnterpriseModels(
  raw: readonly GalleryModel[] | null | undefined,
): GalleryModel[] {
  const eligible = (raw ?? [])
    .map(withResolvedVendor)
    .filter(isRepresentative)
    .sort(byFlagship);
  const text = eligible.filter((m) => deriveOutputModality(m) === "text");
  const picked: GalleryModel[] = [];
  const take = (model: GalleryModel | undefined) => {
    if (
      model &&
      picked.length < ENTERPRISE_PRICE_ROW_MAX &&
      !picked.includes(model)
    )
      picked.push(model);
  };

  for (let round = 0; round < 2; round++)
    for (const protocol of NATIVE_PROTOCOLS)
      take(
        text.find(
          (m) =>
            !picked.includes(m) &&
            vendorSlug(m.vendor) === protocol.vendor &&
            nativeProtocols(m).includes(protocol.label),
        ),
      );
  for (const m of text) if (nativeProtocols(m).length > 0) take(m);
  for (const m of eligible) take(m);
  return picked;
}

/** The table rows. An unreadable or empty catalog gives no rows, and the page
 *  then says prices are unavailable instead of showing sample figures. */
export function buildEnterprisePriceRows(
  models: readonly GalleryModel[] | null | undefined,
): EnterprisePriceRow[] {
  return selectEnterpriseModels(models).map(buildEnterprisePriceRow);
}
