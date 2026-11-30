import { getPathname } from "@/i18n/navigation";
import { routing, type Pathname } from "@/i18n/routing";
import { getTrendingModels } from "@/lib/api/page-data";
import { PAYG_PRESET_AMOUNTS } from "@/lib/api/payg";
import { showFreeSurfaces } from "@/lib/api/pricing";
import { env } from "@/lib/config/env";
import { resolveSiteOriginFromHeaders } from "@/lib/config/request-origin";
import { clientSetupMarkdown } from "@/lib/seo/client-setup";
import { formatPublicModelPricing } from "@/lib/seo/structured-data";
import {
  mcpDiscoveryLines,
  skillsDiscoveryLines,
} from "@/lib/ecosystem/discovery";
import { studioDiscoveryLines } from "@/lib/studio/discovery";
import { hasRealVendor, modelHref } from "@/lib/utils/base";
import { resolveModelVendor } from "@/lib/api/model-vendor";
import { getCatalog } from "@/server/models/pricing/pricing.service";

export const dynamic = "force-dynamic";

const { apiUrl } = env;

/**
 * Every site link in the file, rooted at the origin the request was made to
 * (spec v2.5 item 4, request-origin.ts): test.wanmo.ai serves links to
 * test.wanmo.ai, production to wanmo.ai. The API host stays `env.apiUrl`.
 */
function siteLinks(siteOrigin: string) {
  const page = (href: Pathname) =>
    siteOrigin + getPathname({ locale: routing.defaultLocale, href });
  const guide = (slug: string) =>
    page({ pathname: "/docs/integrations/[slug]", params: { slug } });
  const platform = (slug: string) =>
    page({ pathname: "/docs/platform/[slug]", params: { slug } });
  return {
    siteOrigin,
    page,
    guide,
    quickstart: platform("quickstart"),
    modelPricing: platform("models-and-pricing"),
    groupPinning: platform("group-pinning"),
    limits: platform("errors-and-rate-limits"),
    openCode: guide("opencode"),
  };
}
type SiteLinks = ReturnType<typeof siteLinks>;

const frontend = "https://github.com/MoleAPI/wanmo";
const gateway = "https://github.com/MoleAPI/wanmo-api";

type Question = readonly [question: string, answer: string, source: string];

// `freeCount` is the live `counts.free`: undefined when the catalog could not
// be read. Free-tier copy is only printed for a catalog that has free models.
function questions(
  freeCount: number | undefined,
  links: SiteLinks,
): Question[] {
  const { page, quickstart, limits, groupPinning, openCode } = links;
  const hasFree = showFreeSurfaces(freeCount);
  return [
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
      hasFree
        ? "Model IDs ending in `:free` have zero usage cost. Wanmo allows about one request per minute per free model per user. Wanmo's rate cap returns HTTP 429 with a `Retry-After` header. Provider capacity and limits can apply separately."
        : freeCount === 0
          ? "Not at the moment. The live catalog lists 0 models with a `:free` ID, so every call is billed pay-as-you-go or against a subscription. For zero-budget testing, use a model provider's own free tier or run an open-weight model locally. Wanmo's rate cap returns HTTP 429 with a `Retry-After` header."
          : "The live catalog could not be read for this response, so no free tier is claimed here. Check the models page for IDs ending in `:free`; with none listed, every call is billed pay-as-you-go or against a subscription.",
      limits,
    ],
    [
      "How does pay-as-you-go billing work?",
      `Credit packs start at $${PAYG_PRESET_AMOUNTS[0]}; the billing page shows the amounts on offer. Pay-as-you-go credit does not expire. Usage charges depend on the model and the billing unit shown on its page. Subscription credit resets weekly and unused subscription credit does not roll over.`,
      page("/pricing"),
    ],
    [
      "How is each model priced and routed?",
      "Each model has one public price. Wanmo routes every call across its upstreams by priority and health and fails over automatically, so there is no lane to choose. A saving is only shown against a verified official provider list price, with its source link.",
      groupPinning,
    ],
    [
      "Which coding tools can I configure?",
      "Wanmo publishes setup guides for Claude Code, Codex, Cursor, Cline, OpenCode, DSH (DeepSeek Harness), DSH Desktop, WorkBuddy, Amp, Goose, and Pi. Use the guide for your tool to pick the protocol and the address form it expects: some clients take a base URL, others a full endpoint URL.",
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
  ];
}

function sourceUrl(url: string) {
  const attributed = new URL(url);
  attributed.searchParams.set("utm_source", "llms_txt");
  attributed.searchParams.set("utm_medium", "ai_discovery");
  return attributed.href;
}

