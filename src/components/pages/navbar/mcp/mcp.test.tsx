import { isActiveLink, navigation } from "@/components/layout/nav/navigation";
import { pathnames, privateRoutes } from "@/i18n/routing";
import {
  buildWanmoClientConfigs,
  buildWanmoRestFallback,
  buildWanmoStdioTemplate,
  WANMO_CLIENTS,
  wanmoMcpEndpoint,
  wanmoRestBase,
  wanmoServerCardUrl,
} from "@/lib/ecosystem/mcp-config";
import {
  MCP_CATEGORIES,
  MCP_INTEGRATION_META,
  MCP_SERVERS,
  MCP_SLUGS,
  mcpSourceUrl,
  WANMO_OFFICIAL_MCP,
  type McpLocale,
  type McpServerEntry,
} from "@/lib/ecosystem/mcp-registry";
import { getSkill } from "@/lib/ecosystem/skills-registry";
import { getSeoTimestamps } from "@/lib/seo/metadata";
import { describe, expect, test } from "bun:test";
import { IntlMessageFormat } from "intl-messageformat";
import { NextIntlClientProvider } from "next-intl";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import en from "../../../../../public/i18n/en.json";
import zh from "../../../../../public/i18n/zh-CN.json";
import { McpDetail } from "./mcp-detail";
import { McpHome } from "./mcp-home";
import { WanmoMcpPage } from "./wanmo-mcp-page";

/*
 * Server render of /mcp, /mcp/wanmo and /mcp/[slug] from the real registry.
 * No network: the pages read nothing but the registry, the config builders
 * and the message files.
 */

const HERE = import.meta.dir;
const ROOT = join(HERE, "../../../../..");
const I18N = join(ROOT, "public/i18n");
const LOCALE_FILES = readdirSync(I18N)
  .filter((file) => file.endsWith(".json"))
  .map((file) => file.replace(/\.json$/, ""));
const MESSAGES = { en, "zh-CN": zh } as const;
const LOCALES = ["en", "zh-CN"] as const;
const REPO = "https://github.com/MoleAPI/wanmo";
const API = "https://api.wanmo.ai";

function render(node: ReactNode, locale: McpLocale, search = "") {
  return renderToString(
    <NextIntlClientProvider
      locale={locale}
      messages={MESSAGES[locale]}
      timeZone="UTC"
    >
      <NuqsTestingAdapter searchParams={search}>{node}</NuqsTestingAdapter>
    </NextIntlClientProvider>,
  );
}

const decode = (text: string) =>
  text
    .replace(/&amp;/g, "&")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");

const plain = (html: string) =>
  decode(html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();

const hrefsOf = (html: string) =>
  [...html.matchAll(/href="([^"]*)"/g)].map((match) => decode(match[1]));

const count = (html: string, needle: string | RegExp) =>
  typeof needle === "string"
    ? html.split(needle).length - 1
    : (html.match(needle) ?? []).length;

const textareas = (html: string) =>
  [...html.matchAll(/<textarea[^>]*>([\s\S]*?)<\/textarea>/g)].map((match) =>
    decode(match[1]),
  );

/** The slice of a page between two `id="..."` section anchors. */
const between = (html: string, from: string, to?: string) => {
  const start = html.indexOf(`id="${from}"`);
  const end = to ? html.indexOf(`id="${to}"`, start) : html.length;
  expect(start).toBeGreaterThan(-1);
  expect(end).toBeGreaterThan(start);
  return html.slice(start, end);
};

const home = (locale: McpLocale, search = "") =>
  render(<McpHome locale={locale} repoUrl={REPO} />, locale, search);

const wanmo = (locale: McpLocale, siteOrigin = "https://wanmo.ai") => {
  const origins = { siteOrigin, apiUrl: API };
  return render(
    <WanmoMcpPage
      locale={locale}
      endpoint={wanmoMcpEndpoint(siteOrigin, "https://wanmo.ai")}
      serverCardUrl={wanmoServerCardUrl(siteOrigin)}
      restBase={wanmoRestBase(API)}
      configs={buildWanmoClientConfigs(origins, "https://wanmo.ai")}
      stdioTemplate={buildWanmoStdioTemplate()}
      rest={buildWanmoRestFallback(origins, locale)}
    />,
    locale,
  );
};

const detail = (server: McpServerEntry, locale: McpLocale) =>
  render(<McpDetail server={server} locale={locale} />, locale);

const cardSlugs = (html: string) =>
  [...html.matchAll(/data-mcp="([^"]+)"/g)].map((match) => match[1]);

// The design gate's code rules (03-design-gate.sh R1-R4), applied to this
// folder, which the gate's own path list does not cover.
const GATE: [string, RegExp][] = [
  ["R1 arbitrary font size", /text-\[[0-9.]+(px|rem)\]/],
  ["R2 micro text < 12px", /text-\[(8|9|10|11)px\]/],
  ["R3 pseudo-HUD classes", /matrix-(hud-card|term-bar|kicker|badge|pulse)/],
  ["R3 pseudo-HUD literals", /NODE \/\/ |\/\/ TELEMETRY|'\/\/ /],
  ["R4 wide tracking", /tracking-\[0\.(0[6-9]|[1-9][0-9]*)em\]/],
  ["R4 uppercase labels", /(^|[ "])uppercase([ "]|$)/m],
  ["rounded corners", /\brounded(-[a-z0-9]+)?\b/],
];
const ZH_CLICHE =
  /完美适配|赋能|一站式|无缝|极致|全方位|革命性|颠覆|重新定义|口头承诺|零错误|助力|打造|全链路|生产级|企业级|轻松|只需/;
const EN_CLICHE =
  /seamless|empower|unlock|supercharge|cutting-edge|next-gen|revolution|effortless|world-class|game.chang|leverage|elevate|robust/i;
const FAKE_SOCIAL = /★|⭐|\bstars?\b|\bdownloads?\b|\brating|星标|下载量|评分/i;
// A button that would claim to connect or install something that is not open.
const DEAD_ACTION =
  /Install now|Launch now|Connect now|One-click install|立即安装|一键安装|立即连接|立即接入|马上安装/i;

// ---------------------------------------------------------------------------

type Tree = { [key: string]: Tree | string };
function leaves(node: Tree, prefix = ""): [string, string][] {
  return Object.entries(node).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === "string" ? [[path, value]] : leaves(value, path);
  });
}
const NAV_KEYS = [
  "NAV.ECOSYSTEM",
  "NAV.MCP",
  "NAV.WANMO_MCP",
  "NAV.SKILLS",
  "FOOTER.MCP",
  "FOOTER.WANMO_MCP",
];
const all = (locale: string) =>
  new Map(
    leaves(JSON.parse(readFileSync(join(I18N, `${locale}.json`), "utf8"))),
  );
