import type {
  GroupClientRestriction,
  GroupClientRestrictions,
} from "@/lib/validation/data-policy";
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

/**
 * Honesty redline: the only comparison ever shown is a verified provider list
 * price. The gateway's old `wanmo_standard` kind compared our own 0.65x lane
 * with our own 1.0x lane and painted "Save 35%" across the catalog; it is
 * dropped at parse time and never reaches a strikethrough or badge.
 */
export type PublicPriceComparisonKind = "provider_official";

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

/** One branch of a multi-tier billing expression, before the group ratio. */
export type PublicPriceTier = {
  label: string;
  /** Exclusive lower and inclusive upper context bounds, in tokens. */
  min_len?: number;
  max_len?: number;
  time_based: boolean;
  standard: boolean;
  rates: PublicPriceRates;
};

export type ModelWithPublicPricing<T = PricingCatalogModel> = T & {
  public_price?: PublicPriceOffer;
  public_offers?: PublicPriceOffer[];
  public_tiers?: PublicPriceTier[];
  is_tiered?: boolean;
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
  offerCount: number;
  /** Bills by usage tier and has no public price: show words, not a number. */
  usageTiered: boolean;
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

  return undefined;
}

/** A strikethrough / "Save X%" may render only for a verified official price. */
export function isVerifiedOfficialComparison(
  kind: PublicPriceComparisonKind | null | undefined,
  sourceUrl: string | null | undefined,
): boolean {
  return kind === "provider_official" && !!sourceUrl?.startsWith("https://");
}

/**
 * Every `:free` surface (filter chip, footer link, plan perk, stat cell,
 * footnote) renders only when the catalog actually has free models. An empty
 * `counts.free` must not keep advertising them.
 */
export function showFreeSurfaces(
  freeCount: number | null | undefined,
): boolean {
  return typeof freeCount === "number" && freeCount > 0;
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

function parsePublicTiers(raw: unknown): PublicPriceTier[] {
  if (!Array.isArray(raw) || raw.length < 2) return [];
  const tiers: PublicPriceTier[] = [];
  for (const item of raw) {
    const tier = (item ?? {}) as Record<string, unknown>;
    const label = asNonEmptyString(tier.label);
    const rates = parseRates(tier.rates);
    // A table missing one of its tiers would misquote the model.
    if (!label || !rates) return [];
    const min = asNonNegativeNumber(tier.min_len);
    const max = asNonNegativeNumber(tier.max_len);
    tiers.push({
      label,
      ...(min !== undefined && { min_len: min }),
      ...(max !== undefined && { max_len: max }),
      time_based: tier.time_based === true,
      standard: tier.standard === true,
      rates,
    });
  }
  return tiers;
}

/** Bills by usage tier with no public price to quote. */
export function isUsageTiered(
  model: Pick<
    ModelWithPublicPricing,
    "is_free" | "is_tiered" | "public_price" | "public_offers"
  >,
): boolean {
  return !!model.is_tiered && !model.is_free && !getDefaultPublicOffer(model);
}

/**
 * The gateway derives the flat price fields of a tiered model from ratios it
 * does not bill by. Replace them with the public price, or with zero (unknown)
 * when there is none, so no reader can quote the stale numbers.
 */
function replaceTieredPrices(
  model: ModelWithPublicPricing<Record<string, unknown>>,
  offer: PublicPriceOffer | undefined,
) {
  const fixed = offer && offer.unit !== "usd_per_million_tokens";
  model.is_tiered = true;
  model.is_fixed_price = !!fixed;
  model.fixed_price = fixed ? (offer.rates.fixed ?? 0) : 0;
  model.input_price = fixed ? 0 : (offer?.rates.input ?? 0);
  model.output_price = fixed ? 0 : (offer?.rates.output ?? 0);
  delete model.original_fixed_price;
  delete model.original_input_price;
  delete model.original_output_price;
}

export function normalizeModelPublicPricing<T extends object>(
  model: T,
  tieredModels?: readonly string[],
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

  const tiers = parsePublicTiers(rec.public_tiers);
  if (tiers.length > 0) out.public_tiers = tiers;
  else delete out.public_tiers;

  if (
    rec.is_tiered === true ||
    tiers.length > 0 ||
    tieredModels?.includes(String(rec.model_name))
  ) {
    replaceTieredPrices(
      out as ModelWithPublicPricing<Record<string, unknown>>,
      primary ?? getDefaultPublicOffer({}, parsedOffers),
    );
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

/**
 * One public price per model: the gateway's `public_price`, else its cheapest
 * offer. Upstream lanes stay behind priority routing and are never a choice
 * the catalog asks the reader to make.
 */
const resolvedPricingCache = new WeakMap<object, ResolvedModelPricing>();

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
): ResolvedModelPricing {
  const cached = resolvedPricingCache.get(model);
  if (cached) return cached;
  const result = computeResolvedModelPricing(model);
  resolvedPricingCache.set(model, result);
  return result;
}

function computeResolvedModelPricing(
  model: Parameters<typeof resolveModelPricing>[0],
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
    const freeOffer = parsePublicPriceOffer(model.public_price) ?? offers[0];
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
      offerCount: offers.length,
      usageTiered: false,
    };
  }

  const matchedOffer = getDefaultPublicOffer(model, offers);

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
      offerCount: offers.length,
      usageTiered: false,
    };
  }

  // Legacy gateway without public_price / public_offers: the catalog price is
  // the public price. original_* is our own 1.0x baseline, not an official
  // list price, so it never becomes a comparison or a discount.
  const usageTiered = isUsageTiered(model);
  return {
    isFree: false,
    tier: "default",
    ratio: null,
    unit: fallbackUnit,
    input: usageTiered || model.is_fixed_price ? 0 : model.input_price,
    output: usageTiered || model.is_fixed_price ? 0 : model.output_price,
    fixed: !usageTiered && model.is_fixed_price ? model.fixed_price : 0,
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
    trainingPolicy: null,
    priceUpdatedAt: null,
    endsAt: null,
    hasExplicitOffers: false,
    offerCount: 0,
    usageTiered,
  };
}

