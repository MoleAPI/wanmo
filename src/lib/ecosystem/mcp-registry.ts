import type { IconName } from "@/lib/config/icon-map";
import { t, type Static } from "elysia";
import type { SkillLocale, SkillText } from "./skills-registry";

/**
 * The MCP registry behind /mcp, /mcp/wanmo and /mcp/[slug] (Wave-3B C).
 *
 * Two tracks, never mixed:
 * - `WANMO_OFFICIAL_MCP`: our own server. It is a PREVIEW. The remote
 *   endpoint does not answer and the npm package is not published (both
 *   checked on `MCP_VERIFIED_AT`), so every surface says Preview and offers
 *   the REST API, which works today, next to each config template.
 * - `MCP_SERVERS`: third-party open-source servers. Each has a public
 *   repository, a licence file and a package version that were read at
 *   `pinnedRef`. Summaries are written here, in English and Simplified
 *   Chinese. None is official to Wanmo, and none carries a star, download
 *   or rating figure: there is no field for one.
 *
 * `integrationLevel` is `direct` only with a recorded end-to-end test
 * against the Wanmo API. There is none yet, so no entry is `direct`.
 */

export type McpLocale = SkillLocale;
export type McpText = SkillText;

/** The day the facts below were last read at their source. */
export const MCP_VERIFIED_AT = "2026-11-30";

// ---------------------------------------------------------------------------
// Shared vocabulary
// ---------------------------------------------------------------------------

export const MCP_TRANSPORTS = t.Union([
  t.Literal("stdio"),
  t.Literal("streamable-http"),
]);
export type McpTransport = Static<typeof MCP_TRANSPORTS>;
export const MCP_TRANSPORT_IDS: readonly McpTransport[] = [
  "stdio",
  "streamable-http",
];
export const MCP_TRANSPORT_META: Record<
  McpTransport,
  { icon: IconName; label: McpText }
> = {
  stdio: { icon: "terminal", label: { en: "stdio", "zh-CN": "stdio" } },
  "streamable-http": {
    icon: "globe",
    label: { en: "Streamable HTTP", "zh-CN": "Streamable HTTP" },
  },
};

export const MCP_RUNTIME_LOCATIONS = t.Union([
  t.Literal("local"),
  t.Literal("remote"),
]);
export type McpRuntimeLocation = Static<typeof MCP_RUNTIME_LOCATIONS>;
export const MCP_RUNTIME_META: Record<
  McpRuntimeLocation,
  { icon: IconName; label: McpText }
> = {
  local: {
    icon: "monitor",
    label: { en: "Runs locally", "zh-CN": "本机运行" },
  },
  remote: {
    icon: "server",
    label: { en: "Hosted remotely", "zh-CN": "远程托管" },
  },
};

/**
 * How an entry relates to the Wanmo API (07-skill-mcp-hub-spec §5):
 * - `direct`: takes a custom OpenAI-compatible base URL and key, and was
 *   tested against Wanmo. Needs evidence; none exists yet.
 * - `companion`: does not call a model API itself, works next to the
 *   Wanmo MCP server. No Wanmo key goes into it.
 * - `unsupported`: has its own hosted backend and no field for a custom
 *   endpoint, so a Wanmo key has nowhere to go.
 */
export const MCP_INTEGRATION_LEVELS = t.Union([
  t.Literal("direct"),
  t.Literal("companion"),
  t.Literal("unsupported"),
]);
export type McpIntegrationLevel = Static<typeof MCP_INTEGRATION_LEVELS>;
export const MCP_INTEGRATION_LEVEL_IDS: readonly McpIntegrationLevel[] = [
  "direct",
  "companion",
  "unsupported",
];
export const MCP_INTEGRATION_META: Record<
  McpIntegrationLevel,
  { icon: IconName; label: McpText; body: McpText }
> = {
  direct: {
    icon: "link",
    label: { en: "Direct", "zh-CN": "可直连" },
    body: {
      en: "Accepts a custom base URL and key, and was tested against the Wanmo API. No entry has that evidence yet.",
      "zh-CN":
        "支持自定义接口地址与 Key，并已对 Wanmo 接口实测。目前还没有条目具备这份证据。",
    },
  },
  companion: {
    icon: "layers",
    label: { en: "Companion", "zh-CN": "组合使用" },
    body: {
      en: "Calls no model API itself. Use it next to the Wanmo MCP server. It never receives a Wanmo key.",
      "zh-CN":
        "自身不调用模型接口，与 Wanmo MCP 搭配使用。不会拿到 Wanmo Key。",
    },
  },
  unsupported: {
    icon: "circle-x",
    label: { en: "No direct link", "zh-CN": "不支持直连" },
    body: {
      en: "Runs on its own hosted backend with no custom endpoint field. Do not put a Wanmo key in it.",
      "zh-CN":
        "依赖自家托管后端，没有自定义接口字段。不要把 Wanmo Key 填进去。",
    },
  },
};

export const MCP_PERMISSIONS = t.Union([
  t.Literal("filesystem-read"),
  t.Literal("filesystem-write"),
  t.Literal("network"),
  t.Literal("shell"),
  t.Literal("browser"),
  t.Literal("database"),
  t.Literal("third-party-account"),
  t.Literal("api-key"),
  t.Literal("telemetry"),
  t.Literal("none"),
]);
export type McpPermission = Static<typeof MCP_PERMISSIONS>;
export const MCP_PERMISSION_META: Record<
  McpPermission,
  { icon: IconName; label: McpText; caution: boolean }
> = {
  "filesystem-read": {
    icon: "eye",
    label: { en: "Reads files", "zh-CN": "读文件" },
    caution: false,
  },
  "filesystem-write": {
    icon: "pencil",
    label: { en: "Writes files", "zh-CN": "写文件" },
    caution: true,
  },
  network: {
    icon: "globe",
    label: { en: "Network", "zh-CN": "联网" },
    caution: false,
  },
  shell: {
    icon: "terminal",
    label: { en: "Runs commands", "zh-CN": "执行命令" },
    caution: true,
  },
  browser: {
    icon: "monitor",
    label: { en: "Drives a browser", "zh-CN": "操控浏览器" },
    caution: true,
  },
  database: {
    icon: "database",
    label: { en: "Database access", "zh-CN": "访问数据库" },
    caution: true,
  },
  "third-party-account": {
    icon: "user",
    label: { en: "Third-party account", "zh-CN": "第三方账户" },
    caution: true,
  },
  "api-key": {
    icon: "key",
    label: { en: "Needs its own API key", "zh-CN": "需自备 API Key" },
    caution: false,
  },
  telemetry: {
    icon: "gauge",
    label: { en: "Sends usage statistics", "zh-CN": "上报使用统计" },
    caution: true,
  },
  none: {
    icon: "lock",
    label: { en: "No access needed", "zh-CN": "无需权限" },
    caution: false,
  },
};

