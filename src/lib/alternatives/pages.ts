import { env } from "@/lib/config/env";
import { falContent } from "./content-fal";
import { openrouterContent } from "./content-openrouter";
import { replicateContent } from "./content-replicate";
import {
  ALTERNATIVE_SLUGS,
  ALTERNATIVES_CHECKED_AT,
  type AlternativeContent,
  type AlternativeSlug,
  type AltLocale,
  type CompetitorPriceRecord,
  type MigrationTab,
  type ProviderId,
} from "./types";

/**
 * Registry of the alternative pages: which competitor, which price mode,
 * which content module, and the dated source every competitor line carries.
 */

export function altLocale(locale: string): AltLocale {
  return locale === "zh-CN" ? "zh-CN" : "en";
}

export type ProviderInfo = {
  name: string;
  /** Official page a reader can open to check the provider's own terms. */
  sourceUrl: string | null;
  /** Whether sourceUrl is the pricing page itself or only the official site. */
  sourceKind: "pricing" | "site" | "catalog";
};

export const PROVIDERS: Record<ProviderId, ProviderInfo> = {
  wanmo: { name: env.appName, sourceUrl: null, sourceKind: "catalog" },
  openrouter: {
    name: "OpenRouter",
    sourceUrl: "https://openrouter.ai/pricing",
    sourceKind: "pricing",
  },
  fal: {
    name: "fal.ai",
    sourceUrl: "https://fal.ai/pricing",
    sourceKind: "pricing",
  },
  replicate: {
    name: "Replicate",
    sourceUrl: "https://replicate.com/pricing",
    sourceKind: "pricing",
  },
  anthropic: {
    name: "Anthropic API",
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    sourceKind: "pricing",
  },
  // Pricing page not opened in this pass, so only the site is linked and every
  // cell about it stays "Not verified".
  apimart: {
    name: "APIMart",
    sourceUrl: "https://apimart.ai",
    sourceKind: "site",
  },
  "vendor-direct": { name: "", sourceUrl: null, sourceKind: "site" },
};

/**
 * The competitor line of each page. The pricing entry and its structure were
 * confirmed on the check date; no per-model price has been read line by line
 * yet, so every record is `competitorPrice: null` / `unavailable` and the UI
 * sends the reader to the official page instead of printing a number.
 */
export const COMPETITOR_RECORDS: Record<
  AlternativeSlug,
  CompetitorPriceRecord
> = {
  "openrouter-alternative": {
    provider: "openrouter",
    model_id: null,
    unit: null,
    currency: "USD",
    competitorPrice: null,
    source_url: "https://openrouter.ai/pricing",
    checked_at: ALTERNATIVES_CHECKED_AT,
    eligibility: {
      en: "Public list price, per model",
      "zh-CN": "公开标价，逐模型",
    },
    fees: {
      en: "Platform and credit fees are listed apart from token rates",
      "zh-CN": "平台与充值费用与 token 单价分列",
    },
    comparability: "unavailable",
    reason: {
      en: "Per-model rates not yet verified line by line",
      "zh-CN": "逐型号单价尚未逐行核实",
    },
  },
  "fal-ai-alternative": {
    provider: "fal",
    model_id: null,
    unit: null,
    currency: "USD",
    competitorPrice: null,
    source_url: "https://fal.ai/pricing",
    checked_at: ALTERNATIVES_CHECKED_AT,
    eligibility: {
      en: "Public list price, per model and setting",
      "zh-CN": "公开标价，按型号与设置",
    },
    fees: {
      en: "GPU compute is priced apart from model APIs",
      "zh-CN": "GPU 算力与模型 API 分开计价",
    },
    comparability: "unavailable",
    reason: {
      en: "Per-model rates not yet verified line by line",
      "zh-CN": "逐型号单价尚未逐行核实",
    },
  },
  "replicate-alternative": {
    provider: "replicate",
    model_id: null,
    unit: null,
    currency: "USD",
    competitorPrice: null,
    source_url: "https://replicate.com/pricing",
    checked_at: ALTERNATIVES_CHECKED_AT,
    eligibility: {
      en: "Public list price, per model page",
      "zh-CN": "公开标价，以各模型页为准",
    },
    fees: {
      en: "Billed by run time or by output, depending on the model",
      "zh-CN": "按运行时间或按产出计费，因模型而异",
    },
    comparability: "unavailable",
    reason: {
      en: "Per-model rates not yet verified line by line",
      "zh-CN": "逐型号单价尚未逐行核实",
    },
  },
};

export type AlternativePage = {
  slug: AlternativeSlug;
  competitor: ProviderId;
  /** Which workload the price section opens on. */
  priceMode: "llm" | "media";
  content: (locale: AltLocale) => AlternativeContent;
};

