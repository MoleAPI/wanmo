import { deriveOutputModality } from "@/lib/api/model-modality";
import {
  resolveModelPricing,
  type ModelWithPublicPricing,
} from "@/lib/api/pricing";
import type { PricingCatalogModel } from "@/openapi";

/** Prefer warning-free text, then the server default, then catalog order. */
export function pickDefaultChatModel(
  models: readonly ModelWithPublicPricing<PricingCatalogModel>[] = [],
  firstFreeModel?: string | null,
) {
  const onlineText = models.filter(
    (model) => model.online && deriveOutputModality(model) === "text",
  );
  return (
    onlineText.find(
      (model) =>
        !model.own_purpose?.trains_or_retains &&
        resolveModelPricing(model).trainingPolicy !== "may_train",
    ) ??
    onlineText.find((model) => model.model_name === firstFreeModel) ??
    onlineText[0] ??
    null
  );
}