/** Licence expressions an entry may carry, as read in its repository. */
export const MCP_LICENSES = t.Union([
  t.Literal("MIT"),
  t.Literal("Apache-2.0"),
  t.Literal("Apache-2.0 AND MIT"),
]);
export type McpLicenseId = Static<typeof MCP_LICENSES>;
export const MCP_LICENSE_IDS: readonly McpLicenseId[] = [
  "MIT",
  "Apache-2.0",
  "Apache-2.0 AND MIT",
];

export const MCP_CATEGORY_IDS = t.Union([
  t.Literal("files-code"),
  t.Literal("browser-web"),
  t.Literal("search-docs"),
  t.Literal("data-memory"),
  t.Literal("utility"),
]);
export type McpCategoryId = Static<typeof MCP_CATEGORY_IDS>;
export type McpCategory = { id: McpCategoryId; icon: IconName; label: McpText };

/** The five directory categories, in display order. One per server. */
export const MCP_CATEGORIES: readonly McpCategory[] = [
  {
    id: "files-code",
    icon: "code",
    label: { en: "Files & Code", "zh-CN": "文件与代码" },
  },
  {
    id: "browser-web",
    icon: "monitor",
    label: { en: "Browser & Web", "zh-CN": "浏览器与网页" },
  },
  {
    id: "search-docs",
    icon: "search",
    label: { en: "Search & Docs", "zh-CN": "搜索与文档" },
  },
  {
    id: "data-memory",
    icon: "database",
    label: { en: "Data & Memory", "zh-CN": "数据与记忆" },
  },
  {
    id: "utility",
    icon: "wrench",
    label: { en: "Utility", "zh-CN": "通用工具" },
  },
];

export function getMcpCategory(id: McpCategoryId): McpCategory {
  return MCP_CATEGORIES.find((entry) => entry.id === id) ?? MCP_CATEGORIES[0];
}

// ---------------------------------------------------------------------------
// Track one: the Wanmo official server (Preview)
// ---------------------------------------------------------------------------

/** Detail slug of the official server. /mcp/wanmo is its own static route. */
export const WANMO_MCP_SLUG = "wanmo";

/**
 * `preview`: specified, not connectable. Move to `live` only when the
 * remote endpoint answers an MCP initialize and at least one client has a
 * recorded end-to-end run (07-skill-mcp-hub-spec §8).
 */
export const WANMO_MCP_STATUSES = t.Union([
  t.Literal("preview"),
  t.Literal("live"),
]);
export type WanmoMcpStatus = Static<typeof WANMO_MCP_STATUSES>;

export const WANMO_MCP_TOOL_ACCESS = t.Union([
  t.Literal("read-only"),
  t.Literal("paid-write"),
]);
export type WanmoMcpToolAccess = Static<typeof WANMO_MCP_TOOL_ACCESS>;

export type WanmoMcpTool = {
  name: string;
  access: WanmoMcpToolAccess;
  /** MCP annotation. A client hint, never the server's authorization. */
  readOnlyHint: boolean;
  /** True when the call reaches an external model provider. */
  openWorldHint: boolean;
  icon: IconName;
  description: McpText;
  /** Input field names, as the v1 contract lists them. `?` marks optional. */
  inputs: readonly string[];
  /** What stops this tool from costing more than the user allowed. */
  guard: McpText;
};

export type WanmoMcpScenario = {
  id: string;
  icon: IconName;
  /** A model cover under /public, or null for an icon-only card. */
  preview: { avif: string; webp: string } | null;
  title: McpText;
  /** At most three short pills. */
  tags: readonly McpText[];
  /** True when the task ends in a paid generation. */
  spends: boolean;
  prompt: McpText;
};

export type WanmoMcpError = {
  code: string;
  cause: McpText;
  fix: McpText;
};

const COVER = (name: string) => ({
  avif: `/images/models/${name}.avif`,
  webp: `/images/models/${name}.webp`,
});

// Every scenario prompt opens the same way: read-only steps first, stop at
// the quote, never switch model to retry a paid call.
const PREFLIGHT: McpText = {
  en: "Use the Wanmo MCP tools. First call list_models and get_model_prices, then get_balance. Call quote_generation with the exact parameters and stop there: show me the quote and wait for my approval before any paid call. After a paid call, poll job_status at the interval it returns. If a call fails, do not switch to another model to retry.",
  "zh-CN":
    "使用 Wanmo MCP 工具。先调用 list_models 和 get_model_prices，再调用 get_balance。用确切参数调用 quote_generation 后停下：把报价给我看，等我确认后才能发起付费调用。付费调用后按 job_status 返回的间隔查询。调用失败时不要换模型重试。",
};

const READ_ONLY_PREFLIGHT: McpText = {
  en: "Use the Wanmo MCP tools. This task is read-only: do not call generate_image or generate_video.",
  "zh-CN":
    "使用 Wanmo MCP 工具。本任务只读：不要调用 generate_image 或 generate_video。",
};

const withPreflight = (preflight: McpText, task: McpText): McpText => ({
  en: `${task.en}\n\n${preflight.en}`,
  "zh-CN": `${task["zh-CN"]}\n\n${preflight["zh-CN"]}`,
});

export type WanmoOfficialMcp = {
  slug: string;
  name: string;
  status: WanmoMcpStatus;
  package: {
    registry: "npm";
    name: string;
    plannedVersion: string;
    published: boolean;
  };
  remote: { subdomain: string; path: string; live: boolean };
  transports: readonly McpTransport[];
  summary: McpText;
  tools: readonly WanmoMcpTool[];
  guardrails: readonly {
    id: string;
    icon: IconName;
    title: McpText;
    body: McpText;
  }[];
  scenarios: readonly WanmoMcpScenario[];
  errors: readonly WanmoMcpError[];
  revocation: readonly {
    available: "today" | "preview";
    icon: IconName;
    text: McpText;
  }[];
  safety: readonly McpText[];
};

