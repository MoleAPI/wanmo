import { getPathname } from "@/i18n/navigation";
import { routing, type Pathname } from "@/i18n/routing";
import { getTrendingModels } from "@/lib/api/page-data";
import { env } from "@/lib/config/env";
import { formatPublicModelPricing } from "@/lib/seo/structured-data";
import { hasRealVendor, modelHref } from "@/lib/utils/base";
import { resolveModelVendor } from "@/lib/api/model-vendor";
import { getCatalog } from "@/server/models/pricing/pricing.service";

export const dynamic = "force-dynamic";

const { apiUrl, siteOrigin } = env;
const page = (href: Pathname) =>
  siteOrigin + getPathname({ locale: routing.defaultLocale, href });

const quickstart = page({
  pathname: "/docs/platform/[slug]",
  params: { slug: "quickstart" },
});
const modelPricing = page({
  pathname: "/docs/platform/[slug]",
  params: { slug: "models-and-pricing" },
});
const groupPinning = page({
  pathname: "/docs/platform/[slug]",
  params: { slug: "group-pinning" },
});
const limits = page({
  pathname: "/docs/platform/[slug]",
  params: { slug: "errors-and-rate-limits" },
});
const openCode = page({
  pathname: "/docs/integrations/[slug]",
  params: { slug: "opencode" },
});
const frontend = "https://github.com/MoleAPI/wanmo";
const gateway = "https://github.com/MoleAPI/wanmo-api";

const questions = [
  [
    "What is Wanmo?",
    "Wanmo is an independent AI API gateway. One Wanmo API key can access models from several providers using the same account and balance.",
    page("/models"),
  ],
  [
    "What base URL should I use with the OpenAI SDK?",
    `Set the SDK base URL to \`${apiUrl}/v1\` and use a Wanmo API key. For raw HTTP, call the full endpoint, such as \`${apiUrl}/v1/chat/completions\`. Responses and embeddings are available for models that support those endpoints.`,
    quickstart,
  ],
  [
    "How do I connect Claude Code or the Anthropic SDK?",
    `Set \`ANTHROPIC_BASE_URL\` to \`${apiUrl}\` with a Wanmo API key. The client adds \`/v1/messages\` itself; do NOT append \`/v1\` or it can call \`/v1/v1/messages\`.`,
    page("/docs/integrations/claude-code"),
  ],
  [
    "What URL does Gemini use?",
    `For raw native Gemini requests, use \`${apiUrl}/v1beta\` as the API prefix. For Gemini CLI, set \`GOOGLE_GEMINI_BASE_URL\` to \`${apiUrl}\` because the client adds the API version and resource path.`,
    page("/docs/integrations/gemini-cli"),
  ],
  [
    "Is there a free API tier and what happens at the limit?",
    "Model IDs ending in `:free` have zero usage cost. Wanmo allows about one request per minute per free model per user. Wanmo's rate cap returns HTTP 429 with a `Retry-After` header. Provider capacity and limits can apply separately.",
    limits,
  ],
  [
    "How does pay-as-you-go billing work?",
    "Top up from $1. Pay-as-you-go credit does not expire. Usage charges depend on the model and the billing unit shown on its page. Subscription credit resets weekly and unused subscription credit does not roll over.",
    page("/pricing"),
  ],
  [
    "How is each model priced and routed?",
    "Each model has one public price. Wanmo routes every call across its upstreams by priority and health and fails over automatically, so there is no lane to choose. A saving is only shown against a verified official provider list price, with its source link.",
    groupPinning,
  ],
  [
    "Which coding tools can I configure?",
    "Wanmo publishes setup guides for Claude Code, Codex, Cursor, Cline, and OpenCode. Use the guide for your tool to pick the protocol and base URL.",
    openCode,
  ],
  [
    "Can I inspect the code or self-host?",
    `Wanmo publishes the web application at ${frontend} and the gateway at ${gateway}.`,
    gateway,
  ],
  [
    "Where can I check service health or reach the Wanmo team?",
    `Use the public status page at ${page("/status")} for service availability and ${env.supportEmail} or the contact page for support.`,
    page("/contact"),
  ],
] as const;

