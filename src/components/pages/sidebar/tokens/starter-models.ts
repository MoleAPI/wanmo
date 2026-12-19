import {
  buildTestRequest,
  parseTestResponse,
  DEFAULT_PROMPTS,
} from "@/components/pages/navbar/models/detail/tabs/inline-api-request";
import { modelCost } from "@/lib/api/pricing";
import { errorAction } from "@/lib/api/actionable-error";
import { extractErrorDetail } from "@/lib/utils/client";
import type { PricingCatalogModel } from "@/openapi";

// Estimate one short exchange so per-request and token rates are comparable.
function cost(model: PricingCatalogModel) {
  const price = modelCost(model, 16, 16);
  return Number.isFinite(price) ? price : Infinity;
}

export function starterModels(models: PricingCatalogModel[], working?: string) {
  const unique = new Map(models.map((m) => [m.model_name, m]));
  return [...unique.values()]
    .sort(
      (a, b) =>
        Number(b.model_name === working) - Number(a.model_name === working) ||
        cost(a) - cost(b),
    )
    .slice(0, 3);
}

export async function testStarterModels(
  models: PricingCatalogModel[],
  apiKey: string,
) {
  for (const model of models) {
    const req = buildTestRequest({
      apiKey,
      model,
      tab: "openai",
      prompt: DEFAULT_PROMPTS.chat,
    });
    const signal = AbortSignal.timeout(req.timeout);
    const response = await fetch(req.url, { ...req.init, signal });
    const parsed = await parseTestResponse(response, "chat", [apiKey], signal);
    if (response.ok && parsed.text) return { model: model.model_name };
    const error = extractErrorDetail({
      status: response.status,
      responseBody: parsed.raw,
    });
    if (
      model === models.at(-1) ||
      errorAction(error)?.message !== "STARTER.ROUTE"
    )
      return { error };
  }
  throw new Error("No starter model");
}