export const ALTERNATIVE_PAGES: Record<AlternativeSlug, AlternativePage> = {
  "openrouter-alternative": {
    slug: "openrouter-alternative",
    competitor: "openrouter",
    priceMode: "llm",
    content: openrouterContent,
  },
  "fal-ai-alternative": {
    slug: "fal-ai-alternative",
    competitor: "fal",
    priceMode: "media",
    content: falContent,
  },
  "replicate-alternative": {
    slug: "replicate-alternative",
    competitor: "replicate",
    priceMode: "media",
    content: replicateContent,
  },
};

export function isAlternativeSlug(slug: string): slug is AlternativeSlug {
  return ALTERNATIVE_SLUGS.some((known) => known === slug);
}

export function getAlternativePage(slug: string): AlternativePage | null {
  return isAlternativeSlug(slug) ? ALTERNATIVE_PAGES[slug] : null;
}

/** `<title>`: the H1 plus the brand, exactly, in both languages. */
export function alternativeTitle(content: AlternativeContent): string {
  return `${content.h1} | ${env.appName}`;
}

/**
 * OpenRouter page: the minimal configuration change, in three languages. The
 * "after" program is the request the product's own quickstart documents
 * (OpenAI SDK, Chat Completions). Model IDs stay in environment variables on
 * both sides: neither catalog's ID is guessed here.
 */
export function openrouterMigrationTabs(input: {
  /** OpenAI-style base URL, e.g. https://api.example.com/v1 */
  baseUrl: string;
  /** e.g. WANMO_API_KEY */
  keyVar: string;
}): MigrationTab[] {
  const key = input.keyVar;
  const model = key.replace(/_API_KEY$/, "_MODEL_ID");
  const base = input.baseUrl;
  return [
    {
      id: "node",
      label: "Node / TS",
      runtime: "openai (Node SDK) v4+",
      lines: [
        { kind: "same", text: "const client = new OpenAI({" },
        { kind: "del", text: '  baseURL: "https://openrouter.ai/api/v1",' },
        { kind: "del", text: "  apiKey: process.env.OPENROUTER_API_KEY," },
        { kind: "add", text: `  baseURL: "${base}",` },
        { kind: "add", text: `  apiKey: process.env.${key},` },
        { kind: "same", text: "});" },
        { kind: "del", text: "const model = process.env.OPENROUTER_MODEL_ID;" },
        { kind: "add", text: `const model = process.env.${model};` },
      ],
      after: `import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "${base}",
  apiKey: process.env.${key},
});
const model = process.env.${model};
if (!model) throw new Error("Set ${model}");

const res = await client.chat.completions.create({
  model,
  messages: [{ role: "user", content: "Hello!" }],
});
console.log(res.choices[0].message.content);`,
    },
    {
      id: "python",
      label: "Python",
      runtime: "openai (Python SDK) v1+",
      lines: [
        { kind: "same", text: "client = OpenAI(" },
        { kind: "del", text: '    base_url="https://openrouter.ai/api/v1",' },
        { kind: "del", text: '    api_key=os.environ["OPENROUTER_API_KEY"],' },
        { kind: "add", text: `    base_url="${base}",` },
        { kind: "add", text: `    api_key=os.environ["${key}"],` },
        { kind: "same", text: ")" },
        { kind: "del", text: 'model = os.environ["OPENROUTER_MODEL_ID"]' },
        { kind: "add", text: `model = os.environ["${model}"]` },
      ],
      after: `import os

from openai import OpenAI

client = OpenAI(
    base_url="${base}",
    api_key=os.environ["${key}"],
)
model = os.environ["${model}"]

res = client.chat.completions.create(
    model=model,
    messages=[{"role": "user", "content": "Hello!"}],
)
print(res.choices[0].message.content)`,
    },
    {
      id: "curl",
      label: "cURL",
      runtime: "curl",
      lines: [
        {
          kind: "del",
          text: "curl https://openrouter.ai/api/v1/chat/completions \\",
        },
        {
          kind: "del",
          text: '  -H "Authorization: Bearer $OPENROUTER_API_KEY" \\',
        },
        { kind: "add", text: `curl ${base}/chat/completions \\` },
        { kind: "add", text: `  -H "Authorization: Bearer $${key}" \\` },
        { kind: "same", text: '  -H "Content-Type: application/json" \\' },
        {
          kind: "del",
          text: `  -d '{"model": "'"$OPENROUTER_MODEL_ID"'", ...}'`,
        },
        { kind: "add", text: `  -d '{"model": "'"$${model}"'", ...}'` },
      ],
      after: `curl ${base}/chat/completions \\
  -H "Authorization: Bearer $${key}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "'"$${model}"'",
    "messages": [{ "role": "user", "content": "Hello!" }]
  }'`,
    },
  ];
}