const scoped = (locale: string) =>
  new Map(
    [...all(locale)].filter(
      ([key]) => key.startsWith("MCP.") || NAV_KEYS.includes(key),
    ),
  );
const ICU_VALUES = {
  appName: "Wanmo",
  title: "Playwright MCP",
  name: "cURL",
  date: "2026-11-30",
  maintainer: "Microsoft",
  endpoint: "https://mcp.wanmo.ai/mcp",
  package: "@wanmo/mcp-server",
  base: "https://api.wanmo.ai/v1",
  keyVar: "WANMO_API_KEY",
  count: 3,
};

describe("mcp copy: 18 locales", () => {
  const reference = scoped("en");

  test("there are 18 locales and the namespace is not empty", () => {
    expect(LOCALE_FILES).toHaveLength(18);
    expect(reference.size).toBeGreaterThan(90);
  });

  for (const locale of LOCALE_FILES)
    test(`${locale}: same keys as en, valid ICU, nothing empty`, () => {
      const own = scoped(locale);
      expect([...own.keys()].sort()).toEqual([...reference.keys()].sort());
      for (const message of own.values()) {
        expect(message.trim().length).toBeGreaterThan(0);
        expect(() =>
          new IntlMessageFormat(message, locale).format(ICU_VALUES),
        ).not.toThrow();
      }
    });

  test("every locale file has exactly the same key set as en", () => {
    const keys = [...all("en").keys()].sort();
    for (const locale of LOCALE_FILES)
      expect([locale, [...all(locale).keys()].sort()]).toEqual([locale, keys]);
  });

  test("the 16 locales without their own copy carry the English text", () => {
    for (const locale of LOCALE_FILES) {
      if (locale === "en" || locale === "zh-CN") continue;
      expect(scoped(locale).get("MCP.LEAD")).toBe(reference.get("MCP.LEAD"));
    }
    expect(scoped("zh-CN").get("MCP.LEAD")).not.toBe(reference.get("MCP.LEAD"));
  });

  test("titles carry the target phrases and fit 60 characters", () => {
    const fit = (key: string, locale: string) =>
      String(
        new IntlMessageFormat(scoped(locale).get(key)!, locale).format(
          ICU_VALUES,
        ),
      ).length;
    expect(reference.get("MCP.META.TITLE")).toStartWith("MCP Server Directory");
    expect(reference.get("MCP.WANMO.META.TITLE")).toStartWith(
      "Wanmo MCP Server",
    );
    for (const key of [
      "MCP.META.TITLE",
      "MCP.WANMO.META.TITLE",
      "MCP.DETAIL.META.TITLE",
    ])
      for (const locale of LOCALES)
        expect([key, locale, fit(key, locale) <= 60]).toEqual([
          key,
          locale,
          true,
        ]);
  });

  test("the stage is named honestly in both languages", () => {
    expect(reference.get("MCP.PREVIEW")).toBe("Preview · Coming soon");
    expect(scoped("zh-CN").get("MCP.PREVIEW")).toBe("公测接入准备中");
    expect(reference.get("MCP.OFFICIAL")).toBe("Wanmo Official");
    expect(reference.get("MCP.COMMUNITY")).toBe("Third-party open source");
    // The descriptions a search result shows say preview too.
    for (const key of ["MCP.META.DESCRIPTION", "MCP.WANMO.META.DESCRIPTION"]) {
      expect(reference.get(key)).toMatch(/\(preview\)/i);
      expect(scoped("zh-CN").get(key)).toContain("公测接入准备中");
    }
  });

  test("no cliche, no dead-button wording, no popularity word", () => {
    for (const [locale, cliche] of [
      ["en", EN_CLICHE],
      ["zh-CN", ZH_CLICHE],
    ] as const)
      for (const [key, message] of scoped(locale)) {
        expect([key, cliche.test(message)]).toEqual([key, false]);
        expect([key, DEAD_ACTION.test(message)]).toEqual([key, false]);
        expect([key, FAKE_SOCIAL.test(message)]).toEqual([key, false]);
        // R3: no "//" kicker in copy.
        expect([key, / \/\/ /.test(message)]).toEqual([key, false]);
      }
  });
});

