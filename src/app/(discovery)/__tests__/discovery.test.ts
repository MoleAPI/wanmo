import { MODEL_PAGE_LOCALES } from "@/lib/seo/metadata";
import { DOCS_REGISTRY, SITEMAP_NAMES } from "@/i18n/registry";
import { env } from "@/lib/config/env";
import { DOMParser } from "@xmldom/xmldom";
import { afterEach, expect, test, spyOn, mock } from "bun:test";
import { GET as llms } from "../llms.txt/route";
import { GET as llmsFull } from "../llms-full.txt/route";
import { GET as robots } from "../robots.txt/route";
import { MCP_SLUGS } from "@/lib/ecosystem/mcp-registry";
import { SKILL_SLUGS } from "@/lib/ecosystem/skills-registry";
import { GET as sitemapIndex } from "../sitemap.xml/route";
import { GET as sitemap } from "../sitemaps/[name]/route";

const origin = "https://wanmo.ai";
const request = new Request(origin);
const xmlNs = "http://www.sitemaps.org/schemas/sitemap/0.9";
const xhtmlNs = "http://www.w3.org/1999/xhtml";
const parseXml = (value: string) =>
  new DOMParser({
    onError: (_level, message) => {
      throw new Error(message);
    },
  }).parseFromString(value, "application/xml");

const paid = {
  model_name: "gpt-6.1-sol",
  vendor: "OpenAI",
  online: true,
  is_free: false,
  is_fixed_price: false,
  release_ts: Date.UTC(2025, 0, 1),
  input_price: 9,
  output_price: 99,
  public_price: {
    tier: "default",
    ratio: 1,
    unit: "usd_per_million_tokens",
    rates: { input: 2, output: 8 },
    hidden_group: "internal",
    price_updated_at: "2025-02-03T00:00:00Z",
  },
};

const models = [
  paid,
  { ...paid, model_name: "gpt-6.1-sol:free", is_free: true },
  {
    ...paid,
    model_name: "claude-opus-5.5",
    vendor: "Anthropic",
    release_ts: 0,
  },
  {
    ...paid,
    model_name: "upcoming",
    release_ts: Date.now() + 86_400_000,
    online: false,
  },
  ...Array.from({ length: 21 }, (_, index) => ({
    ...paid,
    model_name: `public-model-${index}`,
    release_ts: Date.UTC(2025, 1, index + 1),
  })),
];

function mockCatalog(
  catalog: unknown[] = models,
  counts?: { free: number; paid: number; models: number; vendors: number },
) {
  return spyOn(globalThis, "fetch").mockImplementation(async (url) =>
    String(url).includes("/catalog")
      ? Response.json({ models: catalog, vendors: [], counts })
      : Response.json({
          data: {
            models: [{ model_name: paid.model_name, vendor: paid.vendor }],
          },
        }),
  );
}

afterEach(() => mock.restore());

test("robots protects preview request hosts and non-production site origins", async () => {
  for (const host of [
    "staging.example.com",
    "localhost:3000",
    "wanmo-copy.vercel.app",
  ]) {
    const response = robots(new Request(origin, { headers: { host } }));
    expect(await response.text()).toBe("User-agent: *\nDisallow: /\n");
    expect(response.headers.get("cache-control")).toBe("no-store");
  }
  const configured = env.siteOrigin;
  try {
    Reflect.set(env, "siteOrigin", "https://staging.example.com");
    expect(await robots(request).text()).toBe("User-agent: *\nDisallow: /\n");
  } finally {
    Reflect.set(env, "siteOrigin", configured);
  }
});

