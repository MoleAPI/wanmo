import type { PricingCatalogModel } from "@/openapi";
import type { SetupGuide } from "./setup-guides";

type GuideModel = Pick<
  PricingCatalogModel,
  | "model_name"
  | "type"
  | "is_free"
  | "online"
  | "release_ts"
  | "supported_endpoint_types"
>;

export function isAvailableTextModel(m: GuideModel, now: number) {
  return (
    m.type === "text" &&
    m.online !== false &&
    (m.release_ts ?? 0) <= now &&
    /^[a-zA-Z0-9._:/+-]+$/.test(m.model_name)
  );
}

export function guideModels<T extends GuideModel>(
  models: T[],
  guide: SetupGuide,
  exampleModel?: string,
) {
  // A model can be available over the API without being enabled in web chat.
  const { compatibility: c } = guide;
  const now = Date.now();
  return models
    .filter((m) => {
      if (!isAvailableTextModel(m, now)) return false;
      if (guide.slug === "cursor" && m.model_name.startsWith("claude-"))
        return false;
      const endpoints = m.supported_endpoint_types ?? [];
      return (
        (c.chatCompletions && endpoints.includes("openai")) ||
        (c.responses && endpoints.includes("openai-response")) ||
        (c.messages && endpoints.includes("anthropic")) ||
        (c.gemini && endpoints.includes("gemini"))
      );
    })
    .sort(
      (a, b) =>
        Number(b.is_free) - Number(a.is_free) ||
        Number(b.model_name === exampleModel) -
          Number(a.model_name === exampleModel) ||
        b.release_ts - a.release_ts ||
        a.model_name.localeCompare(b.model_name),
    )
    .slice(0, 5);
}