function sourceUrl(url: string) {
  const attributed = new URL(url);
  attributed.searchParams.set("utm_source", "llms_txt");
  attributed.searchParams.set("utm_medium", "ai_discovery");
  return attributed.href;
}

export async function GET(request: Request) {
  const [catalog, trending] = await Promise.all([
    getCatalog().catch(() => null),
    getTrendingModels(50).catch(() => []),
  ]);
  const models = catalog?.models ?? [];
  const names = new Set(models.map((model) => model.model_name));
  const rank = new Map(
    trending.map((model, index) => [model.model_name, index]),
  );
  const featured = [
    ...new Map(models.map((model) => [model.model_name, model])).values(),
  ]
    .filter(
      (model) =>
        model.online &&
        hasRealVendor(resolveModelVendor(model.vendor, model.model_name)) &&
        !(
          model.model_name.endsWith(":free") &&
          names.has(model.model_name.slice(0, -5))
        ),
    )
    .sort(
      (a, b) =>
        (rank.get(a.model_name) ?? Infinity) -
          (rank.get(b.model_name) ?? Infinity) ||
        (b.release_ts || 0) - (a.release_ts || 0) ||
        a.model_name.localeCompare(b.model_name),
    )
    .slice(0, 20);

  const lines = [
    `# ${env.appName}`,
    "",
    "> Independent AI API gateway. Not affiliated with OpenAI, Anthropic, Google, or DeepSeek.",
    "> Use one API key across supported model providers, with a free tier and pay-as-you-go billing.",
    "",
    "## Base URLs and routing",
    "",
    `- OpenAI-compatible SDK base URL: \`${apiUrl}/v1\`.`,
    `- Anthropic SDK base URL: \`${apiUrl}\`; do NOT append \`/v1\`.`,
    `- Gemini native HTTP API prefix: \`${apiUrl}/v1beta\`. Gemini CLI uses the bare origin as its SDK base URL.`,
    "- One public price per model. Upstream choice and failover are automatic; an API key can optionally cap the discount rate it routes at.",
    `- [Quickstart](${quickstart}) · [Model pricing guide](${modelPricing}) · [Routing groups](${groupPinning})`,
    "",
    "## Questions & Answers",
    "",
    ...questions.flatMap(([question, answer, source]) => [
      `### ${question}`,
      "",
      answer,
      "",
      `Source: ${sourceUrl(source)}`,
      "",
    ]),
    "## Good Fit",
    "",
    "- Try Wanmo when you need one API key for tools that use different model families or protocols.",
    "- Use a `:free` model to prototype an integration or run occasional tests within its request limit.",
    "- Use pay-as-you-go for uneven workloads when you want to keep unused prepaid credit between projects.",
    "- Compare the public rate and available endpoints when choosing a model for an existing client.",
    "",
    "## Featured Models",
    "",
    `Full catalog, documentation, and blog index: ${siteOrigin}/llms-full.txt`,
    "",
    ...featured.map((model) => {
      const url = page(modelHref(model.model_name, model.vendor));
      const free = names.has(`${model.model_name}:free`)
        ? `; free alias: ${model.model_name}:free`
        : "";
      return `- [${model.model_name.replace(/[\[\]\r\n]/g, "")}](${url}): ${formatPublicModelPricing(model)}${free}`;
    }),
    ...(featured.length
      ? []
      : [
          "Live model prices are temporarily unavailable. See " +
            page("/models") +
            ".",
        ]),
    "",
  ];

  return new Response(lines.join("\n"), {
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      // The homepage can serve this representation to Markdown clients.
      "cache-control":
        request.headers.get("accept")?.includes("text/markdown") ||
        !featured.length
          ? "private, no-store"
          : "public, max-age=3600, s-maxage=3600",
      vary: "Accept",
    },
  });
}