// ---------------------------------------------------------------------------

describe("/mcp", () => {
  for (const locale of LOCALES) {
    const html = home(locale);
    const text = plain(html);
    const official = between(html, "official", "scenarios");
    const scenarios = between(html, "scenarios", "directory");
    const directory = between(html, "directory", "levels");

    test(`${locale}: the official server comes first, the directory second`, () => {
      expect(count(html, "<h1")).toBe(1);
      expect(html.indexOf('id="official"')).toBeLessThan(
        html.indexOf('id="scenarios"'),
      );
      expect(html.indexOf('id="scenarios"')).toBeLessThan(
        html.indexOf('id="directory"'),
      );
      expect(html.indexOf("<h1")).toBeLessThan(html.indexOf('id="directory"'));
      expect(text).toContain(MESSAGES[locale].MCP.H1);
      expect(text).toContain(MESSAGES[locale].MCP.LEAD);
      // All seven clients are named above the fold.
      for (const client of WANMO_CLIENTS) {
        expect(official).toContain(`data-client="${client.id}"`);
        expect(plain(official)).toContain(client.name);
      }
    });

    test(`${locale}: the hero is badged Official and Preview and offers REST`, () => {
      expect(official).toContain('data-track="official"');
      expect(official).toContain('data-status="preview"');
      expect(plain(official)).toContain(MESSAGES[locale].MCP.OFFICIAL);
      expect(plain(official)).toContain(MESSAGES[locale].MCP.PREVIEW);
      expect(plain(official)).toContain(MESSAGES[locale].MCP.HERO_STATUS);
      expect(plain(official)).toContain(MESSAGES[locale].MCP.WORKS_TODAY);
      // Two real links, and a third to the REST quick start.
      const hrefs = hrefsOf(official);
      expect(hrefs).toEqual([
        `/${locale}/mcp/wanmo`,
        `/${locale}/ai-image`,
        `/${locale}/mcp/wanmo#rest`,
      ]);
      // Nothing above the fold is a button: no install, no connect, no copy
      // of a config that cannot be used.
      expect(official).not.toContain("<button");
      expect(official).not.toMatch(DEAD_ACTION);
      expect(official).not.toContain("mcp.wanmo.ai");
      // The seven tools, split by what they cost.
      for (const tool of WANMO_OFFICIAL_MCP.tools)
        expect(plain(official)).toContain(tool.name);
    });

    test(`${locale}: six scenario cards, three lines each, a prompt to copy`, () => {
      const cards = scenarios.split("<li data-scenario=").slice(1);
      expect(cards).toHaveLength(6);
      for (const [index, card] of cards.entries()) {
        const scenario = WANMO_OFFICIAL_MCP.scenarios[index];
        expect(card).toStartWith(`"${scenario.id}"`);
        expect(plain(card)).toContain(scenario.title[locale]);
        for (const tag of scenario.tags)
          expect(plain(card)).toContain(tag[locale]);
        // One copy button with a live status line; the prompt itself is
        // not printed on the card.
        expect(count(card, "<button")).toBe(1);
        expect(count(card, 'role="status" aria-live="polite"')).toBe(1);
        expect(plain(card)).toContain(MESSAGES[locale].MCP.COPY_PROMPT);
        expect(card).not.toContain("<textarea");
        expect(card).not.toMatch(/<p[\s>]/);
        if (scenario.preview) {
          expect(card).toContain(`srcSet="${scenario.preview.avif}"`);
          expect(card).toContain(`src="${scenario.preview.webp}"`);
          expect(card).toContain('loading="lazy"');
          // A model cover is captioned as one, never shown as an output.
          expect(plain(card)).toContain(MESSAGES[locale].MCP.COVER_NOTE);
        } else {
          expect(card).not.toContain("<img");
        }
      }
      expect(scenarios).toContain('data-track="official"');
    });

    test(`${locale}: twelve third-party cards, none with the official badge`, () => {
      expect(cardSlugs(directory)).toEqual([...MCP_SLUGS]);
      expect(directory).toContain('data-track="community"');
      expect(plain(directory)).toContain(MESSAGES[locale].MCP.COMMUNITY);
      expect(plain(directory)).toContain(MESSAGES[locale].MCP.DIRECTORY_NOTE);
      // The official badge and the preview badge never enter the directory.
      expect(directory).not.toContain('data-track="official"');
      expect(directory).not.toContain(MESSAGES[locale].MCP.OFFICIAL);
      expect(directory).not.toContain('data-status="preview"');
      const cards = directory.split("data-mcp=").slice(1);
      for (const [index, card] of cards.entries()) {
        const server = MCP_SERVERS[index];
        const body = card.slice(0, card.indexOf("</a>"));
        expect(body).toContain('data-track="community"');
        expect(plain(`<a ${body}`)).toContain(server.title);
        expect(plain(`<a ${body}`)).toContain(server.maintainer.name);
        expect(plain(`<a ${body}`)).toContain(server.summary[locale]);
        expect(plain(`<a ${body}`)).toContain(server.license.spdx);
        expect(body).toContain(`data-level="${server.integrationLevel}"`);
        expect(body).toContain("line-clamp-1");
        // Three rows: name line, summary, badges.
        expect(
          count(
            body,
            /<span class="[^"]*(flex items-center gap-2|line-clamp-1|mt-auto)/g,
          ),
        ).toBe(3);
      }
      expect(
        hrefsOf(directory).filter((href) => href.includes("/mcp/")),
      ).toEqual(MCP_SLUGS.map((slug) => `/${locale}/mcp/${slug}`));
    });

    test(`${locale}: filters are in the HTML with honest counts`, () => {
      expect(directory).toContain('type="search"');
      expect(directory).toContain('maxLength="100"');
      for (const category of MCP_CATEGORIES)
        expect(plain(directory)).toContain(category.label[locale]);
      for (const level of ["direct", "companion", "unsupported"] as const)
        expect(plain(directory)).toContain(
          MCP_INTEGRATION_META[level].label[locale],
        );
      expect(plain(directory)).toContain(
        `${MCP_INTEGRATION_META.direct.label[locale]} 0`,
      );
      expect(plain(directory)).toContain("Streamable HTTP");
      expect(count(directory, 'aria-pressed="true"')).toBe(3);
    });

    test(`${locale}: no popularity figure and no cliche anywhere`, () => {
      expect(text).not.toMatch(FAKE_SOCIAL);
      expect(text).not.toMatch(locale === "en" ? EN_CLICHE : ZH_CLICHE);
      expect(text).not.toMatch(DEAD_ACTION);
    });
  }

  test("the URL's filters are applied in the server render", () => {
    expect(cardSlugs(home("en", "?category=browser-web"))).toEqual([
      "fetch",
      "playwright",
      "chrome-devtools",
    ]);
    expect(cardSlugs(home("en", "?level=unsupported"))).toEqual([
      "brave-search",
      "context7",
    ]);
    expect(
      cardSlugs(home("en", "?transport=streamable-http&category=files-code")),
    ).toEqual(["github"]);
    expect(cardSlugs(home("zh-CN", "?q=playwright"))).toEqual(["playwright"]);
    // An unknown value filters nothing.
    expect(cardSlugs(home("en", "?level=official"))).toHaveLength(12);
  });

  test("an empty result explains itself and offers a way out", () => {
    const html = home("en", "?level=direct");
    expect(cardSlugs(html)).toEqual([]);
    expect(html).toContain("data-empty");
    expect(plain(html)).toContain("No server matches");
    expect(plain(html)).toContain("No entry is marked Direct yet");
    expect(plain(html)).toContain("Clear filters");
    // The official block does not depend on the directory's filters.
    expect(
      between(html, "scenarios", "directory").split("<li data-scenario="),
    ).toHaveLength(7);
  });
});

