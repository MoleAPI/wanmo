import {
  resolveModelPricing,
  type ModelWithPublicPricing,
} from "@/lib/api/pricing";
import type { PricingCatalogModel } from "@/openapi";

export const showLiveThroughput = (tokens: number, requests: number) =>
  tokens >= 100_000 && requests >= 1_000;

export function platformStats(
  models: readonly ModelWithPublicPricing<PricingCatalogModel>[],
) {
  const online = models.filter((model) => model.online);
  const savings = online
    .map((model) => resolveModelPricing(model))
    .filter((price) => price.comparisonKind === "provider_official");
  return {
    models: online.length,
    vendors: new Set(online.map((model) => model.vendor).filter(Boolean)).size,
    protocols: new Set(
      online
        .flatMap((model) => model.supported_endpoint_types)
        .filter((protocol) =>
          ["openai", "openai-response", "anthropic", "gemini"].includes(
            protocol,
          ),
        )
        .map((protocol) =>
          protocol === "openai-response" ? "openai" : protocol,
        ),
    ).size,
    saving: Math.max(0, ...savings.map((price) => price.discountPct)),
  };
}
