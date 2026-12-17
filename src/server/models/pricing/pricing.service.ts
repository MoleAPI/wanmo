import {
  normalizeModelPublicPricing,
  parsePricingData,
  pickUsableGroup,
  type ModelWithPublicPricing,
} from "@/lib/api/pricing";
import { customFetch } from "@/lib/custom-fetch";
import { unwrap } from "@/lib/utils/base";
import {
  getPricingCatalog,
  getPricingCatalogModel,
  getSubscriptionPlans,
  type PricingCatalogData,
  type PricingCatalogModel,
} from "@/openapi";
import { cache } from "react";
import type { ModelDetailData } from "@/lib/validation/data-policy";

export type NormalizedPricingCatalogData = Omit<PricingCatalogData, "models"> & {
  models: ModelWithPublicPricing<PricingCatalogModel>[];
};

function normalizeCatalog(
  data: PricingCatalogData,
): NormalizedPricingCatalogData {
  return {
    ...data,
    models: (data.models ?? []).map((m) => normalizeModelPublicPricing(m)),
  };
}

// includeOffline keeps models whose every lane is down, flagged online=false.
// Only the sitemap wants them: their pages answer 200 the whole time, so leaving
// them out silently unpublishes thousands of live URLs whenever a provider flaps.
export const getCatalog = cache(async (full = false, includeOffline = false) =>
  normalizeCatalog(
    unwrap(
      await getPricingCatalog({
        full,
        include_offline: includeOffline,
      }),
    ),
  ),
);

export const getVendorCatalog = cache(async (vendor: string) => {
  const res = await getPricingCatalog({ vendor, include_offline: true });
  return unwrap(res).models.map((m) => normalizeModelPublicPricing(m));
});

export const getImageModels = cache(async () => {
  const res = await getPricingCatalog({ full: true, type: "image" });
  return unwrap(res).models.map((m) => normalizeModelPublicPricing(m));
});

// Submit-then-poll image lanes (AI Horde), which the image filter above leaves
// out because a generation form cannot submit to them.
export const getTaskImageModels = cache(async () => {
  const res = await getPricingCatalog({
    full: true,
    type: "image",
    endpoint: "aihorde",
  });
  return unwrap(res).models.map((m) => normalizeModelPublicPricing(m));
});

const USABLE_GROUPS_TTL_MS = 60_000;
let usableGroupsCache: { expiresAt: number; data: Record<string, string> } | null = null;
let usableGroupsInFlight: Promise<Record<string, string>> | null = null;

export async function getUsableGroups(): Promise<Record<string, string>> {
  const now = Date.now();
  if (usableGroupsCache && usableGroupsCache.expiresAt > now) {
    return usableGroupsCache.data;
  }
  if (!usableGroupsInFlight) {
    usableGroupsInFlight = customFetch<{ data: unknown }>("/api/pricing", {
      method: "GET",
    })
      .then((res) => {
        const parsed = parsePricingData(res.data).usableGroup ?? {};
        usableGroupsCache = {
          expiresAt: Date.now() + USABLE_GROUPS_TTL_MS,
          data: parsed,
        };
        return parsed;
      })
      .catch(() => usableGroupsCache?.data ?? {})
      .finally(() => {
        usableGroupsInFlight = null;
      });
  }
  return usableGroupsInFlight;
}

export const getModelByName = cache(
  async (
    model: string,
  ): Promise<ModelWithPublicPricing<ModelDetailData> | null> => {
    try {
      const [detailRes, allUsable] = await Promise.all([
        getPricingCatalogModel({ model }),
        getUsableGroups(),
      ]);
      const detail = normalizeModelPublicPricing(unwrap(detailRes));
      const keys = [
        ...new Set([
          ...(detail.enable_groups ?? []),
          ...Object.keys(detail.group_ratio ?? {}),
        ]),
      ];
      const usableGroup = pickUsableGroup(allUsable, keys);
      return Object.keys(usableGroup).length > 0
        ? { ...detail, usable_group: usableGroup }
        : detail;
    } catch {
      return null;
    }
  },
);

export async function getSubscriptionPlansSummary() {
  return unwrap(await getSubscriptionPlans()).data;
}
