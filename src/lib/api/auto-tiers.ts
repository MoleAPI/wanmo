import { parsePublicPriceOffer, type ModelWithPublicPricing } from "./pricing";

export const tierPrices = {
  "auto-free": ["free", 0],
  "auto-economy": ["relay", 0.2],
  "auto-standard": ["discount", 0.8],
  "auto-official": ["default", 1],
} as const;
export type AutoTier = keyof typeof tierPrices;
export const autoTiers = Object.keys(tierPrices) as AutoTier[];
export function isAutoTier(name: string): name is AutoTier {
  return Object.hasOwn(tierPrices, name);
}

export function tierOffer(model: unknown, tier: AutoTier) {
  if (!model || typeof model !== "object" || !("auto_prices" in model))
    return null;
  const prices = model.auto_prices;
  if (!prices || typeof prices !== "object" || !Object.hasOwn(prices, tier))
    return null;
  const raw = (prices as Record<string, unknown>)[tier];
  const [badge, ratio] = tierPrices[tier];
  if (tier === "auto-free")
    return raw &&
      typeof raw === "object" &&
      "tier" in raw &&
      raw.tier === "free" &&
      "ratio" in raw &&
      raw.ratio === 0 &&
      "model_name" in model &&
      typeof model.model_name === "string" &&
      model.model_name.endsWith(":free")
      ? "free"
      : null;
  const offer = parsePublicPriceOffer(raw);
  return offer?.ratio === ratio && offer.tier === badge ? offer : null;
}

export function tierModel<T extends ModelWithPublicPricing>(
  model: T,
  tier: string,
): T[] {
  if (!isAutoTier(tier)) return [model];
  const offer = tierOffer(model, tier);
  if (!offer) return [];
  if (offer === "free")
    return [
      {
        ...model,
        is_free: true,
        public_price: undefined,
        public_offers: [],
        input_price: 0,
        output_price: 0,
        fixed_price: 0,
      },
    ];
  return [
    {
      ...model,
      is_free: false,
      public_price: offer,
      public_offers: [offer],
      input_price: offer.rates.input ?? 0,
      output_price: offer.rates.output ?? 0,
      fixed_price: offer.rates.fixed ?? 0,
    },
  ];
}
