import type { PricingCatalogDetail, PricingCatalogModel } from "@/openapi";
import { escapeRegex, vendorSlug } from "@/lib/utils/base";
import { discountPercent } from "@/lib/utils/format/number";

export const PUBLIC_PRICING_TIERS = [
  "default",
  "discount",
  "relay",
  "temp",
] as const;

export type PublicPricingTier = (typeof PUBLIC_PRICING_TIERS)[number];

export type PublicPriceUnit =
  "usd_per_million_tokens" | "usd_per_call" | "usd_per_image";

export type PublicPriceRates = {
  input?: number;
  output?: number;
  cache_read?: number;
  cache_write?: number;
  fixed?: number;
};

export type PublicPriceComparisonKind = "wanmo_standard" | "provider_official";

export type PublicPriceComparison = {
  kind: PublicPriceComparisonKind;
  rates: PublicPriceRates;
  source_url?: string;
  source_checked_at?: string;
};

export type PublicTrainingPolicy = "no_training" | "may_train";

export type PublicPriceOffer = {
  tier: PublicPricingTier;
  ratio: number;
  unit: PublicPriceUnit;
  rates: PublicPriceRates;
  comparison?: PublicPriceComparison;
  source_type?: string;
  provider_label?: string;
  training_policy?: PublicTrainingPolicy;
  price_updated_at?: string;
  ends_at?: string;
};

export type ModelWithPublicPricing<T = PricingCatalogModel> = T & {
  public_price?: PublicPriceOffer;
  public_offers?: PublicPriceOffer[];
};

export type ResolvedModelPricing = {
  isFree: boolean;
  tier: PublicPricingTier | "free" | null;
  ratio: number | null;
  unit: PublicPriceUnit;
  input: number;
  output: number;
  fixed: number;
  cacheRead: number | null;
  cacheWrite: number | null;
  comparisonKind: PublicPriceComparisonKind | null;
  comparisonInput: number | null;
  comparisonOutput: number | null;
  comparisonFixed: number | null;
  comparisonSourceUrl: string | null;
  comparisonCheckedAt: string | null;
  discountPct: number;
  inputDiscountPct: number;
  outputDiscountPct: number;
  trainingPolicy: PublicTrainingPolicy | null;
  priceUpdatedAt: string | null;
  endsAt: string | null;
  hasExplicitOffers: boolean;
};

const PUBLIC_TIER_SET = new Set<string>(PUBLIC_PRICING_TIERS);
const PUBLIC_UNIT_SET = new Set<string>([
  "usd_per_million_tokens",
  "usd_per_call",
  "usd_per_image",
]);

export function isPublicPricingTier(v: unknown): v is PublicPricingTier {
  return typeof v === "string" && PUBLIC_TIER_SET.has(v);
}

function asNonNegativeNumber(v: unknown): number | undefined {
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : undefined;
}

function asNonEmptyString(v: unknown): string | undefined {
  return typeof v === "string" && v.trim().length > 0 ? v.trim() : undefined;
}

function parseRates(raw: unknown): PublicPriceRates | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const rates: PublicPriceRates = {};
  const input = asNonNegativeNumber(r.input);
  const output = asNonNegativeNumber(r.output);
  const cacheRead = asNonNegativeNumber(r.cache_read);
  const cacheWrite = asNonNegativeNumber(r.cache_write);
  const fixed = asNonNegativeNumber(r.fixed);
  if (input !== undefined) rates.input = input;
  if (output !== undefined) rates.output = output;
  if (cacheRead !== undefined) rates.cache_read = cacheRead;
  if (cacheWrite !== undefined) rates.cache_write = cacheWrite;
  if (fixed !== undefined) rates.fixed = fixed;
  return Object.keys(rates).length > 0 ? rates : null;
}

function parseComparison(raw: unknown): PublicPriceComparison | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const c = raw as Record<string, unknown>;
  const rates = parseRates(c.rates);
  if (!rates) return undefined;

  if (c.kind === "provider_official") {
    const sourceUrl = asNonEmptyString(c.source_url);
    const checkedAt = asNonEmptyString(c.source_checked_at);
    // Honesty redline: provider_official is only valid with verifiable https source + timestamp.
    if (sourceUrl?.startsWith("https://") && checkedAt) {
      return {
        kind: "provider_official",
        rates,
        source_url: sourceUrl,
        source_checked_at: checkedAt,
      };
    }
    return undefined;
  }

  if (c.kind === "wanmo_standard") {
    return {
      kind: "wanmo_standard",
      rates,
    };
  }

  return undefined;
}