export const WANMO_OFFICIAL_MCP: WanmoOfficialMcp = {
  slug: WANMO_MCP_SLUG,
  name: "Wanmo MCP Server",
  status: "preview",
  /** Planned npm package. Not published: the registry answers "Not found". */
  package: {
    registry: "npm",
    name: "@wanmo/mcp-server",
    plannedVersion: "0.1.0",
    published: false,
  },
  /** Subdomain of the planned remote endpoint, under the site's own apex. */
  remote: { subdomain: "mcp", path: "/mcp", live: false },
  transports: ["streamable-http", "stdio"],
  summary: {
    en: "Lets an MCP client look up Wanmo image and video models and their live prices, check a balance, and generate inside a budget the account owner set.",
    "zh-CN":
      "让支持 MCP 的客户端查询 Wanmo 图像与视频模型及实时价格、查看余额，并在账户所有者设定的预算内生成。",
  },
  tools: [
    {
      name: "list_models",
      access: "read-only",
      readOnlyHint: true,
      openWorldHint: false,
      icon: "layers",
      description: {
        en: "Image or video models this account can call, with sizes, ratios and durations.",
        "zh-CN": "当前账户可调用的图像或视频模型，含尺寸、比例与时长。",
      },
      inputs: ["kind", "capability?"],
      guard: { en: "Costs nothing.", "zh-CN": "不产生费用。" },
    },
    {
      name: "get_model_prices",
      access: "read-only",
      readOnlyHint: true,
      openWorldHint: false,
      icon: "tag",
      description: {
        en: "Currency, billing unit and price items of one model, from the live catalog.",
        "zh-CN": "单个模型的币种、计价单位与价格项，取自实时目录。",
      },
      inputs: ["model_id"],
      guard: { en: "Costs nothing.", "zh-CN": "不产生费用。" },
    },
    {
      name: "get_balance",
      access: "read-only",
      readOnlyHint: true,
      openWorldHint: false,
      icon: "wallet",
      description: {
        en: "Available balance, key quota and the budget that applies to this grant.",
        "zh-CN": "可用余额、Key 剩余额度与本次授权适用的预算。",
      },
      inputs: [],
      guard: {
        en: "Costs nothing. Shows this grant only, never another key.",
        "zh-CN": "不产生费用。只显示本次授权，不暴露其他 Key。",
      },
    },
    {
      name: "quote_generation",
      access: "read-only",
      readOnlyHint: true,
      openWorldHint: false,
      icon: "scroll-text",
      description: {
        en: "A short-lived quote for one exact set of parameters, with the highest amount it may reserve.",
        "zh-CN": "针对一组确切参数的短时报价，含最高可预留金额。",
      },
      inputs: [
        "kind",
        "model_id",
        "prompt",
        "input_asset_ids?",
        "aspect_ratio?",
        "resolution?",
        "duration_seconds?",
        "count",
      ],
      guard: {
        en: "Spends nothing. Bound to the user and the parameters: change one and it must be quoted again.",
        "zh-CN": "不扣费。报价绑定用户与参数：任一参数变化都要重新报价。",
      },
    },
    {
      name: "generate_image",
      access: "paid-write",
      readOnlyHint: false,
      openWorldHint: true,
      icon: "image",
      description: {
        en: "Submits one image job and returns a job id. Spends Wanmo balance.",
        "zh-CN": "提交一个图像任务并返回任务 ID。会消耗 Wanmo 额度。",
      },
      inputs: ["quote_id", "idempotency_key", "…quoted parameters"],
      guard: {
        en: "Needs a valid quote_id, an idempotency_key and enough budget. One image per call.",
        "zh-CN":
          "需要有效的 quote_id、idempotency_key 和足够预算。每次调用一张图。",
      },
    },
    {
      name: "generate_video",
      access: "paid-write",
      readOnlyHint: false,
      openWorldHint: true,
      icon: "video",
      description: {
        en: "Submits one video job and returns a job id. Spends Wanmo balance.",
        "zh-CN": "提交一个视频任务并返回任务 ID。会消耗 Wanmo 额度。",
      },
      inputs: ["quote_id", "idempotency_key", "…quoted parameters"],
      guard: {
        en: "Same checks as images. Duration is required and must be one the model lists.",
        "zh-CN": "校验同图像。时长必填，且必须是模型列出的取值。",
      },
    },
    {
      name: "job_status",
      access: "read-only",
      readOnlyHint: true,
      openWorldHint: false,
      icon: "refresh-cw",
      description: {
        en: "State, result links, settled amount and the next poll interval of one job.",
        "zh-CN": "单个任务的状态、结果链接、已结算金额与下次查询间隔。",
      },
      inputs: ["job_id"],
      guard: {
        en: "Costs nothing. Another account's job answers JOB_NOT_FOUND.",
        "zh-CN": "不产生费用。查询他人任务一律返回 JOB_NOT_FOUND。",
      },
    },
  ],
  /** The four server-side cost guardrails of the v1 contract. */
  guardrails: [
    {
      id: "quote-binding",
      icon: "scroll-text",
      title: { en: "Server-side quote", "zh-CN": "服务端报价绑定" },
      body: {
        en: "A paid call must carry a quote the server issued for this user and these parameters.",
        "zh-CN": "付费调用必须带上服务端为该用户、该组参数签发的报价。",
      },
    },
    {
      id: "budget-caps",
      icon: "wallet",
      title: { en: "Budget caps", "zh-CN": "预算上限" },
      body: {
        en: "A per-call limit and a daily budget, set by the account owner. An agent cannot raise them.",
        "zh-CN": "单次上限与日预算由账户所有者设定，Agent 无法自行调高。",
      },
    },
    {
      id: "idempotency",
      icon: "key",
      title: { en: "Idempotency key", "zh-CN": "幂等键" },
      body: {
        en: "The same key returns the same job. A repeat never charges twice.",
        "zh-CN": "同一幂等键返回同一任务，重复请求不会重复扣费。",
      },
    },
    {
      id: "no-silent-retry",
      icon: "shield-check",
      title: { en: "No silent retries", "zh-CN": "不静默重试" },
      body: {
        en: "A failed paid call is reported. It is never re-sent on another model on its own.",
        "zh-CN": "付费调用失败会如实返回，不会自动换模型重发。",
      },
    },
  ],
  scenarios: [
    {
      id: "ecommerce-white-bg",
      icon: "tag",
      preview: COVER("gpt-image-2"),
      title: { en: "White-background product shot", "zh-CN": "电商白底主图" },
      tags: [
        { en: "Image", "zh-CN": "图像" },
        { en: "1:1", "zh-CN": "1:1" },
        { en: "Quote first", "zh-CN": "先报价" },
      ],
      spends: true,
      prompt: withPreflight(PREFLIGHT, {
        en: "Make one 1:1 white-background product image from my uploaded asset_id. Keep the bottle proportions, the label and the brand text, with a natural soft shadow.",
        "zh-CN":
          "用我上传的 asset_id 制作一张 1:1 白底商品图，保留瓶身比例、标签和品牌文字，阴影自然。",
      }),
    },
    {
      id: "product-scene-swap",
      icon: "image",
      preview: COVER("gemini-3-pro-image"),
      title: { en: "Product scene swap", "zh-CN": "产品场景替换" },
      tags: [
        { en: "Image", "zh-CN": "图像" },
        { en: "Reference image", "zh-CN": "参考图" },
        { en: "Quote first", "zh-CN": "先报价" },
      ],
      spends: true,
      prompt: withPreflight(PREFLIGHT, {
        en: "Place the mug from my uploaded asset_id on a kitchen counter in morning light. Keep the mug shape and logo; change only the setting, the light and the contact shadow. Quote one preview image.",
        "zh-CN":
          "把我上传的 asset_id 中的咖啡杯放到清晨的厨房台面上，保留杯型和标识，只调整环境、光线与接触阴影。先给一张预览图的报价。",
      }),
    },
    {
      id: "poster-typography",
      icon: "type",
      preview: COVER("doubao-seedream-5-5-261028"),
      title: { en: "Poster with text", "zh-CN": "海报文字生成" },
      tags: [
        { en: "Image", "zh-CN": "图像" },
        { en: "3:4", "zh-CN": "3:4" },
        { en: "Quote first", "zh-CN": "先报价" },
      ],
      spends: true,
      prompt: withPreflight(PREFLIGHT, {
        en: 'Design one 3:4 event poster with the headline "OPEN STUDIO" and the date "12.20". Pick a model whose listing says it renders text, and tell me if none does. Check the spelling in the result and report any wrong character.',
        "zh-CN":
          "设计一张 3:4 活动海报，主标题为「开放日」，日期为「12.20」。选择目录中标明支持文字渲染的模型，没有就直接告诉我。检查成图中的文字，有错字要指出。",
      }),
    },
    {
      id: "short-video-storyboard",
      icon: "video",
      preview: COVER("veo-3.1-generate-preview"),
      title: { en: "Short-video storyboard", "zh-CN": "社媒短视频分镜" },
      tags: [
        { en: "Video", "zh-CN": "视频" },
        { en: "9:16", "zh-CN": "9:16" },
        { en: "Quote first", "zh-CN": "先报价" },
      ],
      spends: true,
      prompt: withPreflight(PREFLIGHT, {
        en: "Plan a three-shot 9:16 product short from my uploaded asset_id: a slow push-in, a side pan, a close-up. No music. List each shot as its own job with a duration the model supports, and give me the total before anything is generated.",
        "zh-CN":
          "用我上传的 asset_id 规划一条三镜头 9:16 产品短片：缓慢推近、侧向平移、特写。不加音乐。每个镜头单独成一个任务，时长取模型支持的值，生成前先给我总价。",
      }),
    },
    {
      id: "live-model-pricing",
      icon: "chart-column",
      preview: null,
      title: { en: "Live model price check", "zh-CN": "模型实时比价" },
      tags: [
        { en: "Read-only", "zh-CN": "只读" },
        { en: "Image + video", "zh-CN": "图像 + 视频" },
        { en: "No spend", "zh-CN": "零消费" },
      ],
      spends: false,
      prompt: withPreflight(READ_ONLY_PREFLIGHT, {
        en: "List the image and video models my account can call. For two image candidates and two video candidates, show the billing unit and the price items side by side, and say which is cheaper for one 1:1 image and one 5-second 9:16 clip. Quote the unit exactly as the catalog states it.",
        "zh-CN":
          "列出我的账户可调用的图像和视频模型。各取两个候选，并排展示计价单位和价格项，说明生成一张 1:1 图和一段 5 秒 9:16 视频时哪个更便宜。计价单位照目录原样引用。",
      }),
    },
    {
      id: "balance-job-status",
      icon: "wallet",
      preview: null,
      title: { en: "Balance and job status", "zh-CN": "余额与任务状态" },
      tags: [
        { en: "Read-only", "zh-CN": "只读" },
        { en: "Account", "zh-CN": "账户" },
        { en: "No spend", "zh-CN": "零消费" },
      ],
      spends: false,
      prompt: withPreflight(READ_ONLY_PREFLIGHT, {
        en: "Show my available balance and the budget of this grant. Then report the state of job_id <JOB_ID>: status, settled amount, and when the result link expires.",
        "zh-CN":
          "显示我的可用余额和本次授权的预算。然后查询 job_id <JOB_ID> 的状态：进度、已结算金额以及结果链接的到期时间。",
      }),
    },
  ],
  errors: [
    {
      code: "PERMISSION_DENIED",
      cause: {
        en: "The grant lacks the scope this tool needs.",
        "zh-CN": "当前授权缺少该工具需要的权限。",
      },
      fix: {
        en: "Add the scope in your account. Do not retry the call.",
        "zh-CN": "在账户中补开权限，不要重复调用。",
      },
    },
    {
      code: "BUDGET_EXCEEDED",
      cause: {
        en: "The quote is above the per-call limit or the daily budget.",
        "zh-CN": "报价超过单次上限或日预算。",
      },
      fix: {
        en: "Raise the limit yourself, or pick cheaper parameters and quote again.",
        "zh-CN": "由你本人调高上限，或换更省的参数重新报价。",
      },
    },
    {
      code: "QUOTE_EXPIRED",
      cause: {
        en: "The quote passed its expiry time.",
        "zh-CN": "报价已过有效期。",
      },
      fix: {
        en: "Call quote_generation again and review the new amount.",
        "zh-CN": "重新调用 quote_generation 并核对新金额。",
      },
    },
    {
      code: "QUOTE_MISMATCH",
      cause: {
        en: "A parameter differs from the quoted one.",
        "zh-CN": "参数与报价时不一致。",
      },
      fix: {
        en: "Quote the new parameters. A quote covers one exact set.",
        "zh-CN": "用新参数重新报价。一份报价只对应一组确切参数。",
      },
    },
    {
      code: "MODEL_UNAVAILABLE",
      cause: {
        en: "The model is offline or not open to this account.",
        "zh-CN": "模型已下线或未对该账户开放。",
      },
      fix: {
        en: "Call list_models, pick another model and quote again.",
        "zh-CN": "调用 list_models 重选模型后重新报价。",
      },
    },
    {
      code: "RATE_LIMITED",
      cause: {
        en: "Too many calls in a short window.",
        "zh-CN": "短时间内调用过多。",
      },
      fix: {
        en: "Wait for the retry time the error returns. Do not add concurrency.",
        "zh-CN": "按返回的重试时间等待，不要加大并发。",
      },
    },
    {
      code: "SUBMISSION_UNKNOWN",
      cause: {
        en: "The connection dropped before the submit answered.",
        "zh-CN": "提交尚未返回时连接中断。",
      },
      fix: {
        en: "Retry with the SAME idempotency_key to recover the same job.",
        "zh-CN": "用同一个 idempotency_key 重试，以恢复同一任务。",
      },
    },
    {
      code: "UPSTREAM_FAILED",
      cause: {
        en: "The model provider failed the job.",
        "zh-CN": "上游模型服务处理失败。",
      },
      fix: {
        en: "Read the reason in job_status. Settlement follows the ledger rules.",
        "zh-CN": "在 job_status 查看原因，结算按账本规则处理。",
      },
    },
    {
      code: "JOB_NOT_FOUND",
      cause: {
        en: "Unknown job id, or a job of another account.",
        "zh-CN": "任务 ID 不存在，或属于其他账户。",
      },
      fix: {
        en: "Check the id and that you are on the account that created it.",
        "zh-CN": "核对 ID，并确认当前是创建该任务的账户。",
      },
    },
  ],
  /**
   * How access is taken away. `available: "today"` works now (the REST
   * key); `"preview"` describes the planned MCP grant and is labelled so.
   */
  revocation: [
    {
      available: "today",
      icon: "key",
      text: {
        en: "Delete or disable the API key on the Tokens page. The next request with it is refused.",
        "zh-CN": "在令牌页删除或停用该 API Key，之后带它的请求会被拒绝。",
      },
    },
    {
      available: "today",
      icon: "trash-2",
      text: {
        en: "Remove the wanmo entry from the client's MCP config and unset WANMO_API_KEY and WANMO_MCP_TOKEN.",
        "zh-CN":
          "从客户端的 MCP 配置中移除 wanmo 条目，并清除 WANMO_API_KEY 与 WANMO_MCP_TOKEN。",
      },
    },
    {
      available: "preview",
      icon: "shield-check",
      text: {
        en: "Once remote MCP opens, each OAuth grant will be listed in your account and revocable there.",
        "zh-CN": "远程 MCP 开放后，每个 OAuth 授权会列在账户中，可在那里撤销。",
      },
    },
  ],
  /** Never paste a key into chat: the three safety lines of the page. */
  safety: [
    {
      en: "Keys live in the client's credential store or an environment variable, never in chat or a committed file.",
      "zh-CN":
        "密钥放在客户端凭证设置或环境变量中，不贴进聊天，也不提交到仓库。",
    },
    {
      en: 'An agent saying "the user confirmed" is not a credential. Only the limits you set in your account allow a spend.',
      "zh-CN":
        "Agent 声称「用户已确认」不算凭证。只有你在账户中设定的限额才允许消费。",
    },
    {
      en: "Never give a Wanmo key to a third-party hosted MCP server.",
      "zh-CN": "不要把 Wanmo Key 交给第三方托管的 MCP 服务。",
    },
  ],
};

