import { speaksChat } from "@/components/pages/navbar/models/detail/seo/model-seo";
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
  return price !== null && Number.isFinite(price) ? price : Infinity;
}

export function starterModels(
  models: PricingCatalogModel[],
  {
    allowedModels,
    family,
    working,
    now = Date.now(),
  }: {
    allowedModels?: string[];
    family?: string;
    working?: string;
    now?: number;
  } = {},
) {
  const allowed = allowedModels && new Set(allowedModels);
  const unique = new Map<string, PricingCatalogModel>();
  for (const model of models) {
    const name = model.model_name;
    const endpoints = model.supported_endpoint_types ?? [];
    // Missing output metadata can set chat=false even for chat completions.
    if (
      (allowed && !allowed.has(name)) ||
      model.online === false ||
      (model.release_ts ?? 0) > now ||
      !/^[a-zA-Z0-9._:/+-]+$/.test(name) ||
      model.type !== "text" ||
      !speaksChat(model) ||
      (!model.chat && !endpoints.includes("openai")) ||
      endpoints.some((ep) =>
        ["embedding", "embeddings", "jina-rerank", "moderations"].includes(ep),
      )
    )
      continue;
    unique.set(name, model);
  }
  const rank = (m: PricingCatalogModel) =>
    m.model_name === working
      ? 0
      : family && m.model_name.startsWith(family)
        ? 1
        : 2;
  return [...unique.values()]
    .sort((a, b) => rank(a) - rank(b) || cost(a) - cost(b))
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
    if (response.ok && parsed.text)
      return {
        model: model.model_name,
        text: parsed.text,
        requestId: response.headers.get("x-oneapi-request-id"),
      };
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
