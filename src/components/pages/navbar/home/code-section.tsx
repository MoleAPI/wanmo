import { highlightCode } from "@/components/elements/code/code-block";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { getDocsApiKey } from "@/lib/api/page-data";
import { APP_VALUES } from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import { getTranslations } from "next-intl/server";
import { CodeTabsClient, type CodeTabItem } from "./code-tabs-client";

export async function CodeSection() {
  const t = await getTranslations();
  const docs = await getDocsApiKey().catch(() => ({
    apiUrl: env.apiUrl,
    placeholder: "YOUR_API_KEY",
    anthropicModel: "claude-sonnet-4-5",
    topTextModel: "gpt-5.2",
  }));

  const apiUrl = env.apiUrl;
  const siteOrigin = env.siteOrigin;

  const rawTabs: Array<{
    id: string;
    label: string;
    filename: string;
    lang: string;
    code: string;
  }> = [
    {
      id: "claude-code",
      label: "Claude Code",
      filename: "bash · ~/.claude/settings.json (Anthropic root host)",
      lang: "bash",
      code: `# Note: ANTHROPIC_BASE_URL uses root host (no /v1 suffix)
export ANTHROPIC_BASE_URL="${apiUrl}"
export ANTHROPIC_AUTH_TOKEN="sk-wanmo-your-api-key"

claude`,
    },
    {
      id: "codex",
      label: "Codex",
      filename: "bash · Codex CLI (OpenAI /v1/responses)",
      lang: "bash",
      code: `export OPENAI_BASE_URL="${apiUrl}/v1"
export OPENAI_API_KEY="sk-wanmo-your-api-key"

codex`,
    },
    {
      id: "cursor",
      label: "Cursor",
      filename: "Cursor Settings → Models → OpenAI API Key",
      lang: "text",
      code: `1. Enable "Override OpenAI Base URL"
   Base URL: ${apiUrl}/v1

2. Paste your Wanmo API key in "OpenAI API Key"

3. Add any catalog model ID (e.g. ${docs.anthropicModel} or :free)`,
    },
    {
      id: "openai-sdk",
      label: "OpenAI SDK",
      filename: "typescript · openai-sdk.ts",
      lang: "typescript",
      code: `import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "${apiUrl}/v1",
  apiKey: process.env.WANMO_API_KEY,
  defaultHeaders: { "X-Group": "auto" }, // default | discount | relay | temp
});

const res = await client.chat.completions.create({
  model: "${docs.topTextModel}",
  messages: [{ role: "user", content: "Summarize this diff." }],
  stream: true,
});`,
    },
    {
      id: "anthropic-sdk",
      label: "Anthropic SDK",
      filename: "typescript · anthropic-sdk.ts",
      lang: "typescript",
      code: `import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic({
  baseURL: "${apiUrl}", // root host without /v1
  apiKey: process.env.WANMO_API_KEY,
});

const msg = await client.messages.create({
  model: "${docs.anthropicModel}",
  max_tokens: 1024,
  messages: [{ role: "user", content: "Review this module." }],
});`,
    },
    {
      id: "gemini-sdk",
      label: "Gemini SDK",
      filename: "bash · native /v1beta passthrough",
      lang: "bash",
      code: `curl -sS "${apiUrl}/v1beta/models/gemini-2.5-pro:generateContent" \\
  -H "Content-Type: application/json" \\
  -H "x-goog-api-key: $WANMO_API_KEY" \\
  -d '{
    "contents": [{ "parts": [{ "text": "Explain circuit breaking." }] }]
  }'`,
    },
  ];

  const tabs: CodeTabItem[] = await Promise.all(
    rawTabs.map(async (tab) => ({
      id: tab.id,
      label: tab.label,
      filename: tab.filename,
      code: tab.code,
      html: await highlightCode(tab.code, tab.lang),
    })),
  );

  const agentPrompt = t("HOME.AGENT_PROMPT.SNIPPET", {
    ...APP_VALUES,
    siteOrigin,
  });

  const features = [
    t("HOME.CODE.FEATURE_1"),
    t("HOME.CODE.FEATURE_2"),
    t("HOME.CODE.FEATURE_3"),
    t("HOME.CODE.FEATURE_4"),
  ];

  return (
    <section className="matrix-rule relative z-10 py-16 lg:py-24">
      <div className="mx-auto grid max-w-[1280px] gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
        <div className="space-y-6 lg:col-span-5">
          <span className="matrix-kicker font-mono text-[11px] font-medium tracking-[0.18em] uppercase">
            {t("HOME.PROTOCOLS.KICKER")}
          </span>
          <h2 className="font-display text-2xl leading-[1.15] font-bold tracking-tight text-foreground sm:text-3xl lg:text-4xl">
            {t("HOME.PROTOCOLS.TITLE")}
          </h2>
          <p className="font-sans text-sm leading-relaxed text-(--wm-text-secondary) sm:text-base">
            {t("HOME.PROTOCOLS.SUBTITLE")}
          </p>

          <ul className="space-y-3 pt-2">
            {features.map((feat) => (
              <li key={feat} className="flex items-start gap-3">
                <span className="border-primary/40 bg-primary/10 mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[2px] border">
                  <Icon name="check" className="matrix-ink h-3 w-3" />
                </span>
                <span className="font-sans text-sm leading-snug text-foreground">
                  {feat}
                </span>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center gap-5 pt-2 font-mono text-xs">
            <Link
              href="/docs/integrations"
              className="matrix-link inline-flex items-center gap-1.5 font-bold tracking-wider uppercase"
            >
              <span>{t("HOME.CODE.READ_DOCS")}</span>
              <Icon name="arrow-right" className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/docs/platform"
              className="matrix-link inline-flex items-center gap-1.5 font-bold tracking-wider uppercase"
            >
              <span>{t("FOOTER.DOCUMENTATION")}</span>
              <Icon name="arrow-right" className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <div className="min-w-0 lg:col-span-7">
          <CodeTabsClient tabs={tabs} agentPrompt={agentPrompt} />
        </div>
      </div>
    </section>
  );
}