/** null when the model bills by usage tier and has no public price.
 *  shortcut: a long request is estimated at the standard tier; pick the tier
 *  from public_tiers if the estimate must hold before the log replaces it. */
export function modelCost(
  model:
    | ModelWithPublicPricing<
        Pick<
          PricingCatalogDetail,
          | "is_free"
          | "is_fixed_price"
          | "fixed_price"
          | "input_price"
          | "output_price"
        >
      >
    | undefined,
  inputTokens: number,
  outputTokens: number,
): number | null {
  if (!model || model.is_free) return 0;
  if (isUsageTiered(model)) return null;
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

export type PricingData = {
  usableGroup?: Record<string, string>;
  groupClientRestrictions?: GroupClientRestrictions;
  /** Models billed by a tiered expression. */
  tieredModels?: string[];
};

export type LaneTierLabel = "Official" | "Eco" | "Balanced" | "Stable";

export type GroupDisplayLabelOptions = {
  usableGroup?: Record<string, string>;
  siblingGroups?: readonly string[];
};

const TIER_CANONICAL: Record<string, LaneTierLabel> = {
  official: "Official",
  eco: "Eco",
  balanced: "Balanced",
  stable: "Stable",
};

// Lanes synced from IMS are named "ims-lane-<8 hex>-<provider>-<model>". The
// sync id is internal, so it never reaches a label.
const IMS_LANE_PREFIX_RE = /^ims-lane-[0-9a-f]{8}-/i;
const USABLE_GROUP_VIA_RE =
  /\bvia\s+(Official|Eco|Balanced|Stable)\s*\(([a-z0-9-]+)\)\s*$/i;
const USABLE_GROUP_PLAIN_VIA_RE = /\bvia\s+([a-z0-9-]+)\s*$/i;
const OFFICIAL_PREFIX_RE = /^(?:official-([a-z0-9]+)|(o\d+))$/i;

const CLIENT_LABELS: Record<string, string> = {
  claude_code: "Claude Code",
  codex: "Codex",
  codex_cli: "Codex CLI",
  codex_ide: "Codex IDE",
  gemini_cli: "Gemini CLI",
};

function formatUnknownClientId(id: string): string {
  return id
    .split(/[_-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

/**
 * Formats preset client IDs into compact display names. When both `codex_cli`
 * and `codex_ide` (or the combined `codex` preset) are allowed, they merge into
 * a single `Codex` badge.
 */
export function formatClientRestrictionLabels(
  allowedClients: readonly string[] | undefined,
): string[] {
  if (!allowedClients?.length) return [];
  const normalized = [
    ...new Set(
      allowedClients
        .map((c) => (typeof c === "string" ? c.trim().toLowerCase() : ""))
        .filter(Boolean),
    ),
  ];
  if (normalized.length === 0) return [];
  const set = new Set(normalized);
  const mergeCodex =
    set.has("codex") || (set.has("codex_cli") && set.has("codex_ide"));
  const labels: string[] = [];
  const seen = new Set<string>();
  const push = (label: string) => {
    if (!seen.has(label)) {
      seen.add(label);
      labels.push(label);
    }
  };
  for (const id of normalized) {
    if (
      mergeCodex &&
      (id === "codex" || id === "codex_cli" || id === "codex_ide")
    ) {
      push("Codex");
      continue;
    }
    push(CLIENT_LABELS[id] ?? formatUnknownClientId(id));
  }
  return labels;
}

export function normalizeGroupClientRestrictions(
  raw: unknown,
): GroupClientRestrictions {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: GroupClientRestrictions = {};
  for (const [group, entry] of Object.entries(raw as Record<string, unknown>)) {
    if (!group || !entry || typeof entry !== "object" || Array.isArray(entry)) {
      continue;
    }
    const obj = entry as Record<string, unknown>;
    if (!Array.isArray(obj.allowed_clients)) continue;
    const allowed = [
      ...new Set(
        obj.allowed_clients
          .map((c) => (typeof c === "string" ? c.trim().toLowerCase() : ""))
          .filter(Boolean),
      ),
    ];
    if (allowed.length === 0) continue;
    const normalized: GroupClientRestriction = { allowed_clients: allowed };
    if (obj.require_stream === true) normalized.require_stream = true;
    out[group] = normalized;
  }
  return out;
}

export function parsePricingData(raw: unknown): PricingData {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const record = raw as Record<string, unknown>;
  const out: PricingData = {};

  const usableRaw = record.usable_group;
  if (usableRaw && typeof usableRaw === "object" && !Array.isArray(usableRaw)) {
    const usableGroup: Record<string, string> = {};
    for (const [key, val] of Object.entries(
      usableRaw as Record<string, unknown>,
    )) {
      if (typeof val === "string" && val.trim().length > 0) {
        usableGroup[key] = val.trim();
      }
    }
    if (Object.keys(usableGroup).length > 0) out.usableGroup = usableGroup;
  }

  const restrictions = normalizeGroupClientRestrictions(
    record.group_client_restrictions,
  );
  if (Object.keys(restrictions).length > 0) {
    out.groupClientRestrictions = restrictions;
  }

  if (Array.isArray(record.data)) {
    const tiered = record.data
      .filter((m) => m?.billing_mode === "tiered_expr")
      .map((m) => String(m.model_name));
    if (tiered.length > 0) out.tieredModels = tiered;
  }

  return out;
}

export function pickUsableGroup(
  all: Record<string, string> | undefined,
  groups: readonly string[],
): Record<string, string> {
  if (!all) return {};
  const out: Record<string, string> = {};
  for (const g of groups) {
    const desc = all[g];
    if (typeof desc === "string" && desc.length > 0) out[g] = desc;
  }
  return out;
}

export function pickGroupClientRestrictions(
  all: GroupClientRestrictions | undefined,
  groups: readonly string[],
): GroupClientRestrictions {
  if (!all) return {};
  const out: GroupClientRestrictions = {};
  for (const g of groups) {
    const entry = all[g];
    if (entry && entry.allowed_clients.length > 0) out[g] = entry;
  }
  return out;
}

function stripLaneModel(group: string, model: string | null): string {
  const lane = group.replace(IMS_LANE_PREFIX_RE, "") || group;
  if (!model) return lane;
  const dashSlug = model
    .replace(/[:./_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
  const lossySlug = model
    .replace(/[^a-z0-9-]+/gi, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
  const suffixes = [...new Set([model, dashSlug, lossySlug].filter(Boolean))];
  for (const suffix of suffixes) {
    const stripped = lane
      .replace(
        new RegExp(`-?${escapeRegex(suffix)}(?:-[0-9a-f]{8})?$`, "i"),
        "",
      )
      .replace(/-+$/, "");
    if (stripped !== lane) return stripped.length > 0 ? stripped : lane;
  }
  return lane;
}

function resolveLaneIdentity(
  group: string,
  model: string | null,
  usableGroup?: Record<string, string>,
): { tier: LaneTierLabel | null; code: string } {
  const desc = usableGroup?.[group]?.trim();
  if (desc) {
    const tierMatch = desc.match(USABLE_GROUP_VIA_RE);
    if (tierMatch) {
      const tier = TIER_CANONICAL[tierMatch[1].toLowerCase()] ?? null;
      return { tier, code: tierMatch[2] };
    }
  }
  const lane = group.replace(IMS_LANE_PREFIX_RE, "") || group;
  let prefix = stripLaneModel(group, model);
  if (prefix === lane && desc) {
    const plainVia = desc.match(USABLE_GROUP_PLAIN_VIA_RE);
    if (plainVia) prefix = plainVia[1];
  }
  const officialMatch = prefix.match(OFFICIAL_PREFIX_RE);
  if (officialMatch) {
    return {
      tier: "Official",
      code: officialMatch[1] ?? officialMatch[2] ?? prefix,
    };
  }
  return { tier: null, code: prefix };
}

export function groupDisplayLabel(
  group: string,
  model: string | null,
  options?: GroupDisplayLabelOptions,
): string {
  const usableGroup = options?.usableGroup;
  const identity = resolveLaneIdentity(group, model, usableGroup);
  if (identity.tier === "Official") {
    const siblings = options?.siblingGroups;
    if (siblings && siblings.length > 1) {
      const uniqueSiblings = new Set(siblings);
      uniqueSiblings.add(group);
      let officialCount = 0;
      for (const sibling of uniqueSiblings) {
        if (
          resolveLaneIdentity(sibling, model, usableGroup).tier === "Official"
        ) {
          officialCount += 1;
          if (officialCount > 1) break;
        }
      }
      if (officialCount > 1) return `Official · ${identity.code}`;
    }
    return "Official";
  }
  if (identity.tier) return `${identity.tier} · ${identity.code}`;
  return identity.code;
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