export function parsePublicPriceOffer(raw: unknown): PublicPriceOffer | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (!isPublicPricingTier(o.tier)) return null;
  if (
    typeof o.ratio !== "number" ||
    !Number.isFinite(o.ratio) ||
    o.ratio <= 0
  ) {
    return null;
  }
  if (typeof o.unit !== "string" || !PUBLIC_UNIT_SET.has(o.unit)) return null;
  const rates = parseRates(o.rates);
  if (!rates) return null;

  const offer: PublicPriceOffer = {
    tier: o.tier,
    ratio: o.ratio,
    unit: o.unit as PublicPriceUnit,
    rates,
  };

  const comparison = parseComparison(o.comparison);
  if (comparison) offer.comparison = comparison;

  const sourceType = asNonEmptyString(o.source_type);
  if (sourceType) offer.source_type = sourceType;

  const providerLabel = asNonEmptyString(o.provider_label);
  if (providerLabel) offer.provider_label = providerLabel;

  if (
    o.training_policy === "no_training" ||
    o.training_policy === "may_train"
  ) {
    offer.training_policy = o.training_policy;
  }

  const updatedAt = asNonEmptyString(o.price_updated_at);
  if (updatedAt) offer.price_updated_at = updatedAt;

  // Honesty redline: ends_at is only permitted on temp tier offers.
  const endsAt = asNonEmptyString(o.ends_at);
  if (o.tier === "temp" && endsAt) offer.ends_at = endsAt;

  return offer;
}

export function normalizeModelPublicPricing<T extends object>(
  model: T,
): ModelWithPublicPricing<T> {
  const rec = model as Record<string, unknown>;
  const primary = parsePublicPriceOffer(rec.public_price);
  const rawOffers = Array.isArray(rec.public_offers) ? rec.public_offers : [];
  const parsedOffers: PublicPriceOffer[] = [];
  const seen = new Set<PublicPricingTier>();

  for (const item of rawOffers) {
    const parsed = parsePublicPriceOffer(item);
    if (parsed && !seen.has(parsed.tier)) {
      seen.add(parsed.tier);
      parsedOffers.push(parsed);
    }
  }

  if (primary && !seen.has(primary.tier)) {
    parsedOffers.unshift(primary);
  }

  parsedOffers.sort(
    (a, b) =>
      PUBLIC_PRICING_TIERS.indexOf(a.tier) -
      PUBLIC_PRICING_TIERS.indexOf(b.tier),
  );

  const out: ModelWithPublicPricing<T> = { ...model };
  if (primary) {
    out.public_price = primary;
  } else if ("public_price" in out) {
    delete out.public_price;
  }

  if (parsedOffers.length > 0) {
    out.public_offers = parsedOffers;
  } else if ("public_offers" in out) {
    delete out.public_offers;
  }

  return out;
}

export function getPublicOffers(
  model: Pick<ModelWithPublicPricing, "public_price" | "public_offers">,
): PublicPriceOffer[] {
  const offers: PublicPriceOffer[] = [];
  const seen = new Set<PublicPricingTier>();
  for (const raw of model.public_offers ?? []) {
    const parsed = parsePublicPriceOffer(raw);
    if (parsed && !seen.has(parsed.tier)) {
      seen.add(parsed.tier);
      offers.push(parsed);
    }
  }
  const primary = parsePublicPriceOffer(model.public_price);
  if (primary && !seen.has(primary.tier)) {
    offers.push(primary);
  }
  return offers.sort(
    (a, b) =>
      PUBLIC_PRICING_TIERS.indexOf(a.tier) -
      PUBLIC_PRICING_TIERS.indexOf(b.tier),
  );
}

export function getDefaultPublicOffer(
  model: Parameters<typeof getPublicOffers>[0],
  offers = getPublicOffers(model),
) {
  return (
    parsePublicPriceOffer(model.public_price) ??
    offers.reduce<PublicPriceOffer | undefined>(
      (best, current) => (!best || current.ratio < best.ratio ? current : best),
      undefined,
    )
  );
}

export function catalogHasExplicitPublicOffers(
  models: readonly ModelWithPublicPricing<PricingCatalogModel>[],
): boolean {
  return models.some(
    (m) => (m.public_offers && m.public_offers.length > 0) || !!m.public_price,
  );
}