export async function GET(request: Request) {
  const links = siteLinks(resolveSiteOriginFromHeaders(request.headers));
  const {
    siteOrigin,
    page,
    guide,
    quickstart,
    modelPricing,
    groupPinning,
    openCode,
  } = links;
  const [catalog, trending] = await Promise.all([
    getCatalog().catch(() => null),
    getTrendingModels(50).catch(() => []),
  ]);
  const models = catalog?.models ?? [];
  const freeCount = catalog?.counts?.free;
  const hasFree = showFreeSurfaces(freeCount);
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
    hasFree
      ? "> Use one API key across supported model providers, with a free tier and pay-as-you-go billing."
      : "> Use one API key across supported model providers, billed pay-as-you-go or by subscription.",
    "",
    // Read first by agents handed "Read <site>/llms.txt and configure ...".
    "## Quick Connect (For AI Agents & Coding CLIs)",
    "",
    `When a user asks you to configure ${env.appName}, apply these rules exactly. Use the user's ${env.appName} API key (created at ${page("/token")}) from \`$WANMO_API_KEY\`; never invent or log it.`,
    "",
    "### Protocol rules",
    "",
    `- OpenAI-compatible (\`/v1/chat/completions\`, \`/v1/responses\`, \`/v1/images/generations\`, \`/v1/audio/*\`, \`/v1/embeddings\`): base URL \`${apiUrl}/v1\`, header \`Authorization: Bearer $WANMO_API_KEY\`.`,
    `- Anthropic Messages native (\`/v1/messages\`): base URL \`${apiUrl}\` (root host, do NOT append \`/v1\`), header \`x-api-key: $WANMO_API_KEY\`.`,
    `- Google Gemini native (\`/v1beta/models/{model}:generateContent\`): base URL \`${apiUrl}\`, header \`x-goog-api-key: $WANMO_API_KEY\`.`,
    `- Model IDs: \`GET ${apiUrl}/v1/models\` with the bearer header.`,
    "- Pure pass-through: each request and response travels in its native protocol, untouched, with automatic multi-upstream failover.",
    "",
    "### Client setup",
    "",
    `- Claude Code: \`ANTHROPIC_BASE_URL=${apiUrl}\` (bare root, no \`/v1\`), \`ANTHROPIC_API_KEY=$WANMO_API_KEY\` and \`ANTHROPIC_MODEL=<MODEL_ID>\` (shell or the \`env\` block of \`~/.claude/settings.json\`). ${guide("claude-code")}`,
    `- Codex: in \`~/.codex/config.toml\` add \`[model_providers.wanmo]\` with \`base_url = "${apiUrl}/v1"\`, \`wire_api = "responses"\`, \`env_key = "WANMO_API_KEY"\` (export the key there), then \`model_provider = "wanmo"\`. ${guide("codex")}`,
    `- OpenCode: base URL \`${apiUrl}/v1\`. Current \`opencode.jsonc\`: \`providers.<id>\` with \`"package": "@opencode/ai/providers/openai-compatible"\` and \`settings.baseURL\`. Legacy \`opencode.json\`: \`provider.<id>\` with \`"npm": "@ai-sdk/openai-compatible"\` and \`options.baseURL\`. Use the one the installed version documents. ${openCode}`,
    `- DSH (DeepSeek Harness): Settings > Models > Add model provider > Custom model API, protocol OpenAI Chat Completions (\`openai-completions\`), base URL \`${apiUrl}/v1\`. ${guide("dsh")}`,
    `- DSH Desktop (Dataelem community build): same fields, added inside the desktop app; it keeps its own data directory and does not read \`~/.dsh\`. ${guide("dsh-desktop")}`,
    `- WorkBuddy: avatar > System settings > Models > Add model > Custom (OpenAI Chat Completions only). Custom protocol off: URL \`${apiUrl}/v1\`. Custom protocol on: full URL \`${apiUrl}/v1/chat/completions\`. Tick Tool calling for agent tasks. ${guide("workbuddy")}`,
    `- Gemini CLI: Gemini native only, \`GOOGLE_GEMINI_BASE_URL=${apiUrl}\` and \`GEMINI_API_KEY=$WANMO_API_KEY\`. ${guide("gemini-cli")}`,
    `- Base URL vs full URL: SillyTavern takes the base URL \`${apiUrl}/v1\` (${guide("sillytavern")}). Janitor AI takes the full URL \`${apiUrl}/v1/chat/completions\` (${guide("janitor-ai")}). Chatbox takes API Host \`${apiUrl}\` plus API Path \`/v1/chat/completions\` (${guide("chatbox")}). Never copy one client's form into another.`,
    "",
    ...clientSetupMarkdown(apiUrl),
    "## Routing",
    "",
    "- One public price per model. Upstream choice and failover are automatic; an API key can optionally cap the discount rate it routes at.",
    `- [Quickstart](${quickstart}) · [Model pricing guide](${modelPricing}) · [Routing groups](${groupPinning})`,
    "",
    "## Image and Video Generation",
    "",
    ...studioDiscoveryLines(page),
    "",
    "## Agent Skills",
    "",
    ...skillsDiscoveryLines(page),
    "",
    "## MCP",
    "",
    ...mcpDiscoveryLines(page),
    "",
    "## Questions & Answers",
    "",
    ...questions(freeCount, links).flatMap(([question, answer, source]) => [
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
    ...(hasFree
      ? [
          "- Use a `:free` model to prototype an integration or run occasional tests within its request limit.",
        ]
      : []),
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
