import { usesInputsForOwnPurposes } from "@/lib/api/own-purpose";
import { unwrap } from "@/lib/utils/base";
import {
  getPricingCounts,
  getPricingModelGroups,
  getPricingVendors,
} from "@/openapi";
import {
  parsePricingData,
  pickGroupClientRestrictions,
  pickUsableGroup,
} from "@/lib/api/pricing";
import {
  getCatalog,
  getImageModels,
  getTaskImageModels,
  getPricingMeta,
  getVendorCatalog,
  getModelByName,
  getSubscriptionPlansSummary,
} from "@/server/models/pricing/pricing.service";
import { Elysia, t } from "elysia";
import type { ModelGroupsData } from "@/lib/validation/data-policy";

export const pricingRoute = new Elysia({ prefix: "/pricing" })
  .get("/counts", async () => unwrap(await getPricingCounts()))

  .get("/vendors", async () => unwrap(await getPricingVendors()))

  .get("/browse", async () => getCatalog(true))

  .get("/catalog", async () => getCatalog())

  // Offline ones included: a consent can be given before the model is back.
  // A model that needs a consent always has providers using inputs for their
  // own purposes, so this covers both.
  .get("/consent-models", async () =>
    (await getCatalog(false, true)).models.filter(usesInputsForOwnPurposes),
  )

  .get("/image-models", async () => getImageModels())

  .get("/task-image-models", async () => getTaskImageModels())

  .get("/vendor", async (ctx) => getVendorCatalog(ctx.query.name), {
    query: t.Object({ name: t.String() }),
  })

  .get(
    "/detail",
    async (ctx) => {
      const model = await getModelByName(ctx.query.model);
      if (!model) ctx.set.status = 404;
      return model;
    },
    { query: t.Object({ model: t.String() }) },
  )

  .get(
    "/model-groups",
    async (ctx): Promise<ModelGroupsData> => {
      const [groupsRes, meta] = await Promise.all([
        getPricingModelGroups({ model: ctx.query.model }),
        getPricingMeta(),
      ]);
      const data = unwrap(groupsRes);
      const keys = [
        ...new Set([
          ...(data.enable_groups ?? []),
          ...Object.keys(data.group_ratio ?? {}),
        ]),
      ];
      const usableGroup = pickUsableGroup(meta.usableGroup, keys);
      const dataRestrictions = parsePricingData(data).groupClientRestrictions;
      const clientRestrictions = {
        ...pickGroupClientRestrictions(meta.groupClientRestrictions, keys),
        ...(dataRestrictions
          ? pickGroupClientRestrictions(dataRestrictions, keys)
          : {}),
      };
      return {
        ...data,
        ...(Object.keys(usableGroup).length > 0
          ? { usable_group: usableGroup }
          : {}),
        ...(Object.keys(clientRestrictions).length > 0
          ? { group_client_restrictions: clientRestrictions }
          : {}),
      };
    },
    { query: t.Object({ model: t.String() }) },
  )

  .get("/subscriptions", async () => getSubscriptionPlansSummary());