export function getAvailablePublicTiers(
  models: readonly ModelWithPublicPricing<PricingCatalogModel>[],
): PublicPricingTier[] {
  const present = new Set<PublicPricingTier>();
  for (const m of models) {
    for (const offer of getPublicOffers(m)) {
      present.add(offer.tier);
    }
  }
  if (present.size === 0) {
    return [...PUBLIC_PRICING_TIERS];
  }
  return PUBLIC_PRICING_TIERS.filter((tier) => present.has(tier));
}

export function resolveModelPricing(
  model: ModelWithPublicPricing<
    Pick<
      PricingCatalogModel,
      | "is_free"
      | "is_fixed_price"
      | "input_price"
      | "output_price"
      | "fixed_price"
      | "original_input_price"
      | "original_output_price"
      | "original_fixed_price"
      | "type"
    >
  >,
  selectedTier: PublicPricingTier | "all" = "all",
): ResolvedModelPricing {
  const offers = getPublicOffers(model);
  const hasExplicitOffers = offers.length > 0;
  const fallbackUnit: PublicPriceUnit = model.is_fixed_price
    ? model.type === "image"
      ? "usd_per_image"
      : "usd_per_call"
    : "usd_per_million_tokens";

  if (model.is_free) {
    // Honesty redline: :free models NEVER report a 100% OFF discount badge.
    const freeOffer =
      (selectedTier !== "all"
        ? offers.find((o) => o.tier === selectedTier)
        : undefined) ??
      parsePublicPriceOffer(model.public_price) ??
      offers[0];
    return {
      isFree: true,
      tier: "free",
      ratio: freeOffer?.ratio ?? null,
      unit: freeOffer?.unit ?? fallbackUnit,
      input: 0,
      output: 0,
      fixed: 0,
      cacheRead: null,
      cacheWrite: null,
      comparisonKind: null,
      comparisonInput: null,
      comparisonOutput: null,
      comparisonFixed: null,
      comparisonSourceUrl: null,
      comparisonCheckedAt: null,
      discountPct: 0,
      inputDiscountPct: 0,
      outputDiscountPct: 0,
      trainingPolicy: freeOffer?.training_policy ?? null,
      priceUpdatedAt: freeOffer?.price_updated_at ?? null,
      endsAt: null,
      hasExplicitOffers,
    };
  }

  const matchedOffer =
    selectedTier === "all"
      ? getDefaultPublicOffer(model, offers)
      : offers.find((o) => o.tier === selectedTier);

  if (matchedOffer) {
    const isFixed =
      matchedOffer.unit === "usd_per_call" ||
      matchedOffer.unit === "usd_per_image" ||
      matchedOffer.rates.fixed !== undefined;
    const input = isFixed ? 0 : (matchedOffer.rates.input ?? 0);
    const output = isFixed ? 0 : (matchedOffer.rates.output ?? 0);
    const fixed = isFixed ? (matchedOffer.rates.fixed ?? 0) : 0;
    const cmp = matchedOffer.comparison;
    const cmpInput = cmp?.rates.input ?? null;
    const cmpOutput = cmp?.rates.output ?? null;
    const cmpFixed = cmp?.rates.fixed ?? null;
    const inputPct = isFixed
      ? discountPercent(fixed, cmpFixed)
      : discountPercent(input, cmpInput);
    const outputPct = isFixed ? 0 : discountPercent(output, cmpOutput);
    const bestPct = Math.max(inputPct, outputPct);

    return {
      isFree: false,
      tier: matchedOffer.tier,
      ratio: matchedOffer.ratio,
      unit: matchedOffer.unit,
      input,
      output,
      fixed,
      cacheRead: matchedOffer.rates.cache_read ?? null,
      cacheWrite: matchedOffer.rates.cache_write ?? null,
      comparisonKind: cmp && bestPct > 0 ? cmp.kind : null,
      comparisonInput: cmp && inputPct > 0 ? cmpInput : null,
      comparisonOutput: cmp && outputPct > 0 ? cmpOutput : null,
      comparisonFixed: cmp && inputPct > 0 ? cmpFixed : null,
      comparisonSourceUrl:
        cmp?.kind === "provider_official" ? (cmp.source_url ?? null) : null,
      comparisonCheckedAt:
        cmp?.kind === "provider_official"
          ? (cmp.source_checked_at ?? null)
          : null,
      discountPct: bestPct,
      inputDiscountPct: inputPct,
      outputDiscountPct: outputPct,
      trainingPolicy: matchedOffer.training_policy ?? null,
      priceUpdatedAt: matchedOffer.price_updated_at ?? null,
      endsAt:
        matchedOffer.tier === "temp" ? (matchedOffer.ends_at ?? null) : null,
      hasExplicitOffers: true,
    };
  }

  // Graceful fallback when legacy gateway omits public_price / public_offers.
  // Never claims provider_official without verifiable source_url + source_checked_at,
  // never fabricates cache_read or training_policy.
  const cmpInput = model.original_input_price ?? null;
  const cmpOutput = model.original_output_price ?? null;
  const cmpFixed = model.original_fixed_price ?? null;
  const inputPct = model.is_fixed_price
    ? discountPercent(model.fixed_price, cmpFixed)
    : discountPercent(model.input_price, cmpInput);
  const outputPct = model.is_fixed_price
    ? 0
    : discountPercent(model.output_price, cmpOutput);
  const bestPct = Math.max(inputPct, outputPct);

  return {
    isFree: false,
    tier: bestPct > 0 ? "discount" : "default",
    ratio: null,
    unit: fallbackUnit,
    input: model.is_fixed_price ? 0 : model.input_price,
    output: model.is_fixed_price ? 0 : model.output_price,
    fixed: model.is_fixed_price ? model.fixed_price : 0,
    cacheRead: null,
    cacheWrite: null,
    comparisonKind: bestPct > 0 ? "wanmo_standard" : null,
    comparisonInput: inputPct > 0 ? cmpInput : null,
    comparisonOutput: outputPct > 0 ? cmpOutput : null,
    comparisonFixed: inputPct > 0 ? cmpFixed : null,
    comparisonSourceUrl: null,
    comparisonCheckedAt: null,
    discountPct: bestPct,
    inputDiscountPct: inputPct,
    outputDiscountPct: outputPct,
    trainingPolicy: null,
    priceUpdatedAt: null,
    endsAt: null,
    hasExplicitOffers: false,
  };
}

