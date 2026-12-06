import type { IconName } from "@/lib/config/icon-map";
import { t, type Static } from "elysia";
import {
  WANMO_MCP_SLUG,
  WANMO_OFFICIAL_MCP,
  type McpLocale,
  type McpText,
  type McpTransport,
  type WanmoMcpStatus,
} from "./mcp-registry";

/**
 * Client config templates for the Wanmo official MCP server, and the REST
 * fallback next to them (07-skill-mcp-hub-spec §4.5).
 *
 * Every MCP template here is a PREVIEW: it shows the shape a client will
 * take once the remote endpoint and the npm package exist. Nothing in this
 * file is an install test. The REST fallback is the one block a reader can
 * run today, against `${apiUrl}/v1` with an ordinary Wanmo API key.
 *
 * No template holds a secret. A key is only ever named by its environment
 * variable (`WANMO_API_KEY`, `WANMO_MCP_TOKEN`).
 */

/** The key the REST API and the planned local stdio package read. */
export const WANMO_KEY_ENV = "WANMO_API_KEY";
/** The token a remote client that takes a Bearer header will read. */
export const WANMO_MCP_TOKEN_ENV = "WANMO_MCP_TOKEN";

export const WANMO_CLIENT_IDS = t.Union([
  t.Literal("claude-code"),
  t.Literal("codex"),
  t.Literal("cursor"),
  t.Literal("claude"),
  t.Literal("chatgpt"),
  t.Literal("dsh"),
  t.Literal("workbuddy"),
]);
export type WanmoClientId = Static<typeof WANMO_CLIENT_IDS>;

/** The seven clients of the switcher, in display order. */
export const WANMO_CLIENTS: readonly { id: WanmoClientId; name: string }[] = [
  { id: "claude-code", name: "Claude Code" },
  { id: "codex", name: "Codex" },
  { id: "cursor", name: "Cursor" },
  { id: "claude", name: "Claude" },
  { id: "chatgpt", name: "ChatGPT" },
  { id: "dsh", name: "DSH" },
  { id: "workbuddy", name: "WorkBuddy" },
];

export const WANMO_CONFIG_FORMATS = t.Union([
  t.Literal("shell"),
  t.Literal("toml"),
  t.Literal("json"),
  t.Literal("fields"),
  t.Literal("prompt"),
]);
export type WanmoConfigFormat = Static<typeof WANMO_CONFIG_FORMATS>;

export const WANMO_AUTH_KINDS = t.Union([
  t.Literal("oauth"),
  t.Literal("bearer-env"),
]);
export type WanmoAuthKind = Static<typeof WANMO_AUTH_KINDS>;

export type WanmoClientConfig = {
  id: WanmoClientId;
  name: string;
  /** Always the server's own status: a client is never ahead of it. */
  status: WanmoMcpStatus;
  transport: McpTransport;
  auth: WanmoAuthKind;
  format: WanmoConfigFormat;
  /** Where the block goes, e.g. a file path or a settings screen. */
  target: McpText;
  code: McpText;
  note: McpText;
};

export type WanmoRestSnippet = {
  id: "curl" | "typescript";
  label: string;
  icon: IconName;
  code: string;
};

export type WanmoConfigOrigins = {
  /** The origin the request was made to (request-origin.ts). */
  siteOrigin: string;
  /** `env.apiUrl`: the gateway the REST fallback calls. */
  apiUrl: string;
};

const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])$/;

/**
 * The planned remote endpoint for a site origin: the `mcp` subdomain of the
 * site's own apex, so `https://staging.example.com` and `https://example.com` both
 * give `https://mcp.example.com/mcp`. A local origin has no such subdomain and
 * falls back to `fallbackOrigin` (the configured site).
 */
export function wanmoMcpEndpoint(
  siteOrigin: string,
  fallbackOrigin: string = siteOrigin,
): string {
  const { subdomain, path } = WANMO_OFFICIAL_MCP.remote;
  const hostOf = (origin: string) => {
    try {
      return new URL(origin).hostname.toLowerCase();
    } catch {
      return "";
    }
  };
  const host = [hostOf(siteOrigin), hostOf(fallbackOrigin)].find(
    (name) => name && !LOCAL_HOST.test(name) && !/^[\d.]+$/.test(name),
  );
  if (!host) return `${siteOrigin.replace(/\/+$/, "")}${path}`;
  const apex = host.split(".").slice(-2).join(".");
  return `https://${subdomain}.${apex}${path}`;
}

/** The WebMCP server card this site already serves, on the request origin. */
export function wanmoServerCardUrl(siteOrigin: string): string {
  return `${siteOrigin.replace(/\/+$/, "")}/.well-known/mcp/server-card.json`;
}

const same = (text: string): McpText => ({ en: text, "zh-CN": text });

