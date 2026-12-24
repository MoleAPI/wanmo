import {
  normalizeModelPublicPricing,
  parsePricingData,
  pickGroupClientRestrictions,
  pickUsableGroup,
  type ModelWithPublicPricing,
  type PricingData,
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
import type {
  GroupClientRestrictions,
  ModelDetailData,
} from "@/lib/validation/data-policy";

export type NormalizedPricingCatalogData = Omit<
  PricingCatalogData,
  "models"
> & {
  models: ModelWithPublicPricing<PricingCatalogModel>[];
  group_client_restrictions?: GroupClientRestrictions;
};

// List rows from an older gateway carry no tier flag. Without a public price
// they could be tiered, so only then ask /api/pricing for the billing mode.
async function normalizeModels(models: PricingCatalogModel[]) {
  const unsure = models.some(
    (m) =>
      !m.is_free &&
      !("public_price" in m) &&
      !("is_tiered" in m) &&
      !("public_tiers" in m),
  );
  const tiered = unsure ? (await getPricingMeta()).tieredModels : undefined;
  return models.map((m) => normalizeModelPublicPricing(m, tiered));
}

async function normalizeCatalog(
  data: PricingCatalogData,
): Promise<NormalizedPricingCatalogData> {
  const models = await normalizeModels(data.models ?? []);
  const cachedRestrictions =
    pricingMetaCache && pricingMetaCache.expiresAt > Date.now()
      ? pricingMetaCache.data.groupClientRestrictions
      : undefined;
  const restrictions =
    parsePricingData(data).groupClientRestrictions ?? cachedRestrictions;
  return {
    ...data,
    models,
    ...(restrictions ? { group_client_restrictions: restrictions } : {}),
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
  return normalizeModels(unwrap(res).models);
});

export const getImageModels = cache(async () => {
  const res = await getPricingCatalog({ full: true, type: "image" });
  return normalizeModels(unwrap(res).models);
});

// Submit-then-poll image lanes (AI Horde), which the image filter above leaves
// out because a generation form cannot submit to them.
export const getTaskImageModels = cache(async () => {
  const res = await getPricingCatalog({
    full: true,
    type: "image",
    endpoint: "aihorde",
  });
  return normalizeModels(unwrap(res).models);
});

const PRICING_META_TTL_MS = 60_000;
let pricingMetaCache: { expiresAt: number; data: PricingData } | null = null;
let pricingMetaInFlight: Promise<PricingData> | null = null;

export async function getPricingMeta(): Promise<PricingData> {
  const now = Date.now();
  if (pricingMetaCache && pricingMetaCache.expiresAt > now) {
    return pricingMetaCache.data;
  }
  if (!pricingMetaInFlight) {
    pricingMetaInFlight = customFetch<{ data: unknown }>("/api/pricing", {
      method: "GET",
    })
      .then((res) => {
        const parsed = parsePricingData(res.data);
        pricingMetaCache = {
          expiresAt: Date.now() + PRICING_META_TTL_MS,
          data: parsed,
        };
        return parsed;
      })
      .catch(() => pricingMetaCache?.data ?? {})
      .finally(() => {
        pricingMetaInFlight = null;
      });
  }
  return pricingMetaInFlight;
}

export async function getUsableGroups(): Promise<Record<string, string>> {
  return (await getPricingMeta()).usableGroup ?? {};
}

export const getModelByName = cache(
  async (
    model: string,
  ): Promise<ModelWithPublicPricing<ModelDetailData> | null> => {
    try {
      const [detailRes, meta] = await Promise.all([
        getPricingCatalogModel({ model }),
        getPricingMeta(),
      ]);
      const rawDetail = unwrap(detailRes);
      const detail = normalizeModelPublicPricing(rawDetail);
      const keys = [
        ...new Set([
          ...(detail.enable_groups ?? []),
          ...Object.keys(detail.group_ratio ?? {}),
        ]),
      ];
      const usableGroup = pickUsableGroup(meta.usableGroup, keys);
      const detailRestrictions =
        parsePricingData(rawDetail).groupClientRestrictions;
      const clientRestrictions = {
        ...pickGroupClientRestrictions(meta.groupClientRestrictions, keys),
        ...(detailRestrictions
          ? pickGroupClientRestrictions(detailRestrictions, keys)
          : {}),
      };
      return {
        ...detail,
        ...(Object.keys(usableGroup).length > 0
          ? { usable_group: usableGroup }
          : {}),
        ...(Object.keys(clientRestrictions).length > 0
          ? { group_client_restrictions: clientRestrictions }
          : {}),
      };
    } catch {
      return null;
    }
  },
);

export async function getSubscriptionPlansSummary() {
  return unwrap(await getSubscriptionPlans()).data;
}