export function modelMatchesPublicTier(
  model: ModelWithPublicPricing<PricingCatalogModel>,
  tier: PublicPricingTier | "all",
  catalogUsesExplicitOffers: boolean,
): boolean {
  if (tier === "all") return true;
  const offers = getPublicOffers(model);
  if (offers.length > 0) {
    return offers.some((o) => o.tier === tier);
  }
  if (catalogUsesExplicitOffers) {
    return false;
  }
  // Legacy gateway fallback when no model carries public_offers yet.
  if (model.is_free) return false;
  const resolved = resolveModelPricing(model, "all");
  if (tier === "discount") return resolved.discountPct > 0;
  if (tier === "default") return true;
  return false;
}

export function modelCost(
  model:
    | Pick<
        PricingCatalogDetail,
        | "is_free"
        | "is_fixed_price"
        | "fixed_price"
        | "input_price"
        | "output_price"
      >
    | undefined,
  inputTokens: number,
  outputTokens: number,
): number {
  if (!model || model.is_free) return 0;
  if (model.is_fixed_price) return model.fixed_price ?? 0;
  return (
    (inputTokens * model.input_price + outputTokens * model.output_price) /
    1_000_000
  );
}

export function isMediaType(type: string | undefined): boolean {
  return type != null && type !== "text";
}

// Columns vary per model, so values are read through typeof guards rather
// than assumed: this mirrors the gateway's open row map.
export type GridPricingRow = Record<string, unknown>;

export type EndpointInfo = {
  method: string;
  path: string;
};

export function groupModelsByType<
  T extends { model_name: string; tags: string[]; release_ts: number },
>(models: T[]) {
  const modelsByType: { tag: string; models: T[] }[] = [];
  const typeMap = new Map<string, T[]>();
  for (const model of models) {
    const tag = model.tags[0] ?? "Other";
    const list = typeMap.get(tag);
    if (list) list.push(model);
    else typeMap.set(tag, [model]);
  }
  const typeOrder = ["Text", "Image", "Video"];
  const typeRank = (tag: string) => {
    const idx = typeOrder.indexOf(tag);
    return idx === -1 ? typeOrder.length : idx;
  };
  for (const [tag, tagModels] of typeMap) {
    tagModels.sort((a, b) => {
      const diff = b.release_ts - a.release_ts;
      return diff !== 0 ? diff : a.model_name.localeCompare(b.model_name);
    });
    modelsByType.push({ tag, models: tagModels });
  }
  modelsByType.sort((a, b) => {
    const diff = typeRank(a.tag) - typeRank(b.tag);
    return diff !== 0 ? diff : a.tag.localeCompare(b.tag);
  });
  return modelsByType;
}