test("production robots permits discovery agents and protects private pages", async () => {
  const body = await robots(request).text();
  for (const bot of [
    "Claude-SearchBot",
    "Claude-User",
    "Perplexity-User",
    "DuckAssistBot",
    "OAI-SearchBot",
    "ChatGPT-User",
    "PerplexityBot",
  ]) {
    expect(body).toContain(`User-Agent: ${bot}\n`);
  }
  expect(body).toContain(
    "Content-Signal: search=yes, ai-input=yes, ai-train=yes",
  );
  expect(body).toContain("Disallow: /zh-CN/dashboard$");
  expect(body).not.toContain("Disallow: /en/contact");
  expect(body).toContain(`Sitemap: ${origin}/sitemap.xml`);
});

test("llms.txt is English, attributed, and capped at 20 public models", async () => {
  mockCatalog();
  const response = await llms(
    new Request(origin, {
      headers: {
        "accept-language": "zh-TW",
        accept: "text/markdown",
      },
    }),
  );
  const body = await response.text();
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(body).toContain(
    "Independent AI API gateway. Not affiliated with OpenAI, Anthropic, Google, or DeepSeek.",
  );
  expect(body).toContain(`${env.apiUrl}/v1beta`);
  expect(body).toContain("One public price per model.");
  expect(body).not.toContain("X-Group: default | discount | relay | temp");
  expect(body).not.toContain("Wanmo Standard");
  expect(body).toContain("OpenCode");
  expect(body).toContain("OpenCode 2.x");
  expect(body).toContain("providers.wanmo.settings.baseURL");
  expect(body).toContain("Stop if YOUR_MODEL_ID remains.");
  expect(body).not.toContain("Trae");
  expect(body).toContain("https://github.com/MoleAPI/wanmo");
  expect(body).toContain("https://github.com/MoleAPI/wanmo-api");
  expect(body).toContain("## Good Fit");
  // Wave-3B: both multimodal landing pages, never the noindex workspace.
  expect(body).toContain(
    "[AI Image Generator API](https://wanmo.ai/en/ai-image)",
  );
  expect(body).toContain(
    "[AI Video Generator API](https://wanmo.ai/en/ai-video)",
  );
  expect(body.indexOf("## Image and Video Generation")).toBeLessThan(
    body.indexOf("## Featured Models"),
  );
  // Wave-3B: the Skill Hub, counted from the registry.
  expect(body).toContain("## Agent Skills");
  expect(body).toContain(
    `[Agent Skills Hub](https://wanmo.ai/en/skills): ${SKILL_SLUGS.length} open-source Agent Skills`,
  );
  // Wave-3B C: the MCP pages. The official server is listed as a preview,
  // never as connectable, and the directory is counted from the registry.
  expect(body).toContain("## MCP");
  expect(body).toContain(
    "[Wanmo MCP Server](https://wanmo.ai/en/mcp/wanmo): Preview, not connectable yet.",
  );
  expect(body).toContain(
    `[MCP Server Directory](https://wanmo.ai/en/mcp): ${MCP_SLUGS.length} third-party open-source MCP servers`,
  );
  expect(body.indexOf("## Agent Skills")).toBeLessThan(body.indexOf("## MCP"));
  expect(body.indexOf("## MCP")).toBeLessThan(
    body.indexOf("## Questions & Answers"),
  );
  expect(body).not.toContain("/create");
  expect(body).toContain(`${origin}/llms-full.txt`);
  const sources = [...body.matchAll(/^Source: (.+)$/gm)];
  expect(sources).toHaveLength(10);
  for (const [, url] of sources) {
    const params = new URL(url).searchParams;
    expect(params.get("utm_source")).toBe("llms_txt");
    expect(params.get("utm_medium")).toBe("ai_discovery");
  }
  const [first, ...remaining] =
    body.split("## Featured Models")[1].match(/^- \[.+$/gm) ?? [];
  expect(remaining).toHaveLength(19);
  expect(first).toContain("gpt-6.1-sol");
  expect(first).toContain("$2 input / $8 output");
  expect(first).toContain("price updated 2025-02-03");
  expect(first).toContain("free alias: gpt-6.1-sol:free");
  expect(body).not.toContain("$99");
  expect(body).not.toContain("hidden_group");
  expect(Buffer.byteLength(body)).toBeGreaterThan(6_000);
  // Quick Connect plus the wanmo-client-setup/1 recipes: about 14 KB.
  expect(Buffer.byteLength(body)).toBeLessThan(16_384);
});

const counts = (free: number) => ({
  free,
  paid: 300,
  models: 300 + free,
  vendors: 40,
});

test("llms.txt claims no free tier when the live catalog has 0 :free models", async () => {
  mockCatalog([paid], counts(0));
  const body = await (await llms(new Request(origin))).text();
  expect(body).toContain(
    "> Use one API key across supported model providers, billed pay-as-you-go or by subscription.",
  );
  expect(body).not.toContain("with a free tier");
  expect(body).not.toContain("Use a `:free` model");
  expect(body).not.toContain("have zero usage cost");
  expect(body).not.toContain("free alias");
  expect(body).toContain("The live catalog lists 0 models with a `:free` ID");
  expect(body).toContain("Credit packs start at $5");
  // The honest exits stay: an official free tier or a local model.
  expect(body).toContain("own free tier or run an open-weight model locally");
});

test("llms.txt makes no free-tier claim when the catalog cannot be read", async () => {
  mockCatalog();
  const body = await (await llms(new Request(origin))).text();
  expect(body).not.toContain("with a free tier");
  expect(body).not.toContain("Use a `:free` model");
  expect(body).toContain("no free tier is claimed here");
});

test("llms.txt keeps the free-tier copy while the catalog has :free models", async () => {
  mockCatalog(models, counts(1));
  const body = await (await llms(new Request(origin))).text();
  expect(body).toContain("with a free tier and pay-as-you-go billing.");
  expect(body).toContain("Use a `:free` model");
  expect(body).toContain("have zero usage cost");
});

test("llms.txt and llms-full.txt print prices without a float tail", async () => {
  const noisy = {
    ...paid,
    model_name: "float-tail",
    public_price: {
      ...paid.public_price,
      // 0.35 * 1.5 and 0.1 + 0.2 in binary floating point.
      rates: { input: 0.5249999999999999, output: 0.30000000000000004 },
    },
  };
  const fixed = {
    ...paid,
    model_name: "float-image",
    is_fixed_price: true,
    public_price: {
      ...paid.public_price,
      unit: "usd_per_image",
      rates: { fixed: 0.039999999999999994 },
    },
  };
  mockCatalog([noisy, fixed], counts(0));
  const body = await (await llms(new Request(origin))).text();
  expect(body).toContain("$0.525 input / $0.3 output per 1M tokens");
  expect(body).toContain("$0.04 per image");
  const full = await (await llmsFull(request)).text();
  expect(full).toContain("$0.525 input / $0.3 output per 1M tokens");
  for (const text of [body, full]) {
    expect(text).not.toContain("0.5249999999999999");
    expect(text).not.toContain("0.30000000000000004");
    // No price anywhere carries more than eight decimals.
    expect(text).not.toMatch(/\$\d+\.\d{9,}/);
  }
});

test("llms.txt embeds the wanmo-client-setup/1 manifest and four recipes", async () => {
  mockCatalog();
  const body = await (await llms(new Request(origin))).text();
  const start = body.indexOf(
    "### Machine-readable setup (wanmo-client-setup/1)",
  );
  expect(start).toBeGreaterThan(-1);
  // Inside Quick Connect, ahead of routing, Q&A and the model list.
  expect(start).toBeGreaterThan(body.indexOf("## Quick Connect"));
  expect(start).toBeLessThan(body.indexOf("## Routing"));
  const section = body.slice(start, body.indexOf("## Routing"));
  const manifest = JSON.parse(section.split("```json\n")[1].split("\n```")[0]);
  expect(manifest.format).toBe("wanmo-client-setup/1");
  expect(manifest.api_origin).toBe(env.apiUrl);
  expect(manifest.secret_env).toBe("WANMO_API_KEY");
  expect(manifest.model_catalog).toBe("/v1/models");
  expect(
    manifest.clients.map((c: { id: string; request_path: string }) => [
      c.id,
      c.request_path,
    ]),
  ).toEqual([
    ["dsh", "/v1/chat/completions"],
    ["workbuddy", "/v1/chat/completions"],
    ["claude-code", "/v1/messages"],
    ["codex", "/v1/responses"],
  ]);
  // Base address and full address are never swapped between clients.
  expect(section).toContain(`baseURL: ${env.apiUrl}/v1\n`);
  expect(section).toContain(`"url": "${env.apiUrl}/v1/chat/completions"`);
  expect(section).toContain(`"ANTHROPIC_BASE_URL": "${env.apiUrl}"`);
  expect(section).not.toContain(`"ANTHROPIC_BASE_URL": "${env.apiUrl}/v1`);
  expect(section).toContain(`base_url = "${env.apiUrl}/v1"\n`);
  expect(section).toContain('env_key = "WANMO_API_KEY"');
  expect(section).toContain('wire_api = "responses"');
  expect(section).not.toContain("UnoRouter");
  // No real key, only placeholders.
  expect(body).not.toMatch(/sk-[A-Za-z0-9]{8,}/);
  // The prose lines agree with the recipes.
  const quick = body.slice(body.indexOf("### Client setup"), start);
  expect(quick).toContain(
    `Custom protocol off: URL \`${env.apiUrl}/v1\`. Custom protocol on: full URL \`${env.apiUrl}/v1/chat/completions\``,
  );
  expect(quick).toContain(
    `SillyTavern takes the base URL \`${env.apiUrl}/v1\``,
  );
  expect(quick).toContain(
    `Janitor AI takes the full URL \`${env.apiUrl}/v1/chat/completions\``,
  );
  expect(quick).toContain("/docs/integrations/dsh-desktop");
});

test("llms.txt opens with the agent Quick Connect protocol rules", async () => {
  mockCatalog();
  const body = await (await llms(new Request(origin))).text();
  const quick = body.indexOf("## Quick Connect (For AI Agents & Coding CLIs)");
  // Right after the title and summary, before everything else.
  expect(quick).toBeGreaterThan(-1);
  expect(quick).toBeLessThan(body.indexOf("## Routing"));
  expect(quick).toBeLessThan(body.indexOf("## Questions & Answers"));
  const section = body.slice(quick, body.indexOf("## Routing"));
  expect(section).toContain(
    `OpenAI-compatible (\`/v1/responses\`, \`/v1/chat/completions\`, \`/v1/images/generations\`, \`/v1/audio/*\`, \`/v1/embeddings\`): base URL \`${env.apiUrl}/v1\`, header \`Authorization: Bearer $WANMO_API_KEY\``,
  );
  // Responses first for OpenAI SDK code, Chat Completions kept for the rest.
  expect(section).toContain(
    "use `POST /v1/responses` first. `/v1/chat/completions` remains supported for legacy clients",
  );
  expect(section).toContain(
    `Anthropic Messages native (\`/v1/messages\`): base URL \`${env.apiUrl}\` (root host, do NOT append \`/v1\`), header \`x-api-key: $WANMO_API_KEY\``,
  );
  expect(section).toContain(
    `base URL \`${env.apiUrl}\`, header \`x-goog-api-key: $WANMO_API_KEY\``,
  );
  expect(section).toContain("Google Gemini native");
  expect(section).toContain("Pure pass-through");
  for (const [client, slug] of [
    ["Claude Code", "claude-code"],
    ["Codex", "codex"],
    ["CC Switch", "cc-switch"],
    ["Open WebUI", "open-webui"],
    ["Aider", "aider"],
    ["Gemini CLI", "gemini-cli"],
    ["OpenClaw", "openclaw"],
    ["Pi", "pi"],
    ["OpenCode", "opencode"],
    ["DSH (DeepSeek Harness)", "dsh"],
    ["WorkBuddy", "workbuddy"],
  ]) {
    expect(section).toContain(`- ${client}:`);
    expect(section).toContain(`/docs/integrations/${slug}`);
  }
  // The 20-model cap still holds.
  expect(
    body.split("## Featured Models")[1].match(/^- \[.+$/gm) ?? [],
  ).toHaveLength(20);
});

test("llms-full.txt repeats the protocol rules: Responses first, natives untouched", async () => {
  mockCatalog();
  const full = await (await llmsFull(new Request(origin))).text();
  const section = full.slice(
    full.indexOf("## API Protocols"),
    full.indexOf("## Models"),
  );
  expect(section).toContain("use `POST /v1/responses` first");
  expect(section).toContain(
    "`/v1/chat/completions` remains supported for legacy clients",
  );
  expect(section).toContain(
    `Anthropic Messages native (\`/v1/messages\`): base URL \`${env.apiUrl}\` (root host, do NOT append \`/v1\`)`,
  );
  expect(section).toContain("`/v1beta/models/{model}:generateContent`");
});

test("llms-full.txt includes all public model IDs, documentation and blogs", async () => {
  const fetch = mockCatalog();
  const response = await llmsFull(request);
  const body = await response.text();
  expect(response.status).toBe(200);
  expect(fetch.mock.calls[0][0]).toContain("include_offline=true");
  expect(body).toContain(
    "[gpt-6.1-sol:free](https://wanmo.ai/en/models/openai/gpt-6.1-sol): Free ($0)",
  );
  expect(body).toContain(
    "[upcoming](https://wanmo.ai/en/models/openai/upcoming) (currently offline)",
  );
  expect(body).toContain("[public-model-20]");
  expect(body).toContain("/en/docs/integrations/opencode");
  expect(body).toContain("OpenCode 2.x");
  expect(body).toContain("providers.wanmo.settings.baseURL");
  expect(body).toContain("Stop if YOUR_MODEL_ID remains.");
  expect(body).toContain("/en/blog/");
  expect(body).toContain("https://wanmo.ai/en/ai-image");
  expect(body).toContain("https://wanmo.ai/en/ai-video");
  expect(body).toContain("[Agent Skills Hub](https://wanmo.ai/en/skills)");
  expect(body).toContain("[Wanmo MCP Server](https://wanmo.ai/en/mcp/wanmo)");
  expect(body).toContain("[MCP Server Directory](https://wanmo.ai/en/mcp)");
  expect(body).not.toContain("/create");
  fetch.mockRestore();
  mockCatalog([]);
  expect((await llmsFull(request)).status).toBe(503);
});

test("sitemap index and all six child XML documents parse and use canonical links", async () => {
  mockCatalog();
  const index = await sitemapIndex();
  expect(index.headers.get("content-type")).toStartWith("application/xml");
  const doc = parseXml(await index.text());
  expect(doc.documentElement?.localName).toBe("sitemapindex");
  const locs = doc.getElementsByTagNameNS(xmlNs, "loc");
  expect(Array.from(locs, (loc) => loc.textContent)).toEqual(
    SITEMAP_NAMES.map((name) => `${origin}/sitemaps/${name}.xml`),
  );
  for (const name of SITEMAP_NAMES) {
    const response = await sitemap(request, {
      params: Promise.resolve({ name: name + ".xml" }),
    });
    const child = parseXml(await response.text());
    expect(child.documentElement?.localName).toBe("urlset");
    const all = Array.from(child.getElementsByTagNameNS(xmlNs, "url"));
    expect(all.length).toBeGreaterThan(0);
    const locations = all.map(
      (entry) => entry.getElementsByTagNameNS(xmlNs, "loc")[0].textContent,
    );
    expect(new Set(locations).size).toBe(locations.length);
    for (const entry of all) {
      const loc = entry.getElementsByTagNameNS(xmlNs, "loc")[0].textContent;
      const links = Array.from(entry.getElementsByTagNameNS(xhtmlNs, "link"));
      expect(links.some((link) => link.getAttribute("href") === loc)).toBe(
        true,
      );
      expect(
        links
          .find((link) => link.getAttribute("hreflang") === "x-default")
          ?.getAttribute("href"),
      ).toStartWith(`${origin}/en`);
    }
    if (name === "models") {
      expect(locations).not.toContain(
        `${origin}/en/models/openai/gpt-6.1-sol:free`,
      );
      expect(locations).not.toContain(`${origin}/en/models/openai/upcoming`);
      const english =
        all[locations.indexOf(`${origin}/en/models/openai/gpt-6.1-sol`)];
      const languages = Array.from(
        english.getElementsByTagNameNS(xhtmlNs, "link"),
        (link) => link.getAttribute("hreflang"),
      );
      expect(languages).toEqual([...MODEL_PAGE_LOCALES, "x-default"]);
      expect(locations).toContain(`${origin}/zh-CN/models/openai/gpt-6.1-sol`);
      const undated =
        all[locations.indexOf(`${origin}/en/models/anthropic/claude-opus-5.5`)];
      expect(undated.getElementsByTagNameNS(xmlNs, "lastmod")).toHaveLength(0);
    } else if (name === "static") {
      expect(locations).toContain(`${origin}/en/contact`);
      expect(locations).not.toContain(`${origin}/en/login`);
      // /enterprise is real copy in English and Simplified Chinese only.
      const enterprise = locations.filter((loc) =>
        loc?.endsWith("/enterprise"),
      );
      expect(enterprise).toEqual([
        `${origin}/en/enterprise`,
        `${origin}/zh-CN/enterprise`,
      ]);
      for (const loc of enterprise) {
        const entry = all[locations.indexOf(loc)];
        expect(
          Array.from(entry.getElementsByTagNameNS(xhtmlNs, "link"), (link) => [
            link.getAttribute("hreflang"),
            link.getAttribute("href"),
          ]),
        ).toEqual([
          ["en", `${origin}/en/enterprise`],
          ["zh-CN", `${origin}/zh-CN/enterprise`],
          ["x-default", `${origin}/en/enterprise`],
        ]);
        expect(
          entry.getElementsByTagNameNS(xmlNs, "lastmod")[0].textContent,
        ).toStartWith("2026-11-30");
        expect(
          entry.getElementsByTagNameNS(xmlNs, "priority")[0].textContent,
        ).toBe("0.8");
      }
      // Wave-3B landing pages: en and zh-CN only, mutual hreflang, dated
      // from the page registry. The /create workspace is in no sitemap.
      for (const slug of ["ai-image", "ai-video"]) {
        const pages = locations.filter((loc) => loc?.endsWith(`/${slug}`));
        expect(pages).toEqual([
          `${origin}/en/${slug}`,
          `${origin}/zh-CN/${slug}`,
        ]);
        for (const loc of pages) {
          const entry = all[locations.indexOf(loc)];
          expect(
            Array.from(
              entry.getElementsByTagNameNS(xhtmlNs, "link"),
              (link) => [
                link.getAttribute("hreflang"),
                link.getAttribute("href"),
              ],
            ),
          ).toEqual([
            ["en", `${origin}/en/${slug}`],
            ["zh-CN", `${origin}/zh-CN/${slug}`],
            ["x-default", `${origin}/en/${slug}`],
          ]);
          expect(
            entry.getElementsByTagNameNS(xmlNs, "lastmod")[0].textContent,
          ).toStartWith("2026-11-30");
          expect(
            entry.getElementsByTagNameNS(xmlNs, "priority")[0].textContent,
          ).toBe("0.8");
        }
      }
      expect(locations.some((loc) => loc?.includes("/create"))).toBe(false);
      // Skill Hub: the list and one entry per registry slug, en and zh-CN
      // only, mutual hreflang. A filtered list URL is never a sitemap entry.
      const skills = locations.filter((loc) =>
        /\/skills(\/|$)/.test(loc ?? ""),
      );
      expect(skills).toEqual([
        `${origin}/en/skills`,
        `${origin}/zh-CN/skills`,
        ...SKILL_SLUGS.flatMap((slug) => [
          `${origin}/en/skills/${slug}`,
          `${origin}/zh-CN/skills/${slug}`,
        ]),
      ]);
      expect(skills).toHaveLength(34);
      for (const loc of skills) {
        const entry = all[locations.indexOf(loc)];
        const path = loc!.replace(/^.*?\/(en|zh-CN)\//, "");
        expect(
          Array.from(entry.getElementsByTagNameNS(xhtmlNs, "link"), (link) => [
            link.getAttribute("hreflang"),
            link.getAttribute("href"),
          ]),
        ).toEqual([
          ["en", `${origin}/en/${path}`],
          ["zh-CN", `${origin}/zh-CN/${path}`],
          ["x-default", `${origin}/en/${path}`],
        ]);
        expect(
          entry.getElementsByTagNameNS(xmlNs, "lastmod")[0].textContent,
        ).toStartWith("2026-11-30");
      }
      // MCP: the hub, the official server page and one entry per
      // third-party registry slug, en and zh-CN only, mutual hreflang.
      const mcp = locations.filter((loc) => /\/mcp(\/|$)/.test(loc ?? ""));
      expect([...mcp].sort()).toEqual(
        ["", "/wanmo", ...MCP_SLUGS.map((slug) => `/${slug}`)]
          .flatMap((tail) => [
            `${origin}/en/mcp${tail}`,
            `${origin}/zh-CN/mcp${tail}`,
          ])
          .sort(),
      );
      expect(mcp).toHaveLength(28);
      for (const loc of mcp) {
        const entry = all[locations.indexOf(loc)];
        const path = loc!.replace(/^.*?\/(en|zh-CN)\//, "");
        expect(
          Array.from(entry.getElementsByTagNameNS(xhtmlNs, "link"), (link) => [
            link.getAttribute("hreflang"),
            link.getAttribute("href"),
          ]),
        ).toEqual([
          ["en", `${origin}/en/${path}`],
          ["zh-CN", `${origin}/zh-CN/${path}`],
          ["x-default", `${origin}/en/${path}`],
        ]);
        expect(
          entry.getElementsByTagNameNS(xmlNs, "lastmod")[0].textContent,
        ).toStartWith("2026-11-30");
      }
      expect(locations.some((loc) => loc?.includes("?"))).toBe(false);
      // The three alternative pages: en and zh-CN only, mutual hreflang,
      // lastmod from the page registry.
      const alternatives = locations.filter((loc) =>
        loc?.includes("/alternatives/"),
      );
      expect(alternatives).toEqual(
        [
          "openrouter-alternative",
          "fal-ai-alternative",
          "replicate-alternative",
        ].flatMap((slug) => [
          `${origin}/en/alternatives/${slug}`,
          `${origin}/zh-CN/alternatives/${slug}`,
        ]),
      );
      for (const loc of alternatives) {
        const entry = all[locations.indexOf(loc)];
        const slug = loc!.split("/").pop();
        expect(
          Array.from(entry.getElementsByTagNameNS(xhtmlNs, "link"), (link) => [
            link.getAttribute("hreflang"),
            link.getAttribute("href"),
          ]),
        ).toEqual([
          ["en", `${origin}/en/alternatives/${slug}`],
          ["zh-CN", `${origin}/zh-CN/alternatives/${slug}`],
          ["x-default", `${origin}/en/alternatives/${slug}`],
        ]);
        expect(
          entry.getElementsByTagNameNS(xmlNs, "lastmod")[0].textContent,
        ).toStartWith("2026-11-30");
        expect(loc).not.toContain("example.invalid");
      }
    } else if (name === "coming-soon") {
      expect(locations).toContain(`${origin}/en/models/openai/upcoming`);
      expect(child.getElementsByTagNameNS(xmlNs, "lastmod")).toHaveLength(0);
    }
  }
  expect(
    (
      await sitemap(request, {
        params: Promise.resolve({ name: "unknown.xml" }),
      })
    ).status,
  ).toBe(404);
});

test("static sitemaps remain available when the catalog is empty", async () => {
  const fetch = mockCatalog([]);
  const index = await sitemap(request, {
    params: Promise.resolve({ name: "static.xml" }),
  });
  const xml = await index.text();
  expect(xml).not.toContain("/en/image</loc>");
  expect(xml).not.toContain("/de/bild</loc>");
  expect(xml).toContain("/en/ai-image</loc>");
  expect(
    (await sitemap(request, { params: Promise.resolve({ name: "docs.xml" }) }))
      .status,
  ).toBe(200);
  expect(fetch).not.toHaveBeenCalled();
  await expect(
    sitemap(request, { params: Promise.resolve({ name: "models.xml" }) }),
  ).rejects.toThrow("pricing returned no models");
});

test("coding integration guide priorities reflect the SEO rollout", () => {
  const guide = (name: string) =>
    DOCS_REGISTRY.find((doc) => doc.slug === `docs/integrations/${name}`);
  for (const name of ["claude-code", "codex", "cursor", "cline", "opencode"]) {
    expect(guide(name)?.priority).toBe(0.9);
  }
  expect(guide("janitor-ai")?.priority).toBe(0.6);
});

test("v2.5 item 4: llms.txt and llms-full.txt follow the request host", async () => {
  mockCatalog();
  const onTest = (url: string) =>
    new Request(url, {
      headers: {
        "x-forwarded-host": "staging.example.com",
        "x-forwarded-proto": "https",
      },
    });

  // The staging host is a subdomain of the configured site's apex.
  const configured = env.siteOrigin;
  Reflect.set(env, "siteOrigin", "https://example.com");
  let body: string;
  let full: string;
  try {
    body = await (await llms(onTest(`${origin}/llms.txt`))).text();
    full = await (await llmsFull(onTest(`${origin}/llms-full.txt`))).text();
  } finally {
    Reflect.set(env, "siteOrigin", configured);
  }
  expect(body).toContain("https://staging.example.com/llms-full.txt");
  expect(body).toContain("https://staging.example.com/en/docs/integrations/");
  expect(body).toContain("https://staging.example.com/en/token");
  // Every site link moved; the API host and GitHub links did not.
  expect(body).not.toMatch(/https:\/\/wanmo\.ai[/\s)`]/);
  expect(body).toContain(`${env.apiUrl}/v1`);

  expect(full).toContain(
    "> Quick reference: https://staging.example.com/llms.txt",
  );
  expect(full).toContain(
    "https://staging.example.com/en/models/openai/gpt-6.1-sol",
  );
  expect(full).not.toMatch(/https:\/\/wanmo\.ai[/\s)`]/);

  // Production Host keeps production links.
  const prod = await (
    await llms(
      new Request(`${origin}/llms.txt`, { headers: { host: "wanmo.ai" } }),
    )
  ).text();
  expect(prod).toContain("https://wanmo.ai/llms-full.txt");
  expect(prod).not.toContain("staging.example.com");
});

test("v2.5 item 4: a spoofed or foreign host never reaches the edge-cached llms.txt", async () => {
  mockCatalog();
  for (const headers of [
    { host: "evil.com" },
    { "x-forwarded-host": "evil.com" },
    { host: "wanmo.ai", "x-forwarded-host": "evil.com" },
    { host: "wanmo.ai/x" },
  ]) {
    const body = await (
      await llms(new Request(`${origin}/llms.txt`, { headers }))
    ).text();
    expect(body).not.toContain("evil.com");
    expect(body).toContain(`${env.siteOrigin}/llms-full.txt`);
  }
});