// ---------------------------------------------------------------------------

describe("/mcp/wanmo", () => {
  for (const locale of LOCALES) {
    const html = wanmo(locale);
    const text = plain(html);
    const copy = MESSAGES[locale].MCP;

    test(`${locale}: the preview banner is explicit and links the live card`, () => {
      expect(count(html, "<h1")).toBe(1);
      expect(html).toContain('data-banner="preview"');
      expect(text).toContain(copy.WANMO.BANNER_TITLE);
      expect(text).toContain("https://mcp.wanmo.ai/mcp");
      expect(text).toContain("@wanmo/mcp-server");
      expect(text).toContain(copy.OFFICIAL);
      expect(text).toContain(copy.PREVIEW);
      expect(html).toContain(
        'href="https://wanmo.ai/.well-known/mcp/server-card.json"',
      );
      // The two hero actions lead somewhere real: the REST block, and keys.
      const cta = (name: string) =>
        html.match(new RegExp(`<a [^>]*data-cta="${name}"[^>]*>`))?.[0] ?? "";
      expect(cta("rest")).toContain('href="#rest"');
      expect(cta("token")).toContain(`href="/${locale}/token"`);
      expect(html).toContain('id="rest"');
      expect(text).not.toMatch(DEAD_ACTION);
    });

    test(`${locale}: seven tools, read-only told apart from paid`, () => {
      const table = html.slice(
        html.indexOf("<table data-tools"),
        html.indexOf("</table>", html.indexOf("<table data-tools")),
      );
      const rows = table.split("<tr data-tool=").slice(1);
      expect(rows).toHaveLength(7);
      for (const [index, row] of rows.entries()) {
        const tool = WANMO_OFFICIAL_MCP.tools[index];
        expect(row).toStartWith(`"${tool.name}" data-access="${tool.access}"`);
        expect(plain(row)).toContain(tool.description[locale]);
        expect(plain(row)).toContain(tool.guard[locale]);
        expect(plain(row)).toContain(`readOnlyHint: ${tool.readOnlyHint}`);
        expect(plain(row)).toContain(
          tool.access === "read-only" ? copy.ACCESS_READ : copy.ACCESS_PAID,
        );
      }
      expect(count(table, 'data-access="read-only"')).toBe(10);
      expect(count(table, 'data-access="paid-write"')).toBe(4);
      for (const guard of WANMO_OFFICIAL_MCP.guardrails) {
        expect(html).toContain(`data-guardrail="${guard.id}"`);
        expect(text).toContain(guard.title[locale]);
        expect(text).toContain(guard.body[locale]);
      }
    });

    test(`${locale}: REST is the selected tab and the only code with Copy`, () => {
      const tabs = [...html.matchAll(/<button[^>]*role="tab"[^>]*>/g)].map(
        (match) => match[0],
      );
      expect(tabs).toHaveLength(8);
      expect(tabs[0]).toContain('aria-selected="true"');
      for (const tab of tabs.slice(1))
        expect(tab).toContain('aria-selected="false"');
      const panels = html.split('role="tabpanel"').slice(1);
      expect(panels).toHaveLength(8);
      const rest = panels[0];
      expect(rest).toContain('data-panel="rest" data-status="today"');
      expect(rest.slice(0, rest.indexOf(">"))).not.toContain("hidden");
      expect(plain(rest)).toContain(copy.WORKS_TODAY);
      expect(plain(rest)).toContain("https://api.wanmo.ai/v1");
      expect(plain(rest)).toContain("WANMO_API_KEY");
      // cURL and TypeScript, each a Copy button over a readable textarea.
      const snippets = buildWanmoRestFallback({ apiUrl: API }, locale).map(
        (snippet) => snippet.code,
      );
      expect(textareas(rest)).toEqual(snippets);
      expect(count(rest, 'data-copy="rest-')).toBe(2);
      expect(count(rest, 'role="status" aria-live="polite"')).toBe(2);
      expect(rest).not.toMatch(/\sdisabled=""/);
      expect(plain(rest)).toContain(
        `${copy.WANMO.COPY_CODE.replace("{name}", "cURL")}`,
      );
      expect(plain(rest)).toContain(
        `${copy.WANMO.COPY_CODE.replace("{name}", "TypeScript")}`,
      );
    });

    test(`${locale}: seven client templates, all Preview, none copyable`, () => {
      const panels = html.split('role="tabpanel"').slice(2);
      const configs = buildWanmoClientConfigs(
        { siteOrigin: "https://wanmo.ai", apiUrl: API },
        "https://wanmo.ai",
      );
      expect(panels).toHaveLength(7);
      for (const [index, panel] of panels.entries()) {
        const config = configs[index];
        const body = panel.slice(0, panel.lastIndexOf("</div>"));
        expect(panel).toContain(
          `data-panel="${config.id}" data-status="preview"`,
        );
        expect(panel.slice(0, panel.indexOf(">"))).toContain('hidden=""');
        expect(plain(body)).toContain(copy.PREVIEW);
        // The template is in the HTML as text, dashed, with no Copy.
        expect(panel).toContain(`<pre data-template="${config.id}"`);
        expect(plain(body)).toContain(config.code[locale].replace(/\s+/g, " "));
        expect(plain(body)).toContain(config.note[locale]);
        expect(plain(body)).toContain(copy.WANMO.TEMPLATE_ONLY);
        expect(body.split("data-stdio")[0]).not.toContain("<textarea");
        expect(body.split("data-stdio")[0]).not.toContain("data-copy=");
        // Its one button leads to the block that works.
        const buttons = body.split("data-stdio")[0].match(/<button[^>]*>/g);
        expect(buttons).toHaveLength(1);
        expect(buttons![0]).toContain("data-go-rest");
        expect(plain(body)).toContain(copy.WANMO.GO_REST);
      }
      // Every tab names its client, and the client's stage.
      for (const client of WANMO_CLIENTS) expect(text).toContain(client.name);
    });

    test(`${locale}: the stdio package is shown as unpublished, without Copy`, () => {
      const block = html.slice(
        html.indexOf("data-stdio"),
        html.indexOf('id="scenarios"'),
      );
      expect(block.slice(0, block.indexOf(">"))).toContain(
        'data-published="false"',
      );
      expect(block).toContain('data-status="preview"');
      expect(plain(block)).toContain("@wanmo/mcp-server@0.1.0");
      expect(block).not.toContain("<button");
      expect(block).not.toContain("<textarea");
    });

    test(`${locale}: six prompts, nine error codes, revocation and safety`, () => {
      const scenarios = between(html, "scenarios", "errors");
      expect(count(scenarios, "<li data-scenario=")).toBe(6);
      expect(textareas(scenarios)).toEqual(
        WANMO_OFFICIAL_MCP.scenarios.map((scenario) => scenario.prompt[locale]),
      );
      expect(count(scenarios, 'data-copy="scenario"')).toBe(6);
      expect(count(scenarios, 'role="status" aria-live="polite"')).toBe(6);

      const errors = between(html, "errors", "revoke");
      expect(
        [...errors.matchAll(/data-error="([A-Z_]+)"/g)].map(
          (match) => match[1],
        ),
      ).toEqual(WANMO_OFFICIAL_MCP.errors.map((error) => error.code));
      for (const error of WANMO_OFFICIAL_MCP.errors) {
        expect(plain(errors)).toContain(error.cause[locale]);
        expect(plain(errors)).toContain(error.fix[locale]);
      }

      const revoke = between(html, "revoke");
      expect(
        [...revoke.matchAll(/data-available="(\w+)"/g)].map(
          (match) => match[1],
        ),
      ).toEqual(["today", "today", "preview"]);
      for (const step of WANMO_OFFICIAL_MCP.revocation)
        expect(plain(revoke)).toContain(step.text[locale]);
      for (const line of WANMO_OFFICIAL_MCP.safety)
        expect(plain(revoke)).toContain(line[locale]);
      expect(hrefsOf(revoke)).toEqual([
        `/${locale}/token`,
        `/${locale}/mcp`,
        `/${locale}/skills`,
      ]);
    });

    test(`${locale}: every internal link is a route that exists`, () => {
      const internal = hrefsOf(html).filter((href) => href.startsWith("/"));
      const allowed = new Set([
        `/${locale}`,
        `/${locale}/mcp`,
        `/${locale}/token`,
        `/${locale}/skills`,
      ]);
      for (const href of internal)
        expect([href, allowed.has(href)]).toEqual([href, true]);
      expect(text).not.toMatch(FAKE_SOCIAL);
      expect(text).not.toMatch(locale === "en" ? EN_CLICHE : ZH_CLICHE);
    });
  }

  test("the page follows the request host and renders the same twice", () => {
    const staging = wanmo("en", "https://test.wanmo.ai");
    expect(staging).toContain(
      'href="https://test.wanmo.ai/.well-known/mcp/server-card.json"',
    );
    expect(staging).not.toContain("https://wanmo.ai/.well-known");
    // The planned endpoint is the apex's mcp subdomain on either host.
    expect(plain(staging)).toContain("https://mcp.wanmo.ai/mcp");
    // Everything host-dependent arrives as a prop, so a second render with
    // the same props is byte-identical: nothing reads window.location.
    expect(wanmo("en", "https://test.wanmo.ai")).toBe(staging);
    for (const file of ["wanmo-mcp-page.tsx", "config-switcher.tsx"]) {
      const source = readFileSync(join(HERE, file), "utf8");
      expect(source).not.toMatch(/window\.location|document\.location/);
    }
    const route = readFileSync(
      join(ROOT, "src/app/[locale]/(navbar)/mcp/wanmo/page.tsx"),
      "utf8",
    );
    expect(route).toContain("await getRequestSiteOrigin()");
  });
});