export const WANMO_MCP_TOOL_NAMES = WANMO_OFFICIAL_MCP.tools.map(
  (tool) => tool.name,
);

// ---------------------------------------------------------------------------
// Track two: curated third-party open-source servers
// ---------------------------------------------------------------------------

export type McpPackage = {
  registry: "npm" | "pypi" | "ghcr";
  name: string;
  /** The exact version the template pins. Never `latest`. */
  version: string;
};

export type McpServerEntry = {
  slug: string;
  title: string;
  summary: McpText;
  /** How it fits a workflow with Wanmo. One or two sentences. */
  wanmoFit: McpText;
  category: McpCategoryId;
  maintainer: { name: string; url: string };
  sourceRepo: string;
  /** Directory inside the repository, or "" for the repository root. */
  sourcePath: string;
  /** Full commit SHA the licence, README and package were read at. */
  pinnedRef: string;
  license: { spdx: McpLicenseId; url: string };
  transports: readonly McpTransport[];
  runtimeLocation: McpRuntimeLocation;
  permissions: readonly McpPermission[];
  integrationLevel: McpIntegrationLevel;
  /** Null for a hosted server that is not started from a package. */
  package: McpPackage | null;
  /** A config with placeholders only. JSON in the common `mcpServers` shape. */
  configTemplate: { format: "json"; code: string };
  /** What the placeholders stand for and what to check first. */
  configNote: McpText;
  /** Always false here: nothing third-party is official to Wanmo. */
  wanmoOfficial: false;
  relatedSkillSlugs: readonly string[];
  verifiedAt: string;
};

