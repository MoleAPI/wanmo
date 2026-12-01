import { deriveOutputModality } from "@/lib/api/model-modality";
import {
  resolveModelPricing,
  type ModelWithPublicPricing,
} from "@/lib/api/pricing";
import type { PricingCatalogModel } from "@/openapi";

/** First callable text model without a catalog training warning. */
export function pickDefaultChatModel(
  models: readonly ModelWithPublicPricing<PricingCatalogModel>[] = [],
) {
  return (
    models.find(
      (model) =>
        model.online &&
        model.chat &&
        deriveOutputModality(model) === "text" &&
        !model.own_purpose?.trains_or_retains &&
        resolveModelPricing(model).trainingPolicy !== "may_train",
    ) ?? null
  );
}