// ---------------------------------------------------------------------------

describe("/mcp/[slug]", () => {
  for (const locale of LOCALES)
    test(`${locale}: every server page is complete and third-party`, () => {
      for (const server of MCP_SERVERS) {
        const html = detail(server, locale);
        const text = plain(html);
        const hrefs = hrefsOf(html);
        expect(count(html, "<h1")).toBe(1);

        // Breadcrumb: Home > MCP > server.
        const crumb = html.slice(
          html.indexOf('aria-label="Breadcrumb"'),
          html.indexOf("</nav>"),
        );
        expect(hrefsOf(crumb)).toEqual([`/${locale}`, `/${locale}/mcp`]);
        expect(crumb).toContain('aria-current="page"');
        expect(plain(`<nav ${crumb}`)).toContain(server.title);

        // Third-party at the top, with its maintainer named.
        const top = html.slice(0, html.indexOf('id="fit"'));
        expect(top).toContain('data-track="community"');
        expect(top).not.toContain('data-track="official"');
        expect(top).not.toContain(MESSAGES[locale].MCP.OFFICIAL);
        expect(plain(top)).toContain(MESSAGES[locale].MCP.COMMUNITY);
        expect(top).toContain("data-not-official");
        expect(plain(top)).toContain(server.maintainer.name);
        expect(text).toContain(server.summary[locale]);

        // Licence, maintainer and source are external links.
        expect(html).toContain(
          `href="${server.license.url}" target="_blank" rel="noopener noreferrer" data-license="${server.license.spdx}"`,
        );
        expect(hrefs).toContain(mcpSourceUrl(server));
        expect(hrefs).toContain(server.maintainer.url);
        expect(text).toContain(server.pinnedRef.slice(0, 7));
        if (server.package)
          expect(text).toContain(
            `${server.package.name}@${server.package.version}`,
          );

        // Fit, runtime, transports and permissions as badges.
        expect(html).toContain(`data-level="${server.integrationLevel}"`);
        expect(text).toContain(server.wanmoFit[locale]);
        expect(text).toContain(
          MCP_INTEGRATION_META[server.integrationLevel].body[locale],
        );
        const permissions = html.slice(html.indexOf("data-permissions"));
        expect(
          count(
            permissions.slice(0, permissions.indexOf("</div>")),
            '<span class="inline-flex h-6',
          ),
        ).toBe(server.permissions.length);

        // The config: one Copy button over a visible, read-only textarea.
        expect(textareas(html)).toEqual([server.configTemplate.code]);
        expect(count(html, 'data-copy="mcp-config"')).toBe(1);
        expect(count(html, 'role="status" aria-live="polite"')).toBe(1);
        expect(html).toContain("<details open");
        expect(html).toContain("readOnly");
        expect(text).toContain(server.configNote[locale]);

        // Back to the official page (the one official badge here), to the
        // related skills and to the hub.
        const pair = html.slice(html.indexOf("data-wanmo-link") - 200);
        expect(pair).toContain(`href="/${locale}/mcp/wanmo"`);
        expect(count(html, 'data-track="official"')).toBe(1);
        expect(html.indexOf('data-track="official"')).toBeGreaterThan(
          html.indexOf("data-wanmo-link"),
        );
        const internal = hrefs.filter((href) => href.startsWith("/"));
        const allowed = new Set([
          `/${locale}`,
          `/${locale}/mcp`,
          `/${locale}/mcp/wanmo`,
          ...MCP_SLUGS.filter((slug) => slug !== server.slug).map(
            (slug) => `/${locale}/mcp/${slug}`,
          ),
          ...server.relatedSkillSlugs.map(
            (slug) => `/${locale}/skills/${slug}`,
          ),
        ]);
        for (const href of internal)
          expect([href, allowed.has(href)]).toEqual([href, true]);
        for (const slug of server.relatedSkillSlugs) {
          expect(internal).toContain(`/${locale}/skills/${slug}`);
          expect(text).toContain(getSkill(slug)!.title[locale]);
        }
        expect(text).not.toMatch(FAKE_SOCIAL);
        expect(text).not.toMatch(DEAD_ACTION);
      }
    });

  test("an unknown slug is a 404, and wanmo never reaches the lookup", () => {
    const page = readFileSync(
      join(ROOT, "src/app/[locale]/(navbar)/mcp/[slug]/page.tsx"),
      "utf8",
    );
    expect(page).toContain("if (!server) return notFoundMetadata();");
    expect(page).toContain("if (!server) notFound();");
    // The static segment exists next to the dynamic one, so it wins.
    expect(
      readdirSync(join(ROOT, "src/app/[locale]/(navbar)/mcp")).sort(),
    ).toEqual(["[slug]", "page.tsx", "wanmo"]);
    const listPage = readFileSync(
      join(ROOT, "src/app/[locale]/(navbar)/mcp/page.tsx"),
      "utf8",
    );
    expect(listPage).toContain("hasMcpFilterParams(await props.searchParams)");
  });
});

