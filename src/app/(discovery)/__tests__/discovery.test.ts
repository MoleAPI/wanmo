import { MODEL_PAGE_LOCALES } from "@/lib/seo/metadata";
import { DOCS_REGISTRY, SITEMAP_NAMES } from "@/i18n/registry";
import { env } from "@/lib/config/env";
import { DOMParser } from "@xmldom/xmldom";
import { afterEach, expect, test, spyOn, mock } from "bun:test";
import { GET as llms } from "../llms.txt/route";
import { GET as llmsFull } from "../llms-full.txt/route";
import { GET as robots } from "../robots.txt/route";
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

function mockCatalog(catalog = models) {
  return spyOn(globalThis, "fetch").mockImplementation(async (url) =>
    String(url).includes("/catalog")
      ? Response.json({ models: catalog, vendors: [] })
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
    "test.wanmo.ai",
    "localhost:3000",
    "wanmo-copy.vercel.app",
  ]) {
    const response = robots(new Request(origin, { headers: { host } }));
    expect(await response.text()).toBe("User-agent: *\nDisallow: /\n");
    expect(response.headers.get("cache-control")).toBe("no-store");
  }
  const configured = env.siteOrigin;
  try {
    Reflect.set(env, "siteOrigin", "https://test.wanmo.ai");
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
    "Content-Signal: search=yes, ai-input=yes, ai-train=no",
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
  expect(body).not.toContain("Trae");
  expect(body).toContain("https://github.com/MoleAPI/wanmo");
  expect(body).toContain("https://github.com/MoleAPI/wanmo-api");
  expect(body).toContain("## Good Fit");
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
  // Quick Connect manual added ~1.5 KB on top of the old 8 KB ceiling.
  expect(Buffer.byteLength(body)).toBeLessThan(10_240);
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
    `OpenAI-compatible (\`/v1/chat/completions\`, \`/v1/responses\`, \`/v1/images/generations\`, \`/v1/audio/*\`, \`/v1/embeddings\`): base URL \`${env.apiUrl}/v1\`, header \`Authorization: Bearer $WANMO_API_KEY\``,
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

test("llms-full.txt includes all public model IDs, documentation and blogs", async () => {
  const fetch = mockCatalog();
  const response = await llmsFull();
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
  expect(body).toContain("/en/blog/");
  fetch.mockRestore();
  mockCatalog([]);
  expect((await llmsFull()).status).toBe(503);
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
