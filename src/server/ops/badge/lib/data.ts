import { FAR_FUTURE } from "@/lib/config/constants";
import { errMessage, unwrap } from "@/lib/utils/base";
import { logger } from "@/lib/utils/logger";
import { getQuotaDataSummary } from "@/openapi";
import {
  getCatalog,
  getModelByName,
} from "@/server/models/pricing/pricing.service";
import type { PricingCatalogDetail, PricingCatalogModel } from "@/openapi";
import {
  isVerifiedOfficialComparison,
  resolveModelPricing,
  type ModelWithPublicPricing,
} from "@/lib/api/pricing";
import type { BadgePricing, BadgeStats } from "./types";

export function getStats(): Promise<BadgeStats> {
  return getQuotaDataSummary({ start_timestamp: 0, end_timestamp: FAR_FUTURE })
    .then((res) => unwrap(res).data)
    .catch((err) => {
      logger.warn("badge getStats: upstream failed, falling back to zero", {
        context: "badge",
        message: errMessage(err),
      });
      return {
        token_used: 0,
        count: 0,
        avg_tpm: 0,
        quota: 0,
        earliest_created_at: 0,
      };
    });
}

// modelSlug only percent-encodes []/ and no live model name contains them, so a
// badge's slug decodes straight back to the name the by-name route takes.
export async function findBadgeModel(
  nameOrSlug: string,
): Promise<PricingCatalogDetail | null> {
  let name = nameOrSlug;
  try {
    name = decodeURIComponent(nameOrSlug);
  } catch {}
  return getModelByName(name);
}

// One headline model per vendor, deepest verified discount first. The struck
// price is the provider's official list price only (provider_official with an
// https source); the gateway's own original_* 1.0x baseline is never shown as
// a saving.
function topDiscounted(models: PricingCatalogModel[]) {
  const byVendor = new Map<string, PricingCatalogModel>();
  for (const m of models) {
    if (m.type !== "text" || m.is_fixed_price || m.input_price <= 0) continue;
    const seen = byVendor.get(m.vendor);
    if (!seen || m.input_price > seen.input_price) byVendor.set(m.vendor, m);
  }
  return [...byVendor.values()]
    .map((m) => {
      const p = resolveModelPricing(m as ModelWithPublicPricing);
      const verified = isVerifiedOfficialComparison(
        p.comparisonKind,
        p.comparisonSourceUrl,
      );
      return {
        model: m.model_name,
        vendor: m.vendor,
        inputPrice: m.input_price,
        outputPrice: m.output_price,
        originalInputPrice: verified ? p.comparisonInput : null,
        originalOutputPrice: verified ? p.comparisonOutput : null,
        discount: verified ? p.discountPct : 0,
      };
    })
    .sort((a, b) => b.discount - a.discount)
    .slice(0, 5)
    .map(({ discount: _discount, ...row }) => row);
}

export async function getPricingData(): Promise<BadgePricing> {
  const catalog = await getCatalog(true);
  const vendorModelCounts: Record<string, number> = {};
  for (const m of catalog.models) {
    vendorModelCounts[m.vendor] = (vendorModelCounts[m.vendor] ?? 0) + 1;
  }
  return {
    modelCount: catalog.counts.models,
    freeCount: catalog.counts.free,
    paidCount: catalog.counts.paid,
    vendorCount: catalog.counts.vendors,
    vendorNames: [...new Set(catalog.models.map((m) => m.vendor))].sort(
      (a, b) => a.localeCompare(b),
    ),
    vendorModelCounts,
    rows: topDiscounted(catalog.models),
  };
}