// Vendor identity is an id comparison, not a name one: names collide across
// sources, so two rows can read "OpenAI" and be different vendors.
export function findSimilarModels(
  all: PricingCatalogModel[],
  current: { model_name: string; vendor_id: number; tags: string[] },
  limit = 6,
): { sameVendor: PricingCatalogModel[]; sameTag: PricingCatalogModel[] } {
  const others = all.filter((m) => m.model_name !== current.model_name);

  const sameVendor = others
    .filter((m) => m.vendor_id === current.vendor_id)
    .slice(0, 3);

  const currentTags = new Set(current.tags ?? []);
  const sameTag = others
    .filter(
      (m) =>
        m.vendor_id !== current.vendor_id &&
        (m.tags ?? []).some((t) => currentTags.has(t)),
    )
    .slice(0, limit - sameVendor.length);

  return { sameVendor, sameTag };
}

export function findContextTag(model: { tags: string[] }): string | undefined {
  return (model.tags ?? []).find((tag) => /\d+K$|\d+\.\d+K$/.test(tag));
}

export function vendorDisplayName(name: string): string {
  return name.replace(/\b\w/g, (c) => c.toUpperCase());
}

// Searchers type the model family ("glm api", "kimi api"), not the company.
const VENDOR_FAMILY: Record<string, string> = {
  alibaba: "Qwen",
  anthropic: "Claude",
  baidu: "ERNIE",
  bytedance: "Doubao",
  google: "Gemini",
  ibm: "Granite",
  meituan: "LongCat",
  meta: "Llama",
  microsoft: "Phi",
  moonshot: "Kimi",
  nvidia: "Nemotron",
  openai: "GPT",
  perplexity: "Sonar",
  tencent: "Hunyuan",
  xai: "Grok",
  xiaomi: "MiMo",
  zhipu: "GLM",
};

export function vendorSeoName(name: string): string {
  const family = VENDOR_FAMILY[vendorSlug(name)];
  const display = vendorDisplayName(name);
  return family ? `${display} ${family}` : display;
}

export type GroupEntry = { group: string; ratio: number };

// Lanes synced from IMS are named "ims-lane-<8 hex>-<provider>-<model>". The
// sync id is internal, so it never reaches a label.
const IMS_LANE_PREFIX_RE = /^ims-lane-[0-9a-f]{8}-/i;

export function groupDisplayLabel(group: string, model: string | null): string {
  const lane = group.replace(IMS_LANE_PREFIX_RE, "") || group;
  if (!model) return lane;
  const stripped = lane
    .replace(new RegExp(`-?${escapeRegex(model)}$`), "")
    .replace(/-+$/, "");
  return stripped.length > 0 ? stripped : lane;
}

export function buildGroupEntries(
  enableGroups: readonly string[],
  groupRatioMap: Record<string, number>,
): GroupEntry[] {
  const entries: GroupEntry[] = [];
  for (const group of enableGroups) {
    const ratio = groupRatioMap[group];
    if (ratio === undefined) continue;
    entries.push({ group, ratio });
  }
  return entries.sort((a, b) => a.ratio - b.ratio);
}

export function gridPricingColumns(rows: GridPricingRow[]): string[] {
  const first = rows[0];
  if (!first) return [];
  return Object.keys(first).filter(
    (k) => k !== "Pricing" && k !== "PricingSuffix",
  );
}

export function gridPriceParts(
  row: GridPricingRow,
  multiplier = 1,
): { price: number; suffix: string } {
  return {
    price: typeof row.Pricing === "number" ? row.Pricing * multiplier : 0,
    suffix: typeof row.PricingSuffix === "string" ? row.PricingSuffix : "",
  };
}

const alnum = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

// The human name people search ("DeepSeek V4 Pro") from the catalog blurb's
// opening "<Name> is ...", trusted only when it spells exactly the model id.
export function modelDisplayName(model: {
  model_name: string;
  description?: string | null;
}): string {
  const id = model.model_name.replace(/:free$/, "");
  const match = model.description?.match(/^(.{3,48}?) (?:is|are) /);
  const name = match?.[1];
  return name &&
    /^[\w .+-]+$/.test(name) &&
    /[A-Z0-9]/.test(name) &&
    alnum(id) === alnum(name)
    ? name
    : id;
}
