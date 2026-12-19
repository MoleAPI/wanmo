import { buildMcpServerCard } from "@/lib/config/mcp-server-card";
import { resolveSiteOriginFromHeaders } from "@/lib/config/request-origin";
import { WEBMCP_TOOLS } from "@/lib/config/webmcp-tools";
import { describe, expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import { createTranslator } from "next-intl";
import { existsSync } from "node:fs";
import { join } from "node:path";
import en from "../../../public/i18n/en.json";
import { mcpDiscoveryLines } from "./discovery";
import {
  buildWanmoClientConfigs,
  buildWanmoRestFallback,
  buildWanmoStdioTemplate,
  WANMO_CLIENT_IDS,
  WANMO_CLIENTS,
  WANMO_KEY_ENV,
  WANMO_MCP_TOKEN_ENV,
  wanmoMcpEndpoint,
  wanmoRestBase,
  wanmoServerCardUrl,
} from "./mcp-config";
import {
  filterMcpServers,
  hasMcpFilterParams,
  MCP_QUERY_MAX,
  normalizeMcpQuery,
  parseMcpFilters,
} from "./mcp-filter";
import {
  getMcpServer,
  MCP_CATEGORIES,
  MCP_CATEGORY_IDS,
  MCP_INTEGRATION_LEVEL_IDS,
  MCP_INTEGRATION_LEVELS,
  MCP_INTEGRATION_META,
  MCP_LICENSE_IDS,
  MCP_LICENSES,
  MCP_PERMISSION_META,
  MCP_PERMISSIONS,
  MCP_RUNTIME_LOCATIONS,
  MCP_SERVERS,
  MCP_SLUGS,
  MCP_TRANSPORTS,
  MCP_VERIFIED_AT,
  mcpSourceUrl,
  relatedMcpServers,
  WANMO_MCP_SLUG,
  WANMO_MCP_TOOL_NAMES,
  WANMO_OFFICIAL_MCP,
} from "./mcp-registry";
import {
  buildMcpDetailSchemas,
  buildMcpListSchemas,
  buildWanmoMcpSchemas,
  mcpDetailMetadata,
  mcpListMetadata,
  WANMO_MCP_STEPS,
  wanmoMcpMetadata,
} from "./mcp-seo";
import { getSkill, LIVE_MCP_SLUGS, SKILLS } from "./skills-registry";

const ROOT = join(import.meta.dir, "../../..");
const LOCALES = ["en", "zh-CN"] as const;
const ORIGINS = {
  siteOrigin: "https://wanmo.ai",
  apiUrl: "https://api.wanmo.ai",
};

// What a real credential looks like. A placeholder (<YOUR_...>, $VAR,
// ${env:VAR}) matches none of these.
const SECRET_SHAPES = [
  /\bsk-[A-Za-z0-9_-]{8,}/,
  /\bgh[pousr]_[A-Za-z0-9]{20,}/,
  /\bgithub_pat_[A-Za-z0-9_]{20,}/,
  /\bBSA[A-Za-z0-9_-]{20,}/,
  /\bctx7sk-[A-Za-z0-9-]{8,}/,
  /\bxox[abp]-[A-Za-z0-9-]{10,}/,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/,
  /Bearer\s+(?![<$])[A-Za-z0-9._-]{16,}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
];
const CJK = /[一-鿿]/;
const ZH_CLICHE =
  /完美适配|赋能|一站式|无缝|极致|全方位|革命性|颠覆|重新定义|口头承诺|零错误|助力|打造|全链路|生产级|企业级|轻松|只需/;
const EN_CLICHE =
  /seamless|empower|unlock|supercharge|cutting-edge|next-gen|revolution|effortless|world-class|game.chang|leverage|elevate|robust/i;
const POPULARITY =
  /★|⭐|\bstars?\b|\bdownloads?\b|\brating|\breviews?\b|星标|下载量|评分/i;

type Robots = { index: boolean; follow: boolean };
const robotsOf = (meta: { robots?: unknown }) => meta.robots as Robots;

function everyText(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(everyText);
  if (value && typeof value === "object")
    return Object.values(value).flatMap(everyText);
  return [];
}

// ---------------------------------------------------------------------------

describe("third-party MCP registry", () => {
  test("twelve servers, unique kebab-case slugs, none named wanmo", () => {
    expect(MCP_SERVERS).toHaveLength(12);
    expect(new Set(MCP_SLUGS).size).toBe(12);
    for (const slug of MCP_SLUGS)
      expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    // /mcp/wanmo is a static route: a registry slug must never shadow it.
    expect(MCP_SLUGS).not.toContain(WANMO_MCP_SLUG);
    expect(getMcpServer(WANMO_MCP_SLUG)).toBeUndefined();
    expect(getMcpServer("nope")).toBeUndefined();
    expect(getMcpServer("filesystem")?.title).toBe("Filesystem");
  });

  test("every enum-like field holds a value of its union", () => {
    for (const server of MCP_SERVERS) {
      expect(Value.Check(MCP_CATEGORY_IDS, server.category)).toBe(true);
      expect(Value.Check(MCP_LICENSES, server.license.spdx)).toBe(true);
      expect(Value.Check(MCP_RUNTIME_LOCATIONS, server.runtimeLocation)).toBe(
        true,
      );
      expect(Value.Check(MCP_INTEGRATION_LEVELS, server.integrationLevel)).toBe(
        true,
      );
      expect(server.transports.length).toBeGreaterThan(0);
      expect(new Set(server.transports).size).toBe(server.transports.length);
      for (const transport of server.transports)
        expect(Value.Check(MCP_TRANSPORTS, transport)).toBe(true);
      expect(server.permissions.length).toBeGreaterThan(0);
      expect(new Set(server.permissions).size).toBe(server.permissions.length);
      for (const permission of server.permissions) {
        expect(Value.Check(MCP_PERMISSIONS, permission)).toBe(true);
        expect(MCP_PERMISSION_META[permission].label.en).toBeTruthy();
      }
      // "none" stands alone: it cannot sit next to a real permission.
      if (server.permissions.includes("none"))
        expect(server.permissions).toEqual(["none"]);
    }
    // Every category is used, so no filter pill is an empty promise.
    for (const category of MCP_CATEGORIES)
      expect(
        MCP_SERVERS.some((server) => server.category === category.id),
      ).toBe(true);
  });

  test("SPDX licence, pinned to a commit in the entry's own repository", () => {
    expect([...MCP_LICENSE_IDS]).toEqual([
      "MIT",
      "Apache-2.0",
      "Apache-2.0 AND MIT",
    ]);
    for (const server of MCP_SERVERS) {
      expect(server.sourceRepo).toMatch(
        /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/,
      );
      expect(server.pinnedRef).toMatch(/^[0-9a-f]{40}$/);
      expect(server.license.url).toStartWith(
        `${server.sourceRepo}/blob/${server.pinnedRef}/`,
      );
      expect(server.sourcePath).not.toMatch(/^\/|\.\.|\s/);
      expect(mcpSourceUrl(server)).toStartWith(
        `${server.sourceRepo}/tree/${server.pinnedRef}`,
      );
      expect(server.maintainer.name).toBeTruthy();
      expect(server.maintainer.url).toMatch(
        /^https:\/\/github\.com\/[A-Za-z0-9_.-]+$/,
      );
      // The maintainer is the owner of the repository it is credited for.
      expect(server.sourceRepo).toStartWith(`${server.maintainer.url}/`);
      expect(server.verifiedAt).toBe(MCP_VERIFIED_AT);
    }
    expect(MCP_VERIFIED_AT).toBe("2026-11-30");
  });

  test("integration level is explicit and nothing is a fake `direct`", () => {
    const levels = MCP_SERVERS.map((server) => server.integrationLevel);
    // No entry has a recorded test against the Wanmo API, so none is direct.
    expect(levels.filter((level) => level === "direct")).toEqual([]);
    expect(levels.filter((level) => level === "companion").length).toBe(10);
    expect(levels.filter((level) => level === "unsupported").length).toBe(2);
    expect([...MCP_INTEGRATION_LEVEL_IDS]).toEqual([
      "direct",
      "companion",
      "unsupported",
    ]);
    for (const level of MCP_INTEGRATION_LEVEL_IDS)
      for (const locale of LOCALES)
        expect(MCP_INTEGRATION_META[level].body[locale].length).toBeGreaterThan(
          20,
        );
  });

  test("no third-party entry is official to Wanmo, in data or in words", () => {
    for (const server of MCP_SERVERS) {
      expect(server.wanmoOfficial).toBe(false);
      expect(server.maintainer.name).not.toMatch(/wanmo/i);
      expect(server.sourceRepo).not.toMatch(/wanmo/i);
      expect(server.title).not.toMatch(/wanmo|official|官方/i);
      for (const locale of LOCALES)
        expect(server.summary[locale]).not.toMatch(
          /wanmo official|wanmo 官方|official wanmo/i,
        );
    }
  });

  test("config templates: valid JSON, a pinned version, placeholders only", () => {
    for (const server of MCP_SERVERS) {
      const { code, format } = server.configTemplate;
      expect(format).toBe("json");
      const parsed = JSON.parse(code) as {
        mcpServers: Record<
          string,
          {
            command?: string;
            args?: string[];
            env?: Record<string, string>;
            url?: string;
            headers?: Record<string, string>;
          }
        >;
      };
      const entries = Object.entries(parsed.mcpServers);
      expect(entries).toHaveLength(1);
      const [name, config] = entries[0];
      expect(name).toBe(server.slug);

      // No raw secret, and no Wanmo credential in a third-party config.
      for (const shape of SECRET_SHAPES) expect(code).not.toMatch(shape);
      expect(code).not.toMatch(/wanmo/i);
      expect(code).not.toContain(WANMO_KEY_ENV);
      expect(code).not.toContain(WANMO_MCP_TOKEN_ENV);
      // Never an unpinned tag.
      expect(code).not.toMatch(/@latest|:latest/);
      // Every env value and auth header is an explicit <PLACEHOLDER> or a path.
      for (const value of Object.values(config.env ?? {}))
        expect(value).toMatch(/<[A-Z_]+>|^\/ABSOLUTE\/PATH\//);
      for (const value of Object.values(config.headers ?? {}))
        expect(value).toMatch(/<[A-Z0-9_]+>/);

      if (config.command) {
        expect(["npx", "uvx"]).toContain(config.command);
        // A local package is started at the exact version the entry names.
        expect(server.package).not.toBeNull();
        expect(server.package!.version).not.toMatch(/latest|\*|\^|~/);
        expect(config.args).toContain(
          `${server.package!.name}@${server.package!.version}`,
        );
        expect(server.transports).toContain("stdio");
        expect(server.runtimeLocation).toBe("local");
      } else {
        // A hosted endpoint: https, and declared as remote streamable HTTP.
        expect(config.url).toMatch(/^https:\/\//);
        expect(server.transports).toContain("streamable-http");
        expect(server.runtimeLocation).toBe("remote");
      }
      for (const locale of LOCALES)
        expect(server.configNote[locale].length).toBeGreaterThan(20);
    }
  });

  test("copy is written in both languages and carries no popularity claim", () => {
    for (const server of MCP_SERVERS) {
      for (const text of [server.summary, server.wanmoFit, server.configNote]) {
        expect(CJK.test(text.en)).toBe(false);
        expect(CJK.test(text["zh-CN"])).toBe(true);
        expect(text.en).not.toMatch(EN_CLICHE);
        expect(text["zh-CN"]).not.toMatch(ZH_CLICHE);
        for (const locale of LOCALES)
          expect(text[locale]).not.toMatch(POPULARITY);
      }
      expect(server.summary.en.length).toBeGreaterThanOrEqual(60);
      expect(server.summary.en.length).toBeLessThanOrEqual(240);
      expect(server.summary["zh-CN"].length).toBeGreaterThanOrEqual(30);
      // No star, download or rating field exists on an entry.
      expect(Object.keys(server).join(",")).not.toMatch(
        /star|download|rating|review|popular|rank/i,
      );
    }
  });

  test("related skills exist, and related servers share the category", () => {
    for (const server of MCP_SERVERS) {
      for (const slug of server.relatedSkillSlugs)
        expect([server.slug, slug, getSkill(slug) !== undefined]).toEqual([
          server.slug,
          slug,
          true,
        ]);
      for (const other of relatedMcpServers(server)) {
        expect(other.category).toBe(server.category);
        expect(other.slug).not.toBe(server.slug);
      }
    }
  });

  test("a skill's related MCP slug resolves to a page that exists", () => {
    expect(LIVE_MCP_SLUGS).toEqual([WANMO_MCP_SLUG, ...MCP_SLUGS]);
    const linked = SKILLS.flatMap((skill) => skill.relatedMcpSlugs);
    expect(linked.length).toBeGreaterThan(0);
    for (const slug of linked)
      expect(slug === WANMO_MCP_SLUG || getMcpServer(slug) !== undefined).toBe(
        true,
      );
  });
});

// ---------------------------------------------------------------------------

describe("Wanmo official MCP: an honest preview", () => {
  const mcp = WANMO_OFFICIAL_MCP;

  test("it is a preview: no live endpoint and no published package", () => {
    expect(mcp.slug).toBe("wanmo");
    expect(mcp.status).toBe("preview");
    expect(mcp.remote.live).toBe(false);
    expect(mcp.package).toEqual({
      registry: "npm",
      name: "@wanmo/mcp-server",
      plannedVersion: "0.1.0",
      published: false,
    });
    for (const locale of LOCALES)
      expect(mcp.summary[locale].length).toBeGreaterThan(30);
  });

  test("seven tools: five read-only, two that spend", () => {
    expect(WANMO_MCP_TOOL_NAMES).toEqual([
      "list_models",
      "get_model_prices",
      "get_balance",
      "quote_generation",
      "generate_image",
      "generate_video",
      "job_status",
    ]);
    for (const tool of mcp.tools) {
      // The hint and the access class can never disagree.
      expect(tool.readOnlyHint).toBe(tool.access === "read-only");
      expect(["read-only", "paid-write"]).toContain(tool.access);
      for (const locale of LOCALES) {
        expect(tool.description[locale].length).toBeGreaterThan(10);
        expect(tool.guard[locale].length).toBeGreaterThan(3);
      }
      expect(CJK.test(tool.description.en)).toBe(false);
      expect(CJK.test(tool.description["zh-CN"])).toBe(true);
    }
    const paid = mcp.tools.filter((tool) => tool.access === "paid-write");
    expect(paid.map((tool) => tool.name)).toEqual([
      "generate_image",
      "generate_video",
    ]);
    for (const tool of paid) {
      expect(tool.readOnlyHint).toBe(false);
      // A paid tool reaches an external provider and says it spends.
      expect(tool.openWorldHint).toBe(true);
      expect(tool.description.en).toContain("Spends Wanmo balance");
      expect(tool.description["zh-CN"]).toContain("消耗 Wanmo 额度");
      expect(tool.inputs).toContain("quote_id");
      expect(tool.inputs).toContain("idempotency_key");
      expect(tool.guard.en).toMatch(/quote_id|Same checks/);
    }
    for (const tool of mcp.tools.filter(
      (tool) => tool.access === "read-only",
    )) {
      expect(tool.openWorldHint).toBe(false);
      expect(tool.inputs).not.toContain("idempotency_key");
    }
  });

  test("four guardrails: quote binding, budget, idempotency, no silent retry", () => {
    expect(mcp.guardrails.map((guard) => guard.id)).toEqual([
      "quote-binding",
      "budget-caps",
      "idempotency",
      "no-silent-retry",
    ]);
  });

  test("six scenarios with a safe prompt and a cover that exists on disk", () => {
    expect(mcp.scenarios.map((scenario) => scenario.id)).toEqual([
      "ecommerce-white-bg",
      "product-scene-swap",
      "poster-typography",
      "short-video-storyboard",
      "live-model-pricing",
      "balance-job-status",
    ]);
    for (const scenario of mcp.scenarios) {
      expect(scenario.tags.length).toBeLessThanOrEqual(3);
      if (scenario.preview) {
        for (const file of [scenario.preview.avif, scenario.preview.webp]) {
          expect(file).toStartWith("/images/models/");
          expect([file, existsSync(join(ROOT, "public", file))]).toEqual([
            file,
            true,
          ]);
        }
      }
      for (const locale of LOCALES) {
        const prompt = scenario.prompt[locale];
        expect(prompt).toContain("Wanmo MCP");
        // No key, no price, no host: nothing private rides in a prompt.
        for (const shape of SECRET_SHAPES) expect(prompt).not.toMatch(shape);
        expect(prompt).not.toMatch(/https?:\/\//);
        expect(prompt).not.toMatch(/[$¥￥]\s?\d/);
        if (scenario.spends) {
          // A paid task stops at the quote and never retries on its own.
          expect(prompt).toContain("quote_generation");
          expect(prompt).toMatch(/wait for my approval|等我确认/);
          expect(prompt).toMatch(/do not switch to another model|不要换模型/);
        } else {
          expect(prompt).toMatch(/read-only|只读/);
          expect(prompt).toMatch(
            /do not call generate_image or generate_video|不要调用 generate_image 或 generate_video/,
          );
        }
      }
    }
    expect(mcp.scenarios.filter((scenario) => !scenario.spends)).toHaveLength(
      2,
    );
  });

  test("the nine error codes, each with a cause and a fix", () => {
    expect(mcp.errors.map((error) => error.code)).toEqual([
      "PERMISSION_DENIED",
      "BUDGET_EXCEEDED",
      "QUOTE_EXPIRED",
      "QUOTE_MISMATCH",
      "MODEL_UNAVAILABLE",
      "RATE_LIMITED",
      "SUBMISSION_UNKNOWN",
      "UPSTREAM_FAILED",
      "JOB_NOT_FOUND",
    ]);
    for (const error of mcp.errors)
      for (const locale of LOCALES) {
        expect(error.cause[locale].length).toBeGreaterThan(5);
        expect(error.fix[locale].length).toBeGreaterThan(5);
      }
    // The one that double-charges when handled wrong.
    const unknown = mcp.errors.find(
      (error) => error.code === "SUBMISSION_UNKNOWN",
    )!;
    expect(unknown.fix.en).toContain("SAME idempotency_key");
  });

  test("revocation says what works today and what is still planned", () => {
    expect(mcp.revocation.map((step) => step.available)).toEqual([
      "today",
      "today",
      "preview",
    ]);
    expect(mcp.revocation[0].text.en).toContain("Tokens page");
    expect(mcp.safety).toHaveLength(3);
  });

  test("official copy avoids the charter's cliches in both languages", () => {
    for (const text of everyText(mcp)) {
      expect(text).not.toMatch(EN_CLICHE);
      expect(text).not.toMatch(ZH_CLICHE);
    }
  });
});

// ---------------------------------------------------------------------------

describe("client config templates and the REST fallback", () => {
  const configs = buildWanmoClientConfigs(ORIGINS);

  test("seven clients, in order, every one a Preview", () => {
    expect(configs.map((config) => config.id)).toEqual([
      "claude-code",
      "codex",
      "cursor",
      "claude",
      "chatgpt",
      "dsh",
      "workbuddy",
    ]);
    expect(WANMO_CLIENTS).toHaveLength(7);
    for (const config of configs) {
      expect(Value.Check(WANMO_CLIENT_IDS, config.id)).toBe(true);
      // A client can never be ahead of the server's own stage.
      expect(config.status).toBe(WANMO_OFFICIAL_MCP.status);
      expect(config.status).toBe("preview");
      expect(config.transport).toBe("streamable-http");
      for (const locale of LOCALES) {
        expect(config.code[locale]).toContain("https://mcp.wanmo.ai/mcp");
        expect(config.note[locale].length).toBeGreaterThan(15);
        expect(config.target[locale].length).toBeGreaterThanOrEqual(2);
      }
    }
  });

  test("each template has the shape its client documents", () => {
    const by = Object.fromEntries(configs.map((config) => [config.id, config]));
    expect(by["claude-code"].code.en).toBe(
      "claude mcp add --transport http wanmo --scope user https://mcp.wanmo.ai/mcp",
    );
    expect(by.codex.code.en).toBe(
      [
        "[mcp_servers.wanmo]",
        'url = "https://mcp.wanmo.ai/mcp"',
        'bearer_token_env_var = "WANMO_MCP_TOKEN"',
      ].join("\n"),
    );
    expect(JSON.parse(by.cursor.code.en)).toEqual({
      mcpServers: {
        wanmo: {
          url: "https://mcp.wanmo.ai/mcp",
          headers: { Authorization: "Bearer ${env:WANMO_MCP_TOKEN}" },
        },
      },
    });
    expect(JSON.parse(by.workbuddy.code.en)).toEqual({
      mcpServers: {
        wanmo: { type: "streamableHttp", url: "https://mcp.wanmo.ai/mcp" },
      },
    });
    // ChatGPT is remote only: an npx line would be a config it cannot use.
    expect(by.chatgpt.code.en).not.toMatch(/npx|command/);
    expect(by.chatgpt.format).toBe("fields");
    expect(by.claude.format).toBe("fields");
    // DSH gets a prompt, never Cursor's JSON under another name.
    expect(by.dsh.format).toBe("prompt");
    expect(by.dsh.code.en).not.toContain("mcpServers");
    expect(by.dsh.code.en).toContain("list_models");
    expect(by.dsh.code["zh-CN"]).toMatch(CJK);
  });

  test("no template holds a secret: a key is only ever named by its variable", () => {
    const all = [
      ...configs.flatMap((config) => [config.code.en, config.code["zh-CN"]]),
      buildWanmoStdioTemplate(),
      ...LOCALES.flatMap((locale) =>
        buildWanmoRestFallback(ORIGINS, locale).map((snippet) => snippet.code),
      ),
    ];
    for (const text of all)
      for (const shape of SECRET_SHAPES) expect(text).not.toMatch(shape);
    expect(WANMO_KEY_ENV).toBe("WANMO_API_KEY");
    expect(WANMO_MCP_TOKEN_ENV).toBe("WANMO_MCP_TOKEN");
    // The planned stdio shape pins a version and puts no key in the file.
    const stdio = JSON.parse(buildWanmoStdioTemplate());
    expect(stdio).toEqual({
      mcpServers: {
        wanmo: { command: "npx", args: ["-y", "@wanmo/mcp-server@0.1.0"] },
      },
    });
  });

  test("the endpoint follows the site's apex, the server card the request host", () => {
    expect(wanmoMcpEndpoint("https://wanmo.ai")).toBe(
      "https://mcp.wanmo.ai/mcp",
    );
    expect(wanmoMcpEndpoint("https://staging.example.com")).toBe(
      "https://mcp.example.com/mcp",
    );
    expect(wanmoMcpEndpoint("https://example.org")).toBe(
      "https://mcp.example.org/mcp",
    );
    // A local origin has no mcp subdomain: fall back to the configured site.
    expect(wanmoMcpEndpoint("http://localhost:3000", "https://wanmo.ai")).toBe(
      "https://mcp.wanmo.ai/mcp",
    );
    expect(wanmoServerCardUrl("https://staging.example.com")).toBe(
      "https://staging.example.com/.well-known/mcp/server-card.json",
    );
    expect(wanmoServerCardUrl("https://wanmo.ai/")).toBe(
      "https://wanmo.ai/.well-known/mcp/server-card.json",
    );
    const other = buildWanmoClientConfigs({
      siteOrigin: "https://example.org",
      apiUrl: "https://api.example.org",
    });
    for (const config of other) {
      expect(config.code.en).toContain("https://mcp.example.org/mcp");
      expect(config.code.en).not.toContain("wanmo.ai");
    }
  });

  test("the REST fallback works today: /v1, a free read first, the key by name", () => {
    expect(wanmoRestBase("https://api.wanmo.ai/")).toBe(
      "https://api.wanmo.ai/v1",
    );
    for (const locale of LOCALES) {
      const [curl, typescript] = buildWanmoRestFallback(ORIGINS, locale);
      expect(curl.id).toBe("curl");
      expect(typescript.id).toBe("typescript");
      // Step 1 is the read-only models call, before anything that spends.
      expect(curl.code).toContain("curl https://api.wanmo.ai/v1/models");
      expect(curl.code.indexOf("/v1/models")).toBeLessThan(
        curl.code.indexOf("/v1/images/generations"),
      );
      expect(curl.code).toContain('-H "Authorization: Bearer $WANMO_API_KEY"');
      expect(typescript.code).toContain(
        'const base = "https://api.wanmo.ai/v1"',
      );
      expect(typescript.code).toContain("process.env.WANMO_API_KEY");
      for (const snippet of [curl, typescript]) {
        // No model id and no price typed in: the reader picks from step 1.
        expect(snippet.code).toContain("MODEL_ID");
        expect(snippet.code).not.toMatch(/[$¥￥]\s?\d/);
        // It is plain REST, never the unopened MCP endpoint.
        expect(snippet.code).not.toContain("mcp.wanmo.ai");
      }
    }
    expect(buildWanmoRestFallback(ORIGINS, "zh-CN")[0].code).toMatch(CJK);
    const other = buildWanmoRestFallback(
      { apiUrl: "https://api.example.org" },
      "en",
    );
    expect(other[0].code).toContain("https://api.example.org/v1/models");
  });
});

// ---------------------------------------------------------------------------

describe("/.well-known/mcp/server-card.json", () => {
  const t = createTranslator({ locale: "en", messages: en });
  const card = (headers: Record<string, string>) =>
    buildMcpServerCard(t, resolveSiteOriginFromHeaders(new Headers(headers)));

  test("the card names the host the request was made to", () => {
    const prod = card({ host: "wanmo.ai" });
    expect(prod.serverInfo.homepage).toBe("https://wanmo.ai");
    expect(prod.transport.webmcp.homepage).toBe("https://wanmo.ai");
    expect(prod.serverInfo.documentation).toBe("https://wanmo.ai/en/mcp/wanmo");

    // A staging subdomain of the configured site's apex.
    const staging = buildMcpServerCard(
      t,
      resolveSiteOriginFromHeaders(
        new Headers({ host: "staging.example.com" }),
        "https://example.com",
      ),
    );
    expect(staging.serverInfo.homepage).toBe("https://staging.example.com");
    expect(staging.transport.webmcp.homepage).toBe("https://staging.example.com");
    expect(staging.serverInfo.documentation).toBe(
      "https://staging.example.com/en/mcp/wanmo",
    );
  });

  test("a foreign or malformed host falls back to the configured site", () => {
    for (const host of ["evil.example", "wanmo.ai.evil.example", "a b", ""]) {
      const body = JSON.stringify(card({ host }));
      expect(body).toContain("https://wanmo.ai");
      expect(body).not.toContain("evil");
    }
    // Host is the cache key, so it wins over a forwarded value.
    expect(
      card({ host: "wanmo.ai", "x-forwarded-host": "staging.example.com" }).serverInfo
        .homepage,
    ).toBe("https://wanmo.ai");
  });

  test("the WebMCP tools are intact and no unopened endpoint is advertised", () => {
    const body = card({ host: "wanmo.ai" });
    expect(body.transport.type).toBe("webmcp");
    expect(body.tools.map((tool) => tool.name)).toEqual(
      WEBMCP_TOOLS.map((tool) => tool.name),
    );
    expect(body.tools.length).toBeGreaterThan(0);
    for (const [index, tool] of body.tools.entries()) {
      expect(tool.inputSchema).toEqual(WEBMCP_TOOLS[index].inputSchema);
      expect(tool.annotations.readOnlyHint).toBe(WEBMCP_TOOLS[index].readOnly);
      expect(tool.description.length).toBeGreaterThan(10);
    }
    // The remote server is a preview: its endpoint is not in the card.
    expect(JSON.stringify(body)).not.toContain("mcp.wanmo.ai");
  });
});

// ---------------------------------------------------------------------------

describe("directory filters", () => {
  test("query is trimmed, lower-cased and cut at the limit", () => {
    expect(normalizeMcpQuery("  PlayWright ")).toBe("playwright");
    expect(normalizeMcpQuery(42)).toBe("");
    expect(normalizeMcpQuery("x".repeat(500))).toHaveLength(MCP_QUERY_MAX);
  });

  test("a value outside its allowlist filters nothing", () => {
    expect(
      parseMcpFilters({
        q: " Git ",
        category: "nope",
        transport: "legacy-sse",
        level: "official",
      }),
    ).toEqual({
      q: "git",
      category: undefined,
      transport: undefined,
      level: undefined,
    });
    expect(parseMcpFilters({ category: ["a", "b"] }).category).toBeUndefined();
    expect(
      parseMcpFilters({
        category: "browser-web",
        transport: "stdio",
        level: "companion",
      }),
    ).toEqual({
      q: undefined,
      category: "browser-web",
      transport: "stdio",
      level: "companion",
    });
  });

  test("any filter parameter marks the URL as filtered, valid or not", () => {
    expect(hasMcpFilterParams({})).toBe(false);
    expect(hasMcpFilterParams({ utm_source: "x" })).toBe(false);
    for (const name of ["q", "category", "transport", "level"])
      expect(hasMcpFilterParams({ [name]: "" })).toBe(true);
  });

  test("filters intersect and the query ranks name before summary", () => {
    expect(filterMcpServers(MCP_SERVERS)).toHaveLength(12);
    expect(
      filterMcpServers(MCP_SERVERS, { category: "browser-web" }).map(
        (server) => server.slug,
      ),
    ).toEqual(["fetch", "playwright", "chrome-devtools"]);
    expect(
      filterMcpServers(MCP_SERVERS, { level: "unsupported" }).map(
        (server) => server.slug,
      ),
    ).toEqual(["brave-search", "context7"]);
    // Nothing is direct, so the filter is empty rather than padded.
    expect(filterMcpServers(MCP_SERVERS, { level: "direct" })).toEqual([]);
    const http = filterMcpServers(MCP_SERVERS, {
      transport: "streamable-http",
    });
    for (const server of http)
      expect(server.transports).toContain("streamable-http");
    expect(http.length).toBeGreaterThan(0);
    expect(http.length).toBeLessThan(12);
    expect(
      filterMcpServers(MCP_SERVERS, {
        category: "files-code",
        transport: "streamable-http",
      }).map((server) => server.slug),
    ).toEqual(["github"]);
    // "git" is an exact slug, a prefix of "github", and appears in summaries.
    const git = filterMcpServers(MCP_SERVERS, { q: "git" }).map(
      (server) => server.slug,
    );
    expect(git.slice(0, 2)).toEqual(["git", "github"]);
    expect(
      filterMcpServers(MCP_SERVERS, { q: "upstash" }).map(
        (server) => server.slug,
      ),
    ).toEqual(["context7"]);
    expect(
      filterMcpServers(MCP_SERVERS, { q: "知识图谱" }).map(
        (server) => server.slug,
      ),
    ).toEqual(["memory"]);
    expect(filterMcpServers(MCP_SERVERS, { q: "zzzz-no-such" })).toEqual([]);
  });
});

// ---------------------------------------------------------------------------

describe("metadata", () => {
  const text = { title: "MCP | Wanmo", description: "d", keywords: "a, b" };

  test("/mcp: en and zh-CN are indexed with a self canonical and hreflang", () => {
    for (const locale of LOCALES) {
      const meta = mcpListMetadata(locale, text, false);
      expect(robotsOf(meta)).toMatchObject({ index: true, follow: true });
      expect(meta.alternates?.canonical).toBe(`/${locale}/mcp`);
      expect(Object.keys(meta.alternates?.languages ?? {}).sort()).toEqual([
        "en",
        "x-default",
        "zh-CN",
      ]);
    }
  });

  test("/mcp: a filtered URL is noindex, follow, canonical to the clean list", () => {
    for (const locale of LOCALES) {
      const meta = mcpListMetadata(locale, text, true);
      expect(robotsOf(meta)).toMatchObject({ index: false, follow: true });
      expect(meta.alternates?.canonical).toBe(`/${locale}/mcp`);
      expect(String(meta.alternates?.canonical)).not.toContain("?");
    }
  });

  test("the other sixteen locales are noindex on all three routes", () => {
    for (const locale of ["de", "ja", "fr", "ar"] as const) {
      expect(robotsOf(mcpListMetadata(locale, text, false)).index).toBe(false);
      expect(robotsOf(wanmoMcpMetadata(locale, text)).index).toBe(false);
      expect(
        robotsOf(mcpDetailMetadata(locale, MCP_SERVERS[0], text)).index,
      ).toBe(false);
    }
  });

  test("/mcp/wanmo and /mcp/[slug]: self canonical, summary as description", () => {
    for (const locale of LOCALES) {
      const wanmo = wanmoMcpMetadata(locale, text);
      expect(robotsOf(wanmo)).toMatchObject({ index: true, follow: true });
      expect(wanmo.alternates?.canonical).toBe(`/${locale}/mcp/wanmo`);
      for (const server of MCP_SERVERS) {
        const meta = mcpDetailMetadata(locale, server, text);
        expect(robotsOf(meta).index).toBe(true);
        expect(meta.alternates?.canonical).toBe(
          `/${locale}/mcp/${server.slug}`,
        );
        expect(meta.description).toBe(server.summary[locale]);
      }
    }
  });
});

// ---------------------------------------------------------------------------

describe("JSON-LD", () => {
  const crumbs = (locale: string) => ({
    homePath: `/${locale}`,
    homeName: "Home",
    listPath: `/${locale}/mcp`,
    listName: "MCP",
  });
  const FAKE =
    /aggregateRating|"review"|ratingValue|reviewCount|"offers"|"price"/;

  test("/mcp: CollectionPage + ItemList, the official server first", () => {
    for (const locale of LOCALES) {
      const { collection, breadcrumb } = buildMcpListSchemas({
        ...crumbs(locale),
        locale,
        name: "MCP",
        description: "d",
        wanmoPath: `/${locale}/mcp/wanmo`,
        servers: MCP_SERVERS,
        serverPath: (slug) => `/${locale}/mcp/${slug}`,
      });
      const body = JSON.stringify([collection, breadcrumb]);
      expect(collection["@type"]).toBe("CollectionPage");
      expect(breadcrumb["@type"]).toBe("BreadcrumbList");
      const list = collection.mainEntity as {
        "@type": string;
        numberOfItems: number;
        itemListElement: { position: number; name: string; url: string }[];
      };
      expect(list["@type"]).toBe("ItemList");
      expect(list.numberOfItems).toBe(13);
      expect(list.itemListElement[0]).toMatchObject({
        position: 1,
        name: "Wanmo MCP Server",
        url: `https://wanmo.ai/${locale}/mcp/wanmo`,
      });
      expect(list.itemListElement.slice(1).map((item) => item.url)).toEqual(
        MCP_SLUGS.map((slug) => `https://wanmo.ai/${locale}/mcp/${slug}`),
      );
      expect(body).not.toMatch(FAKE);
      expect(body).not.toContain("example.invalid");
      expect(body).not.toContain("?");
    }
  });

  test("/mcp/wanmo: SoftwareApplication + HowTo + BreadcrumbList, nothing invented", () => {
    for (const locale of LOCALES) {
      const steps = WANMO_MCP_STEPS.map((step, index) => ({
        name: `step ${index + 1} ${step.name}`,
        text: `text ${index + 1}`,
      }));
      const { software, howTo, breadcrumb } = buildWanmoMcpSchemas({
        ...crumbs(locale),
        locale,
        path: `/${locale}/mcp/wanmo`,
        pageName: "Wanmo MCP Server",
        howToName: "Connect",
        steps,
      });
      expect(software["@type"]).toBe("SoftwareApplication");
      expect(software).toMatchObject({
        "@id": `https://wanmo.ai/${locale}/mcp/wanmo#software`,
        name: "Wanmo MCP Server",
        url: `https://wanmo.ai/${locale}/mcp/wanmo`,
        applicationCategory: "DeveloperApplication",
        description: WANMO_OFFICIAL_MCP.summary[locale],
        releaseNotes: "Preview",
      });
      expect(howTo["@type"]).toBe("HowTo");
      expect(
        (howTo.step as { name: string; text: string }[]).map((step) => [
          step.name,
          step.text,
        ]),
      ).toEqual(steps.map((step) => [step.name, step.text]));
      expect(breadcrumb["@type"]).toBe("BreadcrumbList");
      expect(
        (breadcrumb.itemListElement as { name: string }[]).map(
          (item) => item.name,
        ),
      ).toEqual(["Home", "MCP", "Wanmo MCP Server"]);
      const body = JSON.stringify([software, howTo, breadcrumb]);
      // No rating, no review and no offer: none exists for a preview.
      expect(body).not.toMatch(FAKE);
      expect(body).not.toContain("example.invalid");
    }
    expect(WANMO_MCP_STEPS).toHaveLength(3);
  });

  test("/mcp/[slug]: the author is the maintainer, never Wanmo", () => {
    for (const locale of LOCALES)
      for (const server of MCP_SERVERS) {
        const { software, breadcrumb } = buildMcpDetailSchemas({
          ...crumbs(locale),
          locale,
          path: `/${locale}/mcp/${server.slug}`,
          server,
        });
        expect(software["@type"]).toBe("SoftwareApplication");
        expect(software).toMatchObject({
          name: server.title,
          url: `https://wanmo.ai/${locale}/mcp/${server.slug}`,
          description: server.summary[locale],
          license: server.license.url,
          isBasedOn: mcpSourceUrl(server),
          author: {
            "@type": "Organization",
            name: server.maintainer.name,
            url: server.maintainer.url,
          },
        });
        expect("publisher" in software).toBe(false);
        expect(breadcrumb["@type"]).toBe("BreadcrumbList");
        const body = JSON.stringify([software, breadcrumb]);
        expect(body).not.toMatch(FAKE);
        expect(body).not.toContain("example.invalid");
      }
  });
});

// ---------------------------------------------------------------------------

describe("llms.txt lines", () => {
  test("the official server is listed as a preview, the directory by count", () => {
    const page = (href: string) => `https://wanmo.ai/en${href}`;
    const [wanmo, directory] = mcpDiscoveryLines(page);
    expect(wanmo).toStartWith(
      "- [Wanmo MCP Server](https://wanmo.ai/en/mcp/wanmo): Preview, not connectable yet.",
    );
    for (const name of WANMO_MCP_TOOL_NAMES) expect(wanmo).toContain(name);
    expect(wanmo).toContain("7 planned tools");
    expect(wanmo).toContain("REST API");
    // The unopened endpoint is not handed to an agent as something to call.
    expect(wanmo).not.toContain("mcp.wanmo.ai");
    expect(directory).toStartWith(
      "- [MCP Server Directory](https://wanmo.ai/en/mcp): 12 third-party open-source MCP servers",
    );
    expect(directory).toContain("None is official to Wanmo");
  });
});