const json = (value: unknown) => JSON.stringify(value, null, 2);
const stdio = (
  name: string,
  command: string,
  args: string[],
  env?: Record<string, string>,
): McpServerEntry["configTemplate"] => ({
  format: "json",
  code: json({
    mcpServers: { [name]: { command, args, ...(env && { env }) } },
  }),
});

const REFERENCE_REPO = "https://github.com/modelcontextprotocol/servers";
const REFERENCE_REF = "b502fd9fc711de7285977396db3b8a732d1c9f64";
const REFERENCE_MAINTAINER = {
  name: "Model Context Protocol",
  url: "https://github.com/modelcontextprotocol",
};
// The repository is moving from MIT to Apache-2.0: its LICENSE carries both.
const REFERENCE_ROOT_LICENSE: McpServerEntry["license"] = {
  spdx: "Apache-2.0 AND MIT",
  url: `${REFERENCE_REPO}/blob/${REFERENCE_REF}/LICENSE`,
};
const blob = (repo: string, ref: string, path: string) =>
  `${repo}/blob/${ref}/${path}`;

export const MCP_SERVERS: readonly McpServerEntry[] = [
  {
    slug: "filesystem",
    title: "Filesystem",
    summary: {
      en: "Reads, lists, searches and edits files inside the directories you name on the command line, and nowhere else. A read-only flag drops every writing tool.",
      "zh-CN":
        "只在你通过命令行指定的目录内读取、列出、搜索和编辑文件。加上只读参数后，所有写入工具都不会注册。",
    },
    wanmoFit: {
      en: "Saves a result the Wanmo MCP server returned into a project folder, after you allow the write.",
      "zh-CN": "在你允许写入后，把 Wanmo MCP 返回的结果保存到项目目录。",
    },
    category: "files-code",
    maintainer: REFERENCE_MAINTAINER,
    sourceRepo: REFERENCE_REPO,
    sourcePath: "src/filesystem",
    pinnedRef: REFERENCE_REF,
    license: REFERENCE_ROOT_LICENSE,
    transports: ["stdio"],
    runtimeLocation: "local",
    permissions: ["filesystem-read", "filesystem-write"],
    integrationLevel: "companion",
    package: {
      registry: "npm",
      name: "@modelcontextprotocol/server-filesystem",
      version: "2.4.1",
    },
    configTemplate: stdio("filesystem", "npx", [
      "-y",
      "@modelcontextprotocol/server-filesystem@2.4.1",
      "--read-only",
      "/ABSOLUTE/PATH/TO/ALLOWED/DIR",
    ]),
    configNote: {
      en: "Replace the path with one directory you want exposed. Remove --read-only only when the agent must write there.",
      "zh-CN":
        "把路径换成你愿意开放的一个目录。只有确实需要 Agent 写入时才去掉 --read-only。",
    },
    wanmoOfficial: false,
    relatedSkillSlugs: ["wanmo-product-photo-workflow"],
    verifiedAt: MCP_VERIFIED_AT,
  },
  {
    slug: "git",
    title: "Git",
    summary: {
      en: "Reads and changes one local Git repository: status, diff, log, branch, commit. The --repository flag confines every call to that path.",
      "zh-CN":
        "读取并操作一个本地 Git 仓库：状态、差异、日志、分支、提交。--repository 参数把所有调用限制在该路径内。",
    },
    wanmoFit: {
      en: "Commits generated assets and their alt text next to the code that uses them.",
      "zh-CN": "把生成的素材和替代文字与使用它们的代码一起提交。",
    },
    category: "files-code",
    maintainer: REFERENCE_MAINTAINER,
    sourceRepo: REFERENCE_REPO,
    sourcePath: "src/git",
    pinnedRef: REFERENCE_REF,
    license: {
      spdx: "MIT",
      url: blob(REFERENCE_REPO, REFERENCE_REF, "src/git/LICENSE"),
    },
    transports: ["stdio"],
    runtimeLocation: "local",
    permissions: ["filesystem-read", "filesystem-write"],
    integrationLevel: "companion",
    package: {
      registry: "pypi",
      name: "mcp-server-git",
      version: "2026.11.27",
    },
    configTemplate: stdio("git", "uvx", [
      "mcp-server-git@2026.11.27",
      "--repository",
      "/ABSOLUTE/PATH/TO/REPO",
    ]),
    configNote: {
      en: "Replace the path with one repository. Needs uv installed. The server can commit, so check what the agent stages.",
      "zh-CN":
        "把路径换成一个仓库。需要已安装 uv。该服务可以提交，请检查 Agent 暂存的内容。",
    },
    wanmoOfficial: false,
    relatedSkillSlugs: ["systematic-debugging"],
    verifiedAt: MCP_VERIFIED_AT,
  },
  {
    slug: "github",
    title: "GitHub",
    summary: {
      en: "GitHub's own server for repositories, issues, pull requests and Actions. Hosted by GitHub and signed in with OAuth, or run locally from its container image.",
      "zh-CN":
        "GitHub 官方的仓库、Issue、Pull Request 与 Actions 服务。由 GitHub 托管并通过 OAuth 登录，也可用其容器镜像在本机运行。",
    },
    wanmoFit: {
      en: "Opens the pull request that adds generated images to a repository. It signs in to GitHub, not to Wanmo.",
      "zh-CN":
        "为加入生成图片的改动创建 Pull Request。它登录的是 GitHub，不是 Wanmo。",
    },
    category: "files-code",
    maintainer: { name: "GitHub", url: "https://github.com/github" },
    sourceRepo: "https://github.com/github/github-mcp-server",
    sourcePath: "",
    pinnedRef: "1a3b6a7a9151343200f3566ac24ea5db29f7319e",
    license: {
      spdx: "MIT",
      url: blob(
        "https://github.com/github/github-mcp-server",
        "1a3b6a7a9151343200f3566ac24ea5db29f7319e",
        "LICENSE",
      ),
    },
    transports: ["streamable-http", "stdio"],
    runtimeLocation: "remote",
    permissions: ["network", "third-party-account"],
    integrationLevel: "companion",
    package: {
      registry: "ghcr",
      name: "ghcr.io/github/github-mcp-server",
      version: "v2.3.0",
    },
    configTemplate: {
      format: "json",
      code: json({
        mcpServers: {
          github: { type: "http", url: "https://api.githubcopilot.com/mcp/" },
        },
      }),
    },
    configNote: {
      en: "The hosted endpoint signs in with GitHub OAuth, so the config holds no token. Grant only the repositories the task needs.",
      "zh-CN":
        "托管端点通过 GitHub OAuth 登录，配置中不含令牌。只授权任务需要的仓库。",
    },
    wanmoOfficial: false,
    relatedSkillSlugs: ["mcp-builder"],
    verifiedAt: MCP_VERIFIED_AT,
  },
  {
    slug: "fetch",
    title: "Fetch",
    summary: {
      en: "Fetches one web page and returns it as Markdown, in chunks when it is long. It follows robots.txt for requests the model starts.",
      "zh-CN":
        "抓取单个网页并以 Markdown 返回，内容较长时分段。对模型发起的请求遵守 robots.txt。",
    },
    wanmoFit: {
      en: "Reads a product page for the copy a storyboard needs, before any generation is quoted.",
      "zh-CN": "在报价之前读取商品页，取得分镜所需的文案。",
    },
    category: "browser-web",
    maintainer: REFERENCE_MAINTAINER,
    sourceRepo: REFERENCE_REPO,
    sourcePath: "src/fetch",
    pinnedRef: REFERENCE_REF,
    license: {
      spdx: "MIT",
      url: blob(REFERENCE_REPO, REFERENCE_REF, "src/fetch/LICENSE"),
    },
    transports: ["stdio"],
    runtimeLocation: "local",
    permissions: ["network"],
    integrationLevel: "companion",
    package: {
      registry: "pypi",
      name: "mcp-server-fetch",
      version: "2026.11.27",
    },
    configTemplate: stdio("fetch", "uvx", ["mcp-server-fetch@2026.11.27"]),
    configNote: {
      en: "Needs uv installed. It can reach addresses on your local network, so treat fetched pages as untrusted text.",
      "zh-CN":
        "需要已安装 uv。它能访问你本地网络中的地址，抓取到的页面应视为不可信文本。",
    },
    wanmoOfficial: false,
    relatedSkillSlugs: ["notion-research-documentation"],
    verifiedAt: MCP_VERIFIED_AT,
  },
  {
    slug: "playwright",
    title: "Playwright MCP",
    summary: {
      en: "Microsoft's browser automation server. It drives a real browser through the page's accessibility tree, so the model clicks and types by element, not by pixel.",
      "zh-CN":
        "微软的浏览器自动化服务。它通过页面的无障碍树操控真实浏览器，模型按元素而非像素点击和输入。",
    },
    wanmoFit: {
      en: "Opens the page a generated hero image was placed on and checks how it renders.",
      "zh-CN": "打开放入生成主图的页面，检查实际渲染效果。",
    },
    category: "browser-web",
    maintainer: { name: "Microsoft", url: "https://github.com/microsoft" },
    sourceRepo: "https://github.com/microsoft/playwright-mcp",
    sourcePath: "",
    pinnedRef: "2337aff0213d28db41d3e3daf48cee19b3d0bd82",
    license: {
      spdx: "Apache-2.0",
      url: blob(
        "https://github.com/microsoft/playwright-mcp",
        "2337aff0213d28db41d3e3daf48cee19b3d0bd82",
        "LICENSE",
      ),
    },
    transports: ["stdio", "streamable-http"],
    runtimeLocation: "local",
    permissions: ["browser", "network", "filesystem-write"],
    integrationLevel: "companion",
    package: { registry: "npm", name: "@playwright/mcp", version: "0.0.86" },
    configTemplate: stdio("playwright", "npx", [
      "-y",
      "@playwright/mcp@0.0.86",
      "--isolated",
    ]),
    configNote: {
      en: "--isolated keeps the session out of your everyday browser profile. The browser can submit forms, so stay off signed-in sites.",
      "zh-CN":
        "--isolated 让会话不使用你日常的浏览器配置。浏览器可以提交表单，请避开已登录的网站。",
    },
    wanmoOfficial: false,
    relatedSkillSlugs: ["webapp-testing"],
    verifiedAt: MCP_VERIFIED_AT,
  },
  {
    slug: "chrome-devtools",
    title: "Chrome DevTools MCP",
    summary: {
      en: "The Chrome DevTools team's server. It records performance traces, reads the console and network panels, and takes screenshots in a live Chrome.",
      "zh-CN":
        "Chrome DevTools 团队的服务。它在运行中的 Chrome 里录制性能跟踪、读取控制台与网络面板并截图。",
    },
    wanmoFit: {
      en: "Measures what a generated image costs a page in load time, so the next quote can ask for a smaller size.",
      "zh-CN": "测量生成图片给页面加载带来的开销，下次报价时可改用更小的尺寸。",
    },
    category: "browser-web",
    maintainer: {
      name: "Chrome DevTools",
      url: "https://github.com/ChromeDevTools",
    },
    sourceRepo: "https://github.com/ChromeDevTools/chrome-devtools-mcp",
    sourcePath: "",
    pinnedRef: "c48495f8a00f66885fe4fd963a1fb533b3f38c23",
    license: {
      spdx: "Apache-2.0",
      url: blob(
        "https://github.com/ChromeDevTools/chrome-devtools-mcp",
        "c48495f8a00f66885fe4fd963a1fb533b3f38c23",
        "LICENSE",
      ),
    },
    transports: ["stdio"],
    runtimeLocation: "local",
    permissions: ["browser", "network", "telemetry"],
    integrationLevel: "companion",
    package: {
      registry: "npm",
      name: "chrome-devtools-mcp",
      version: "1.14.0",
    },
    configTemplate: stdio("chrome-devtools", "npx", [
      "-y",
      "chrome-devtools-mcp@1.14.0",
      "--isolated",
    ]),
    configNote: {
      en: "Its README states that Google collects usage statistics and documents the opt-out. Read that section before you run it.",
      "zh-CN":
        "其 README 说明 Google 会收集使用统计，并给出关闭方法。运行前请先阅读该部分。",
    },
    wanmoOfficial: false,
    relatedSkillSlugs: ["webapp-testing", "frontend-design"],
    verifiedAt: MCP_VERIFIED_AT,
  },
  {
    slug: "brave-search",
    title: "Brave Search",
    summary: {
      en: "Brave's own server for the Brave Search API: web, news, image, video and local results. It needs a Brave API key and runs over stdio by default.",
      "zh-CN":
        "Brave 官方的 Brave Search API 服务：网页、新闻、图片、视频与本地结果。需要 Brave API Key，默认使用 stdio。",
    },
    wanmoFit: {
      en: "Finds reference material before a brief is written. Its answers come from Brave's backend: a Wanmo key has no place in it.",
      "zh-CN":
        "在写需求之前查找参考资料。它的回答来自 Brave 的后端，Wanmo Key 在这里无处可填。",
    },
    category: "search-docs",
    maintainer: { name: "Brave", url: "https://github.com/brave" },
    sourceRepo: "https://github.com/brave/brave-search-mcp-server",
    sourcePath: "",
    pinnedRef: "4ec7ebb19cb86044357d0a4b1ccccdbd81cf5246",
    license: {
      spdx: "MIT",
      url: blob(
        "https://github.com/brave/brave-search-mcp-server",
        "4ec7ebb19cb86044357d0a4b1ccccdbd81cf5246",
        "LICENSE",
      ),
    },
    transports: ["stdio", "streamable-http"],
    runtimeLocation: "local",
    permissions: ["network", "api-key"],
    integrationLevel: "unsupported",
    package: {
      registry: "npm",
      name: "@brave/brave-search-mcp-server",
      version: "2.2.0",
    },
    configTemplate: stdio(
      "brave-search",
      "npx",
      ["-y", "@brave/brave-search-mcp-server@2.2.0", "--transport", "stdio"],
      { BRAVE_API_KEY: "<YOUR_BRAVE_API_KEY>" },
    ),
    configNote: {
      en: "Replace the placeholder with a key from your Brave Search account, or set BRAVE_API_KEY in your shell and drop the env block.",
      "zh-CN":
        "把占位符换成你 Brave Search 账户中的 Key，或在 shell 中设置 BRAVE_API_KEY 并删掉 env 段。",
    },
    wanmoOfficial: false,
    relatedSkillSlugs: ["notion-research-documentation"],
    verifiedAt: MCP_VERIFIED_AT,
  },
  {
    slug: "context7",
    title: "Context7",
    summary: {
      en: "Upstash's documentation server. It returns current, version-specific library docs and code examples from Context7's hosted index.",
      "zh-CN":
        "Upstash 的文档服务。它从 Context7 的托管索引返回与版本对应的最新库文档和代码示例。",
    },
    wanmoFit: {
      en: "Looks up an SDK's current API before code that calls Wanmo is written. Retrieval runs on Context7's backend, with no custom endpoint.",
      "zh-CN":
        "在编写调用 Wanmo 的代码前查询 SDK 的当前接口。检索在 Context7 的后端完成，没有自定义接口。",
    },
    category: "search-docs",
    maintainer: { name: "Upstash", url: "https://github.com/upstash" },
    sourceRepo: "https://github.com/upstash/context7",
    sourcePath: "packages/mcp",
    pinnedRef: "dd443f807fb8d4d54ed05ffde176b21c159530ae",
    license: {
      spdx: "MIT",
      url: blob(
        "https://github.com/upstash/context7",
        "dd443f807fb8d4d54ed05ffde176b21c159530ae",
        "LICENSE",
      ),
    },
    transports: ["streamable-http", "stdio"],
    runtimeLocation: "remote",
    permissions: ["network", "api-key"],
    integrationLevel: "unsupported",
    package: {
      registry: "npm",
      name: "@upstash/context7-mcp",
      version: "4.9.1",
    },
    configTemplate: {
      format: "json",
      code: json({
        mcpServers: {
          context7: {
            type: "http",
            url: "https://mcp.context7.com/mcp",
            headers: { Authorization: "Bearer <YOUR_CONTEXT7_API_KEY>" },
          },
        },
      }),
    },
    configNote: {
      en: "Replace the placeholder with a Context7 key. Your queries are sent to Context7's hosted service.",
      "zh-CN":
        "把占位符换成 Context7 的 Key。你的查询会发送到 Context7 的托管服务。",
    },
    wanmoOfficial: false,
    relatedSkillSlugs: ["mcp-builder"],
    verifiedAt: MCP_VERIFIED_AT,
  },
  {
    slug: "postgres",
    title: "Postgres MCP Pro",
    summary: {
      en: "Crystal DBA's PostgreSQL server: schema inspection, query plans, index advice and health checks. Restricted mode keeps it to read-only transactions.",
      "zh-CN":
        "Crystal DBA 的 PostgreSQL 服务：查看表结构、执行计划、索引建议与健康检查。受限模式只允许只读事务。",
    },
    wanmoFit: {
      en: "Pulls the product rows a batch of image jobs is planned from. It connects to your database, never to Wanmo.",
      "zh-CN":
        "取出规划一批图像任务所需的商品数据。它连接的是你的数据库，不是 Wanmo。",
    },
    category: "data-memory",
    maintainer: { name: "Crystal DBA", url: "https://github.com/crystaldba" },
    sourceRepo: "https://github.com/crystaldba/postgres-mcp",
    sourcePath: "",
    pinnedRef: "d4bb585d3c36291faec26e3859695184d8d36017",
    license: {
      spdx: "MIT",
      url: blob(
        "https://github.com/crystaldba/postgres-mcp",
        "d4bb585d3c36291faec26e3859695184d8d36017",
        "LICENSE",
      ),
    },
    transports: ["stdio", "streamable-http"],
    runtimeLocation: "local",
    permissions: ["database", "network"],
    integrationLevel: "companion",
    package: { registry: "pypi", name: "postgres-mcp", version: "0.3.0" },
    configTemplate: stdio(
      "postgres",
      "uvx",
      ["postgres-mcp@0.3.0", "--access-mode=restricted"],
      { DATABASE_URI: "postgresql://<USER>:<PASSWORD>@localhost:5432/<DB>" },
    ),
    configNote: {
      en: "Replace the three placeholders, ideally with a read-only database role. Keep restricted mode unless the agent must write.",
      "zh-CN":
        "替换三个占位符，最好使用只读数据库角色。除非确实需要写入，否则保持受限模式。",
    },
    wanmoOfficial: false,
    relatedSkillSlugs: ["xlsx"],
    verifiedAt: MCP_VERIFIED_AT,
  },
  {
    slug: "memory",
    title: "Memory",
    summary: {
      en: "A small knowledge graph kept in one local JSON file: entities, relations and observations the model can store and search across sessions.",
      "zh-CN":
        "保存在本地单个 JSON 文件中的小型知识图谱：模型可跨会话存储和检索实体、关系与观察记录。",
    },
    wanmoFit: {
      en: "Remembers a brand's colours and preferred ratios, so each new quote starts from the same parameters.",
      "zh-CN": "记住品牌的配色和常用比例，让每次新报价都从相同参数开始。",
    },
    category: "data-memory",
    maintainer: REFERENCE_MAINTAINER,
    sourceRepo: REFERENCE_REPO,
    sourcePath: "src/memory",
    pinnedRef: REFERENCE_REF,
    license: REFERENCE_ROOT_LICENSE,
    transports: ["stdio", "streamable-http"],
    runtimeLocation: "local",
    permissions: ["filesystem-read", "filesystem-write"],
    integrationLevel: "companion",
    package: {
      registry: "npm",
      name: "@modelcontextprotocol/server-memory",
      version: "2.2.2",
    },
    configTemplate: stdio(
      "memory",
      "npx",
      ["-y", "@modelcontextprotocol/server-memory@2.2.2"],
      { MEMORY_FILE_PATH: "/ABSOLUTE/PATH/TO/memory.json" },
    ),
    configNote: {
      en: "Replace the path with where the graph file should live. Whatever the model stores stays in that file in plain text.",
      "zh-CN":
        "把路径换成图谱文件的存放位置。模型存入的内容会以明文留在该文件中。",
    },
    wanmoOfficial: false,
    relatedSkillSlugs: ["notion-knowledge-capture"],
    verifiedAt: MCP_VERIFIED_AT,
  },
  {
    slug: "sequential-thinking",
    title: "Sequential Thinking",
    summary: {
      en: "One tool that lets a model write out a problem as numbered thoughts it can revise or branch. It reads no files and makes no network calls.",
      "zh-CN":
        "只有一个工具：让模型把问题写成带编号、可修订、可分支的思考步骤。不读文件，也不联网。",
    },
    wanmoFit: {
      en: "Breaks a multi-shot video brief into separate jobs before each one is quoted.",
      "zh-CN": "在逐个报价之前，把多镜头视频需求拆成独立任务。",
    },
    category: "utility",
    maintainer: REFERENCE_MAINTAINER,
    sourceRepo: REFERENCE_REPO,
    sourcePath: "src/sequentialthinking",
    pinnedRef: REFERENCE_REF,
    license: REFERENCE_ROOT_LICENSE,
    transports: ["stdio", "streamable-http"],
    runtimeLocation: "local",
    permissions: ["none"],
    integrationLevel: "companion",
    package: {
      registry: "npm",
      name: "@modelcontextprotocol/server-sequential-thinking",
      version: "2.2.0",
    },
    configTemplate: stdio("sequential-thinking", "npx", [
      "-y",
      "@modelcontextprotocol/server-sequential-thinking@2.2.0",
    ]),
    configNote: {
      en: "Nothing to fill in. Needs a current Node.js: the package README names the minimum version.",
      "zh-CN":
        "无需填写任何内容。需要较新的 Node.js，最低版本见该包的 README。",
    },
    wanmoOfficial: false,
    relatedSkillSlugs: ["wanmo-short-video-storyboard"],
    verifiedAt: MCP_VERIFIED_AT,
  },
  {
    slug: "time",
    title: "Time",
    summary: {
      en: "Returns the current time in a named IANA timezone and converts a time between two zones. No files, no account.",
      "zh-CN":
        "返回指定 IANA 时区的当前时间，并在两个时区之间换算时间。不读文件，无需账户。",
    },
    wanmoFit: {
      en: "Tells the agent when a result link expires in your own timezone.",
      "zh-CN": "让 Agent 用你所在的时区说明结果链接何时到期。",
    },
    category: "utility",
    maintainer: REFERENCE_MAINTAINER,
    sourceRepo: REFERENCE_REPO,
    sourcePath: "src/time",
    pinnedRef: REFERENCE_REF,
    license: {
      spdx: "MIT",
      url: blob(REFERENCE_REPO, REFERENCE_REF, "src/time/pyproject.toml"),
    },
    transports: ["stdio"],
    runtimeLocation: "local",
    permissions: ["none"],
    integrationLevel: "companion",
    package: {
      registry: "pypi",
      name: "mcp-server-time",
      version: "2026.11.27",
    },
    configTemplate: stdio("time", "uvx", [
      "mcp-server-time@2026.11.27",
      "--local-timezone=Asia/Shanghai",
    ]),
    configNote: {
      en: "Replace the timezone with your own exact IANA name, case included. Needs uv installed.",
      "zh-CN":
        "把时区换成你自己的 IANA 名称，大小写须完全一致。需要已安装 uv。",
    },
    wanmoOfficial: false,
    relatedSkillSlugs: [],
    verifiedAt: MCP_VERIFIED_AT,
  },
];

export const MCP_SLUGS: readonly string[] = MCP_SERVERS.map(
  (server) => server.slug,
);

/**
 * A third-party server by slug. `wanmo` is not in this list on purpose:
 * /mcp/wanmo is a static route of its own and never reaches the lookup.
 */
export function getMcpServer(slug: string): McpServerEntry | undefined {
  return MCP_SERVERS.find((server) => server.slug === slug);
}

/** The source directory on GitHub at the pinned commit. */
export function mcpSourceUrl(
  server: Pick<McpServerEntry, "sourceRepo" | "pinnedRef" | "sourcePath">,
): string {
  const base = `${server.sourceRepo}/tree/${server.pinnedRef}`;
  return server.sourcePath ? `${base}/${server.sourcePath}` : base;
}

/** Other servers of the same category, registry order. */
export function relatedMcpServers(
  server: McpServerEntry,
  limit = 3,
): McpServerEntry[] {
  return MCP_SERVERS.filter(
    (other) => other.category === server.category && other.slug !== server.slug,
  ).slice(0, limit);
}