// ---------------------------------------------------------------------------

describe("routing and registry", () => {
  test("the three routes are one English slug in every locale, all public", () => {
    expect(pathnames["/mcp"]).toBe("/mcp");
    expect(pathnames["/mcp/wanmo"]).toBe("/mcp/wanmo");
    expect(pathnames["/mcp/[slug]"]).toBe("/mcp/[slug]");
    const privateAll = [
      ...privateRoutes.static,
      ...privateRoutes.noindex,
      ...privateRoutes.dynamicParents,
    ] as string[];
    for (const route of ["/mcp", "/mcp/wanmo", "/mcp/[slug]"])
      expect(privateAll).not.toContain(route);
  });

  test("the page registry dates the hub", () => {
    expect(getSeoTimestamps("page/mcp")).toEqual({
      published: "2026-11-30",
      modified: "2026-11-30",
    });
  });
});

// ---------------------------------------------------------------------------

describe("navigation: one row at 1280px", () => {
  const bar = (authenticated: boolean) =>
    navigation(authenticated).filter((item) => !item.hidden);

  test("Ecosystem holds MCP, Wanmo MCP and Skills behind one bar slot", () => {
    for (const authenticated of [false, true]) {
      const ecosystem = bar(authenticated).find(
        (item) => item.name === "NAV.ECOSYSTEM",
      );
      expect(ecosystem?.href).toBe("/mcp");
      expect(ecosystem?.submenu?.map((item) => [item.name, item.href])).toEqual(
        [
          ["NAV.MCP", "/mcp"],
          ["NAV.WANMO_MCP", "/mcp/wanmo"],
          ["NAV.SKILLS", "/skills"],
        ],
      );
      // Three pages cost the bar one slot, never three.
      const top = bar(authenticated).map((item) => item.href);
      expect(top).not.toContain("/skills");
      expect(top).not.toContain("/mcp/wanmo");
      expect(top.filter((href) => href === "/mcp")).toHaveLength(1);
    }
  });

  test("the bar stays within nine items and its labels within the row", () => {
    expect(bar(false)).toHaveLength(8);
    expect(bar(true)).toHaveLength(9);
    // The 1280px row, measured in Chrome on the production build
    // (2026-11-30). The bar is 12px mono, upper-cased, 0.12em tracking: a
    // Latin glyph advances 8.64px, a CJK one 13.45px. Items sit a full
    // 28px apart with a 16px spacer at each end. The row is 1216px wide
    // (1280 minus two 32px gutters). The brand (170px) plus the right-hand
    // controls take SIDES.guest of it for a visitor, and SIDES.signedIn
    // once "Log in" and the call to action give way to the account icon.
    const ROW = 1216;
    const SIDES = { guest: 462, signedIn: 318 };
    const GAP = 28;
    const EDGES = 2 * 16;
    const advance = (label: string) =>
      [...label].reduce(
        (sum, char) => sum + (/[\u2e80-\uffff]/.test(char) ? 13.45 : 8.64),
        0,
      );
    // English and Simplified Chinese (the two locales with real copy) fit
    // at FULL spacing, signed in or not: no gap has to shrink for them.
    for (const locale of LOCALES)
      for (const state of ["guest", "signedIn"] as const) {
        const items = bar(state === "signedIn");
        const nav: Record<string, string> = MESSAGES[locale].NAV;
        const width =
          items.reduce(
            (sum, item) => sum + advance(nav[item.name.replace("NAV.", "")]),
            0,
          ) +
          (items.length - 1) * GAP +
          EDGES;
        const room = ROW - SIDES[state];
        expect([locale, state, Math.round(width), width <= room]).toEqual([
          locale,
          state,
          Math.round(width),
          true,
        ]);
      }
    expect(en.NAV.ECOSYSTEM).toBe("Ecosystem");
    expect(zh.NAV.ECOSYSTEM).toBe("生态");
  });

  test("the Ecosystem label is one short word in every locale", () => {
    for (const locale of LOCALE_FILES) {
      const label = all(locale).get("NAV.ECOSYSTEM")!;
      expect([locale, [...label].length <= 12]).toEqual([locale, true]);
    }
  });

  test("nothing in the bar can wrap, overlap or be squeezed onto two lines", () => {
    const source = readFileSync(
      join(ROOT, "src/components/layout/nav/navbar.tsx"),
      "utf8",
    );
    // Both submenu triggers, the plain links and the fallback login link.
    expect(
      source.match(/tracking-\[0\.12em\] whitespace-nowrap/g),
    ).toHaveLength(4);
    // The bar may shrink; what shrinks is the spacers, never a label.
    expect(source).toContain(
      '<div data-nav-bar className="hidden min-w-0 items-center lg:flex">',
    );
    expect(source).toContain(
      'className={cn("min-w-1 shrink", props.edge ? "w-4" : "w-7")}',
    );
    expect(source.match(/<BarGap edge \/>/g)).toHaveLength(2);
    expect(source).toContain("{index > 0 && <BarGap />}");
    expect(source).toContain("{docsItem && <BarGap />}");
    expect(source).toContain('"shrink-0 text-xs font-medium tracking-[0.12em]');
    // The brand and the controls keep their width: a full bar cannot squeeze
    // "Log in" or the call to action onto two lines.
    expect(source).toContain('className="flex shrink-0 items-center gap-2"');
    expect(source).toContain(
      'className="flex shrink-0 items-center gap-2 sm:gap-4"',
    );
    expect(source).not.toContain("flex-wrap");
    const auth = readFileSync(
      join(ROOT, "src/components/layout/nav/nav-auth.tsx"),
      "utf8",
    );
    expect(auth.match(/tracking-wider whitespace-nowrap/g)).toHaveLength(2);
  });

  test("the mobile drawer reaches all three pages", () => {
    const source = readFileSync(
      join(ROOT, "src/components/layout/nav/mobile-nav.tsx"),
      "utf8",
    );
    // The drawer renders the same navigation(), and a submenu as a
    // collapsible group of its links.
    expect(source).toContain("navigation(hydrated && !!authQuery.data)");
    expect(source).toContain("<CollapsibleNavItem");
    expect(source).toContain("props.item.submenu");
  });

  test("the active state tells /mcp from /mcp/wanmo", () => {
    expect(isActiveLink("/mcp", "/mcp", true)).toBe(true);
    expect(isActiveLink("/mcp/wanmo", "/mcp", true)).toBe(false);
    expect(isActiveLink("/mcp/wanmo", "/mcp/wanmo")).toBe(true);
    expect(isActiveLink("/mcp/playwright", "/mcp")).toBe(true);
  });

  test("the footer links the hub and the official page", () => {
    const source = readFileSync(
      join(ROOT, "src/components/layout/nav/footer.tsx"),
      "utf8",
    );
    expect(source).toContain('{ href: "/skills", key: msg("FOOTER.SKILLS") }');
    expect(source).toContain('{ href: "/mcp", key: msg("FOOTER.MCP") }');
    expect(source).toContain(
      '{ href: "/mcp/wanmo", key: msg("FOOTER.WANMO_MCP") }',
    );
  });
});

