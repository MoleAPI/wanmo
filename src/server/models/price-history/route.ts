import { priceHistoryQuery } from "@/lib/api/typebox/price-history";
import { unwrap } from "@/lib/utils/base";
import { getModelPriceHistory, getPriceDrops } from "@/openapi";
import { getPricingMeta } from "@/server/models/pricing/pricing.service";
import { Elysia } from "elysia";

// History is kept in ratios, which are not what a tiered model bills by.
const isTiered = async (name: string) =>
  !!(await getPricingMeta()).tieredModels?.includes(name);

export const priceHistoryRoute = new Elysia({ prefix: "/price-history" })
  .get(
    "/",
    async ({ query }) => {
      const { data } = unwrap(await getModelPriceHistory(query));
      return (await isTiered(data.model_name))
        ? { model_name: data.model_name, days: [] }
        : data;
    },
    { query: priceHistoryQuery },
  )
  .get("/drops", async () => {
    const { data } = unwrap(await getPriceDrops());
    const tiered = (await getPricingMeta()).tieredModels ?? [];
    return {
      ...data,
      drops: data.drops.filter((d) => !tiered.includes(d.model_name)),
    };
  });