/**
 * The seven client templates. `status` is copied from the registry, so a
 * client cannot be shown as live while the server is a preview.
 */
export function buildWanmoClientConfigs(
  origins: WanmoConfigOrigins,
  fallbackOrigin: string = origins.siteOrigin,
): WanmoClientConfig[] {
  const url = wanmoMcpEndpoint(origins.siteOrigin, fallbackOrigin);
  const status = WANMO_OFFICIAL_MCP.status;
  const name = WANMO_MCP_SLUG;
  const byId: Record<WanmoClientId, Omit<WanmoClientConfig, "id" | "name">> = {
    "claude-code": {
      status,
      transport: "streamable-http",
      auth: "oauth",
      format: "shell",
      target: { en: "Terminal", "zh-CN": "终端" },
      code: same(`claude mcp add --transport http ${name} --scope user ${url}`),
      note: {
        en: "Sign-in will run through the client's own OAuth flow. No key goes on the command line.",
        "zh-CN": "登录将走客户端自带的 OAuth 流程，命令行中不出现任何密钥。",
      },
    },
    codex: {
      status,
      transport: "streamable-http",
      auth: "bearer-env",
      format: "toml",
      target: same("~/.codex/config.toml"),
      code: same(
        [
          `[mcp_servers.${name}]`,
          `url = "${url}"`,
          `bearer_token_env_var = "${WANMO_MCP_TOKEN_ENV}"`,
        ].join("\n"),
      ),
      note: {
        en: `The file names the variable only. Export ${WANMO_MCP_TOKEN_ENV} in your shell, never write the token here.`,
        "zh-CN": `文件中只写变量名。在 shell 中导出 ${WANMO_MCP_TOKEN_ENV}，不要把令牌写进文件。`,
      },
    },
    cursor: {
      status,
      transport: "streamable-http",
      auth: "bearer-env",
      format: "json",
      target: same("~/.cursor/mcp.json"),
      code: same(
        JSON.stringify(
          {
            mcpServers: {
              [name]: {
                url,
                headers: {
                  Authorization: `Bearer \${env:${WANMO_MCP_TOKEN_ENV}}`,
                },
              },
            },
          },
          null,
          2,
        ),
      ),
      note: {
        en: `Cursor reads \${env:${WANMO_MCP_TOKEN_ENV}} from your environment. The file holds no token.`,
        "zh-CN": `Cursor 从环境变量读取 \${env:${WANMO_MCP_TOKEN_ENV}}，文件中不含令牌。`,
      },
    },
    claude: {
      status,
      transport: "streamable-http",
      auth: "oauth",
      format: "fields",
      target: {
        en: "Settings > Connectors > Add custom connector",
        "zh-CN": "设置 > 连接器 > 添加自定义连接器",
      },
      code: {
        en: `Name: Wanmo\nRemote MCP server URL: ${url}\nAuthentication: OAuth (sign in to Wanmo when asked)`,
        "zh-CN": `名称：Wanmo\n远程 MCP 服务地址：${url}\n认证：OAuth（按提示登录 Wanmo）`,
      },
      note: {
        en: "Claude on the web and desktop takes a remote connector. This is not the Claude Code command.",
        "zh-CN":
          "Claude 网页版与桌面版使用远程连接器，与 Claude Code 的命令不同。",
      },
    },
    chatgpt: {
      status,
      transport: "streamable-http",
      auth: "oauth",
      format: "fields",
      target: {
        en: "Developer mode > Create connector",
        "zh-CN": "开发者模式 > 创建连接器",
      },
      code: {
        en: `Name: Wanmo\nMCP server URL: ${url}\nAuthentication: OAuth`,
        "zh-CN": `名称：Wanmo\nMCP 服务地址：${url}\n认证：OAuth`,
      },
      note: {
        en: "ChatGPT connects to a public HTTPS endpoint only: no npx config applies. Your plan or workspace admin may restrict custom connectors.",
        "zh-CN":
          "ChatGPT 只连接公网 HTTPS 端点，不适用 npx 配置。你的套餐或工作区管理员可能限制自定义连接器。",
      },
    },
    dsh: {
      status,
      transport: "streamable-http",
      auth: "oauth",
      format: "prompt",
      target: { en: "Paste into DSH", "zh-CN": "粘贴到 DSH" },
      code: {
        en: `Register the Wanmo MCP server for the scope I name, following the MCP subsystem documentation of the DeepSeek Harness version installed here. Check the config definition of @deepseek-ai/dsh-mcp-client first, then use the remote address ${url}. Read any key from local credentials only and never ask me to paste one into chat. Verify with list_models, then report the config location you wrote and how to remove it. If this version cannot register a remote MCP server, say so and stop.`,
        "zh-CN": `请依据当前安装的 DeepSeek Harness 版本的官方 MCP 子系统文档，为我指定的作用域登记 Wanmo MCP 服务。先检查 @deepseek-ai/dsh-mcp-client 的配置定义，再使用远程地址 ${url}。密钥只从本地凭证读取，不要让我把密钥贴进聊天。用 list_models 验证后，报告实际写入的配置位置与卸载方法。若当前版本无法登记远程 MCP 服务，请说明原因并停止。`,
      },
      note: {
        en: "A prompt, not a config: DSH's exact format is not pinned here yet, and Cursor's JSON must not be reused for it.",
        "zh-CN":
          "这是提示词而非配置：DSH 的精确格式尚未在此锁定，不能照搬 Cursor 的 JSON。",
      },
    },
    workbuddy: {
      status,
      transport: "streamable-http",
      auth: "oauth",
      format: "json",
      target: {
        en: "Connector package: mcp.json",
        "zh-CN": "Connector 包：mcp.json",
      },
      code: same(
        JSON.stringify(
          { mcpServers: { [name]: { type: "streamableHttp", url } } },
          null,
          2,
        ),
      ),
      note: {
        en: "Developer connector path. It is not listed in the WorkBuddy marketplace.",
        "zh-CN": "开发者接入路径，尚未在 WorkBuddy 市场上架。",
      },
    },
  };
  return WANMO_CLIENTS.map((client) => ({ ...client, ...byId[client.id] }));
}

