import { deriveOutputModality } from "@/lib/api/model-modality";
import { withResolvedVendor } from "@/lib/api/model-vendor";
import { vendorSlug } from "@/lib/utils/base";
import type { ModelMetadata } from "@/openapi";

type DirectoryModel = {
  model_name: string;
  vendor: string;
  type: string;
  online?: boolean;
  is_free: boolean;
  is_fixed_price: boolean;
  input_price: number;
  output_price: number;
  fixed_price: number;
  metadata?: ModelMetadata;
};

/** Families people search for ("claude api", "qwen api"), keyed by vendor
 *  slug, in the order the directory lists them. */
export const LLM_FAMILY_ORDER: readonly { slug: string; family: string }[] = [
  { slug: "openai", family: "GPT" },
  { slug: "anthropic", family: "Claude" },
  { slug: "google", family: "Gemini" },
  { slug: "deepseek", family: "DeepSeek" },
  { slug: "alibaba", family: "Qwen" },
  { slug: "qwen", family: "Qwen" },
  { slug: "xai", family: "Grok" },
  { slug: "zhipu", family: "GLM" },
  { slug: "z-ai", family: "GLM" },
  { slug: "moonshot", family: "Kimi" },
  { slug: "moonshotai", family: "Kimi" },
  { slug: "minimax", family: "MiniMax" },
  { slug: "mistral", family: "Mistral" },
  { slug: "meta", family: "Llama" },
  { slug: "xiaomi", family: "MiMo" },
  { slug: "bytedance", family: "Doubao" },
];

export type DirectoryFamily = {
  vendor: string;
  family: string;
  count: number;
};

export const DIRECTORY_MODALITIES = [
  "text",
  "image",
  "video",
  "audio",
] as const;
export type DirectoryModality = (typeof DIRECTORY_MODALITIES)[number];

export type ModelDirectory<T> = {
  families: DirectoryFamily[];
  popular: { modality: DirectoryModality; models: T[] }[];
};

const POPULAR_LIMIT: Record<DirectoryModality, number> = {
  text: 12,
  image: 8,
  video: 8,
  audio: 8,
};

/**
 * The crawlable index under the /models table. Only vendors and modalities
 * that exist in the live catalog appear; the catalog order (most used first)
 * is the popularity order. :free and :flat twins are folded into their base
 * model so a family is not listed twice.
 */
export function buildModelDirectory<T extends DirectoryModel>(
  models: readonly T[],
): ModelDirectory<T> {
  const live = models
    .filter(
      (m) =>
        m.online !== false &&
        !m.model_name.endsWith(":free") &&
        !m.model_name.endsWith(":flat"),
    )
    .map(withResolvedVendor);

  const textByVendor = new Map<string, { vendor: string; count: number }>();
  for (const m of live) {
    if (deriveOutputModality(m) !== "text") continue;
    const slug = vendorSlug(m.vendor);
    if (!slug) continue;
    const hit = textByVendor.get(slug);
    if (hit) hit.count++;
    else textByVendor.set(slug, { vendor: m.vendor, count: 1 });
  }
  const seenFamilies = new Set<string>();
  const families: DirectoryFamily[] = [];
  for (const entry of LLM_FAMILY_ORDER) {
    const hit = textByVendor.get(entry.slug);
    if (!hit || seenFamilies.has(entry.family)) continue;
    seenFamilies.add(entry.family);
    families.push({
      vendor: hit.vendor,
      family: entry.family,
      count: hit.count,
    });
  }

  const popular = DIRECTORY_MODALITIES.map((modality) => ({
    modality,
    models: live
      .filter((m) => deriveOutputModality(m) === modality)
      .slice(0, POPULAR_LIMIT[modality]),
  })).filter((group) => group.models.length > 0);

  return { families, popular };
}

/** "{count}+" in the H1: whole tens from 20 up, so it stays true as the
 *  catalog shifts by a model or two. */
export function marketplaceCount(total: number): number {
  if (total < 20) return total;
  return Math.floor(total / 10) * 10;
}