// ---------------------------------------------------------------------------

describe("design charter (source)", () => {
  const files = readdirSync(HERE)
    .filter((file) => file.endsWith(".tsx") && !file.includes(".test."))
    .map((file) => join(HERE, file));

  test("the folder holds the nine MCP components", () => {
    expect(files).toHaveLength(9);
  });

  for (const [name, pattern] of GATE)
    test(`${name}: 0 hits`, () => {
      for (const file of files)
        expect([file, pattern.test(readFileSync(file, "utf8"))]).toEqual([
          file,
          false,
        ]);
    });

  test("no <Suspense>, no browser storage, no raw Date", () => {
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      expect(source).not.toContain("<Suspense");
      expect(source).not.toMatch(/localStorage|sessionStorage/);
      expect(source).not.toMatch(/new Date\(|Date\.now\(/);
      expect(source).not.toContain("useSearchParams");
    }
  });

  test("/chat takes no --mx- or --wm- token from this work", () => {
    for (const file of [
      "src/components/pages/sidebar/chat/sidebar/workspace-header.tsx",
      "src/components/pages/sidebar/chat/chat-elements.tsx",
    ])
      expect(readFileSync(join(ROOT, file), "utf8")).not.toMatch(/--(mx|wm)-/);
    // The chat tree imports nothing from the MCP pages.
    const walk = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory()
          ? walk(join(dir, entry.name))
          : /\.tsx?$/.test(entry.name)
            ? [join(dir, entry.name)]
            : [],
      );
    for (const file of walk(join(ROOT, "src/components/pages/sidebar/chat")))
      expect([
        file,
        /pages\/navbar\/mcp/.test(readFileSync(file, "utf8")),
      ]).toEqual([file, false]);
  });
});