/**
 * The planned local stdio shape. The package is not on npm, so this block
 * is shown without a copy button until `package.published` turns true.
 */
export function buildWanmoStdioTemplate(): string {
  const { name, plannedVersion } = WANMO_OFFICIAL_MCP.package;
  return JSON.stringify(
    {
      mcpServers: {
        [WANMO_MCP_SLUG]: {
          command: "npx",
          args: ["-y", `${name}@${plannedVersion}`],
        },
      },
    },
    null,
    2,
  );
}

/** `${apiUrl}/v1`, the OpenAI-compatible base the fallback calls. */
export function wanmoRestBase(apiUrl: string): string {
  return `${apiUrl.replace(/\/+$/, "")}/v1`;
}

const REST_COMMENTS: Record<
  McpLocale,
  { list: string; generate: string; pick: string }
> = {
  en: {
    list: "1. Read-only: the models this key can call. Costs nothing.",
    generate: "2. One image. This call spends balance.",
    pick: "Replace MODEL_ID with an image model id from step 1.",
  },
  "zh-CN": {
    list: "1. 只读：这个 Key 可调用的模型，不产生费用。",
    generate: "2. 生成一张图。这次调用会消耗额度。",
    pick: "把 MODEL_ID 换成第 1 步返回的图像模型 ID。",
  },
};

/**
 * cURL and TypeScript against the REST API. It works today with a key from
 * the Tokens page: step 1 is free, step 2 is one paid image call with the
 * model id the reader picked from step 1. No model id or price is typed in.
 */
export function buildWanmoRestFallback(
  origins: Pick<WanmoConfigOrigins, "apiUrl">,
  locale: McpLocale,
): WanmoRestSnippet[] {
  const base = wanmoRestBase(origins.apiUrl);
  const words = REST_COMMENTS[locale];
  const prompt =
    "A white ceramic mug on a plain white background, soft natural shadow";
  const curl = [
    `# ${words.list}`,
    `curl ${base}/models \\`,
    `  -H "Authorization: Bearer $${WANMO_KEY_ENV}"`,
    "",
    `# ${words.generate}`,
    `# ${words.pick}`,
    `curl ${base}/images/generations \\`,
    `  -H "Authorization: Bearer $${WANMO_KEY_ENV}" \\`,
    `  -H "Content-Type: application/json" \\`,
    `  -d '${JSON.stringify({ model: "MODEL_ID", prompt })}'`,
  ].join("\n");
  const typescript = [
    `const base = "${base}";`,
    `const headers = {`,
    `  Authorization: \`Bearer \${process.env.${WANMO_KEY_ENV}}\`,`,
    `  "Content-Type": "application/json",`,
    `};`,
    "",
    `// ${words.list}`,
    `const models = await fetch(\`\${base}/models\`, { headers }).then((res) =>`,
    `  res.json(),`,
    `);`,
    `console.log(models.data.map((model: { id: string }) => model.id));`,
    "",
    `// ${words.generate}`,
    `// ${words.pick}`,
    `const image = await fetch(\`\${base}/images/generations\`, {`,
    `  method: "POST",`,
    `  headers,`,
    `  body: JSON.stringify({ model: "MODEL_ID", prompt: "${prompt}" }),`,
    `}).then((res) => res.json());`,
    `console.log(image);`,
  ].join("\n");
  return [
    { id: "curl", label: "cURL", icon: "terminal", code: curl },
    { id: "typescript", label: "TypeScript", icon: "code", code: typescript },
  ];
}
