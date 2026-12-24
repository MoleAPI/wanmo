import type { PricingCatalogModel, RankedModel } from "@/openapi";
import type { SortOrder } from "@/store/models-store";
import { resolveModelPricing, type ModelWithPublicPricing } from "./pricing";

export function effectivePrice(model: PricingCatalogModel): number {
  return model.is_fixed_price ? model.fixed_price : model.input_price;
}

// null sorts LAST, not as 0: unmeasured is not the same as measured at 0%.
function byReliability(
  a: number | null | undefined,
  b: number | null | undefined,
): number {
  if (a == null || b == null) {
    if (a == null && b == null) return 0;
    return a == null ? 1 : -1;
  }
  return b - a;
}

// Every key MUST return 0 on a tie, or every later key is dead code.
function compareBy(
  key: SortOrder,
  a: PricingCatalogModel,
  b: PricingCatalogModel,
  rankMap: Map<string, RankedModel>,
  prices: Map<PricingCatalogModel, { price: number; discount: number }>,
): number {
  if (key === "newest") return b.release_ts - a.release_ts;
  if (key === "popular") {
    const ra = rankMap.get(a.model_name)?.rank ?? Number.POSITIVE_INFINITY;
    const rb = rankMap.get(b.model_name)?.rank ?? Number.POSITIVE_INFINITY;
    return ra - rb;
  }
  if (key === "topWeekly") {
    return (
      (rankMap.get(b.model_name)?.total_tokens ?? 0) -
      (rankMap.get(a.model_name)?.total_tokens ?? 0)
    );
  }
  if (key === "contextDesc") {
    const ca = a.metadata?.contextWindow ?? a.metadata?.maxInputTokens ?? 0;
    const cb = b.metadata?.contextWindow ?? b.metadata?.maxInputTokens ?? 0;
    return cb - ca;
  }
  if (key === "priceAsc" || key === "priceDesc") {
    const pa = prices.get(a)?.price ?? effectivePrice(a);
    const pb = prices.get(b)?.price ?? effectivePrice(b);
    // Infinity is "no single price": last in both directions.
    if (pa === Infinity || pb === Infinity)
      return Number(pa === Infinity) - Number(pb === Infinity);
    const diff = pa - pb;
    return key === "priceAsc" ? diff : -diff;
  }
  // Verified provider_official discounts only; everything else is 0.
  if (key === "discountDesc")
    return (prices.get(b)?.discount ?? 0) - (prices.get(a)?.discount ?? 0);
  if (key === "uptimeDesc") return byReliability(a.uptime_24h, b.uptime_24h);
  if (key === "successDesc")
    return byReliability(a.success_rate, b.success_rate);
  return a.model_name.localeCompare(b.model_name);
}

// Index 0 is primary, later keys break its ties, `last` makes the order total.
export function sortByKeys<T, K>(
  items: T[],
  keys: readonly K[],
  compare: (key: K, a: T, b: T) => number,
  last: (a: T, b: T) => number,
): T[] {
  return [...items].sort((a, b) => {
    for (const key of keys) {
      const diff = compare(key, a, b);
      if (diff !== 0) return diff;
    }
    return last(a, b);
  });
}

export function sortModels<T>(
  items: T[],
  model: (item: T) => ModelWithPublicPricing,
  keys: readonly SortOrder[],
  rankMap: Map<string, RankedModel>,
): T[] {
  const prices = new Map<
    PricingCatalogModel,
    { price: number; discount: number }
  >();
  if (
    keys.some(
      (key) =>
        key === "priceAsc" || key === "priceDesc" || key === "discountDesc",
    )
  ) {
    for (const item of items) {
      const entry = model(item);
      const { fixed, input, discountPct, usageTiered } =
        resolveModelPricing(entry);
      prices.set(entry, {
        price: usageTiered ? Infinity : fixed > 0 ? fixed : input,
        discount: discountPct,
      });
    }
  }
  return sortByKeys(
    items,
    keys,
    (key, x, y) => compareBy(key, model(x), model(y), rankMap, prices),
    // Name last so the order is total; input order shifts between renders.
    (x, y) => model(x).model_name.localeCompare(model(y).model_name),
  );
}
