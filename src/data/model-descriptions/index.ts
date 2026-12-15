import "server-only";

import { LOCALES } from "@/lib/config/constants";
import { cache } from "react";

type DescribedModel = {
  model_name: string;
  description?: string | null;
  description_i18n?: unknown;
};

export type ResolvedDescription = { text: string; lang?: "en" };

export const loadModelDescriptions = cache(
  async (locale: string): Promise<Record<string, string>> => {
    const requested = LOCALES.find((value) => value === locale) ?? "en";
    return (await import(`./${requested}.json`)).default;
  },
);

export function resolveModelDescription(
  model: DescribedModel,
  locale: string,
  descriptions: Record<string, string>,
): ResolvedDescription {
  // A blank gateway description is an editorial hold, even when a translation exists.
  if (!model.description?.trim()) return { text: "" };
  const i18n = model.description_i18n;
  const gateway =
    i18n && typeof i18n === "object" && !Array.isArray(i18n)
      ? (i18n as Record<string, unknown>)[locale]
      : undefined;
  if (typeof gateway === "string" && gateway.trim()) return { text: gateway };
  const local = Object.hasOwn(descriptions, model.model_name)
    ? descriptions[model.model_name]
    : undefined;
  if (local?.trim()) return { text: local };
  return {
    text: model.description,
    ...(locale !== "en" ? { lang: "en" } : {}),
  };
}

export async function getModelDescription(
  model: DescribedModel,
  locale: string,
) {
  return resolveModelDescription(
    model,
    locale,
    await loadModelDescriptions(locale),
  );
}
