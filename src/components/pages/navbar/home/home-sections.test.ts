import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { SETUP_GUIDES } from "@/components/pages/docs/setup-guides";
import {
  categoryPaths,
  featuredClients,
  HERO_ROTATOR_SLUGS,
  HERO_ROTATOR_STEP_S,
  heroRotatorClients,
} from "./featured-clients";
import { quickConnectEnvSnippet, quickConnectSiteUrl } from "./quick-connect";
import { quickstartSnippets } from "./quickstart-snippets";

const dir = import.meta.dir;
const read = (name: string) => readFileSync(join(dir, name), "utf8");

describe("home section order", () => {
  const home = read("home.tsx");

  test("renders exactly the seven sections in spec order", () => {
    const order = [
      "<HeroSection />",
      "<ModelTicker />",
      "<IntegrationBanner />",
      "<WorkspaceSection />",
      "<CodeSection />",
      "<FaqSection />",
      "<CtaSection />",
    ];
    const positions = order.map((tag) => home.indexOf(tag));
    for (const pos of positions) expect(pos).toBeGreaterThan(-1);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    // Every top-level section tag is one of the seven (the backdrop canvas
    // is not a section).
    const sections = [...home.matchAll(/<([A-Z]\w+) \/>/g)]
      .map((m) => m[1])
      .filter((name) => name !== "MatrixRainCanvasLazy");
    expect(sections).toEqual(order.map((tag) => tag.slice(1, -3)));
  });

  test("no plans strip on home, and nothing prefetches plans for it", () => {
    expect(home).not.toContain("PlansStrip");
    expect(existsSync(join(dir, "plans-strip.tsx"))).toBe(false);
    const page = readFileSync(
      join(dir, "../../../../app/[locale]/(navbar)/(home)/page.tsx"),
      "utf8",
    );
    expect(page).not.toContain("getPlansData");
    expect(page).not.toContain("subscriptionPlans");
  });

  test("failover and featured pricing are off the home page", () => {
    expect(home).not.toContain("FailoverSection");
    expect(home).not.toContain("FeaturedPricingSection");
  });

  test("hero: compact stats on the left, telemetry and client strip on the right", () => {
    const hero = read("hero-section.tsx");
    const left = hero.indexOf("lg:col-span-7");
    const right = hero.indexOf("lg:col-span-5");
    const stats = hero.indexOf("<HeroStatsGrid />");
    const panel = hero.indexOf("<StatsPanel />");
    const quick = hero.indexOf("<QuickConnectCard />");
    const strip = hero.indexOf("<HeroClientMarquee />");
    expect(left).toBeGreaterThan(-1);
    expect(stats).toBeGreaterThan(left);
    expect(stats).toBeLessThan(right);
    expect(panel).toBeGreaterThan(right);
    expect(quick).toBeGreaterThan(panel);
    expect(strip).toBeGreaterThan(quick);
    // The grid sits inside the left column, not a full-width row after it.
    expect(hero).not.toMatch(
      /<\/div>\s*<div className="mt-6[^"]*">\s*<HeroStatsGrid/,
    );
  });

  test("hero title is static: no rotating word, no empty trailing span", () => {
    const hero = read("hero-section.tsx");
    expect(hero).not.toContain("ScrambleRotate");
    expect(hero).not.toContain("TITLE_ROTATE");
    expect(hero).toContain('t("HOME.HERO.TITLE_LINE1")');
    expect(hero).toContain('t("HOME.HERO.TITLE_END")');
  });

  test("hero has exactly two CTAs: Get API key (primary) and Playground (secondary)", () => {
    const hero = read("hero-section.tsx");
    expect(hero.match(/matrix-cta\b(?!-)/g) ?? []).toHaveLength(1);
    expect(hero.match(/matrix-cta-ghost/g) ?? []).toHaveLength(1);
    expect(hero).toContain("<GetStartedLink");
    expect(hero).toMatch(
      /<Link\s+href="\/chat"\s+className="matrix-cta-ghost[\s\S]*?t\("HOME\.HERO\.CTA_WORKSPACE"\)/,
    );
    // No third competing link, no plans link, no decorative badge.
    expect(hero.match(/<Link\b/g) ?? []).toHaveLength(1);
    expect(hero).not.toContain("matrix-link");
    expect(hero).not.toContain('href="/pricing"');
    expect(hero).not.toContain("CTA_SECONDARY");
    expect(hero).not.toContain("HOME.HERO.BADGE");
    expect(hero).not.toContain("matrix-badge");
  });

  test("hero carries the one-row three-anchor value strip", () => {
    const hero = read("hero-section.tsx");
    const cta = hero.indexOf("<GetStartedLink");
    const strip = hero.indexOf("<HeroValueStrip />");
    expect(strip).toBeGreaterThan(cta);
    expect(strip).toBeLessThan(hero.indexOf("<HeroStatsGrid />"));
    const value = read("hero-value-strip.tsx");
    for (const anchor of ["CATALOG", "PURE", "FAILOVER"]) {
      expect(value).toContain(`"HOME.HERO.VALUE.${anchor}.TITLE"`);
      expect(value).toContain(`"HOME.HERO.VALUE.${anchor}.DESC"`);
    }
    expect(value).toContain('"HOME.HERO.VALUE.CATALOG.DESC_COLD"');
    expect(value).toContain("sm:grid-cols-3");
  });

  test("telemetry card has no static API base row", () => {
    const panel = read("stats-panel.tsx");
    expect(panel).not.toContain("ENDPOINT_LABEL");
    expect(panel).not.toContain("CopyButton");
    expect(panel).not.toContain("/v1");
    expect(panel).not.toContain("NODE // TELEMETRY");
    for (const key of ["TOKENS_SERVED", "REQUESTS", "TOKENS_MIN"])
      expect(panel).toContain(`"HOME.STATS.PANEL.${key}"`);
  });

  test("Quick Connect: Send to your AI (default) and CLI / SDK tabs", () => {
    const card = read("quick-connect-card.tsx");
    expect(card).toContain('const TABS = ["agent", "cli"] as const');
    expect(card).toContain('useState<QuickConnectTab>("agent")');
    expect(card).toContain('"HOME.QUICK_CONNECT.TAB_AGENT"');
    expect(card).toContain('"HOME.QUICK_CONNECT.TAB_CLI"');
    expect(card).toContain('"HOME.QUICK_CONNECT.PROMPT"');
    expect(card).toContain("quickConnectSiteUrl(env.siteOrigin)");
    expect(card).toContain("quickConnectEnvSnippet(env.apiUrl)");
    expect(card).toContain("<CopyButton");
    expect(card).toContain('role="tablist"');
  });

  test("hero product line steps through five clients with icons", () => {
    const rotator = read("hero-product-rotator.tsx");
    expect(rotator).toContain("heroRotatorClients()");
    expect(rotator).toContain("<GuideIcon");
    expect(rotator).toContain("hero-rotator");
    expect(rotator).toContain("HERO_ROTATOR_STEP_S");
    // The CSS keyframe is timed for exactly this many items.
    expect(HERO_ROTATOR_SLUGS).toHaveLength(5);
    const css = readFileSync(join(dir, "../../../../app/globals.css"), "utf8");
    expect(css).toContain(
      `animation: hero-rotator ${HERO_ROTATOR_SLUGS.length * HERO_ROTATOR_STEP_S}s`,
    );
    expect(css).toMatch(
      /prefers-reduced-motion: reduce\)\s*\{\s*\.hero-rotator > \*/,
    );
  });

  test("compact stats grid caps its width and keeps three cells without :free", () => {
    const grid = read("hero-stats-grid.tsx");
    expect(grid).toContain("max-w-md");
    expect(grid).toContain('"grid-cols-3"');
    expect(grid).not.toContain("md:grid-cols-4");
  });

  test("client strip is one hover-pausing marquee row of guide links", () => {
    const strip = read("hero-client-marquee.tsx");
    expect(strip).toContain("marquee-row");
    expect(strip).toContain("animate-marquee");
    expect(strip).toContain("marquee-dup");
    expect(strip).toContain("featuredClients()");
    expect(strip).toContain("href={guide.href}");
  });

  test("integration banner: four category cards, no client icon wall", () => {
    const banner = read("integration-banner.tsx");
    expect(banner).toContain("categoryPaths()");
    expect(banner).not.toContain("featuredClients");
    expect(banner).not.toContain("GuideIcon");
    expect(categoryPaths()).toHaveLength(4);
  });

  test("restored modules carry no upstream branding", () => {
    for (const file of [
      "integration-banner.tsx",
      "featured-clients.ts",
      "hero-client-marquee.tsx",
      "code-section.tsx",
      "quickstart-snippets.ts",
      "hero-product-rotator.tsx",
      "hero-value-strip.tsx",
      "quick-connect-card.tsx",
      "quick-connect.ts",
    ]) {
      expect(read(file).toLowerCase()).not.toContain(
        ["uno", "router"].join(""),
      );
    }
  });
});

describe("client picker", () => {
  test("every featured client links to a real setup guide", () => {
    const clients = featuredClients();
    expect(clients.length).toBeGreaterThanOrEqual(11);
    const slugs = new Set(SETUP_GUIDES.map((g) => g.slug));
    for (const c of clients) {
      expect(slugs.has(c.guide.slug)).toBe(true);
      expect(c.guide.href).toMatchObject({
        pathname: "/docs/integrations/[slug]",
      });
    }
    const names = clients.map((c) => c.name);
    for (const must of [
      "Claude Code",
      "Cursor",
      "Codex",
      "OpenCode",
      "Cline",
      "Roo Code",
      "Cherry Studio",
      "SillyTavern",
      "Open WebUI",
      "Continue",
      "Aider",
    ])
      expect(names).toContain(must);
  });

  test("a client whose guide is missing is dropped, not linked", () => {
    const guides = SETUP_GUIDES.filter((g) => g.slug !== "cursor");
    expect(featuredClients(guides).map((c) => c.name)).not.toContain("Cursor");
  });

  test("four category paths: Coding / Character & fiction / Chat / CLI", () => {
    expect(categoryPaths().map((p) => p.category)).toEqual([
      "coding",
      "roleplay",
      "general",
      "cli",
    ]);
  });

  test("the hero strip leads with the coding clients and includes Zed", () => {
    const names = featuredClients().map((c) => c.name);
    expect(names.slice(0, 9)).toEqual([
      "Claude Code",
      "Codex",
      "OpenCode",
      "DSH",
      "WorkBuddy",
      "Cline",
      "Roo Code",
      "Cherry Studio",
      "SillyTavern",
    ]);
    expect(names).toContain("Zed");
  });

  test("DSH and WorkBuddy resolve to real setup guides with their own icons", () => {
    const clients = featuredClients();
    for (const slug of ["dsh", "workbuddy"]) {
      const client = clients.find((c) => c.guide.slug === slug);
      expect(client).toBeDefined();
      expect(client?.guide.href).toEqual({
        pathname: "/docs/integrations/[slug]",
        params: { slug },
      });
      expect(client?.guide.logoSrc).toBe(`/images/icons/${slug}.svg`);
      expect(client?.guide.logoMono).toBe(true);
      const svg = readFileSync(
        join(dir, `../../../../../public/images/icons/${slug}.svg`),
        "utf8",
      );
      expect(svg).toContain("currentColor");
      expect(svg).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    }
  });

  test("the rotator list is Claude Code / Codex / OpenCode / DSH / WorkBuddy", () => {
    expect(heroRotatorClients().map((c) => c.name)).toEqual([
      "Claude Code",
      "Codex",
      "OpenCode",
      "DSH",
      "WorkBuddy",
    ]);
  });
});

describe("three-step quickstart snippets", () => {
  const snippets = quickstartSnippets({
    apiUrl: "https://api.wanmo.ai/",
    textModel: "gpt-x",
    anthropicModel: "claude-x",
    keyVar: "WANMO_API_KEY",
  });
  const byId = Object.fromEntries(snippets.map((s) => [s.id, s.code]));

  test("OpenAI-style clients use <host>/v1", () => {
    expect(byId.curl).toContain("https://api.wanmo.ai/v1/chat/completions");
    expect(byId.python).toContain('base_url="https://api.wanmo.ai/v1"');
    expect(byId.typescript).toContain('baseURL: "https://api.wanmo.ai/v1"');
    expect(byId.codex).toContain('OPENAI_BASE_URL="https://api.wanmo.ai/v1"');
  });

  test("Anthropic-style clients use the root host", () => {
    expect(byId["anthropic-sdk"]).toContain('baseURL: "https://api.wanmo.ai"');
    expect(byId["claude-code"]).toContain(
      'ANTHROPIC_BASE_URL="https://api.wanmo.ai"',
    );
  });

  test("the key comes from the env var, never inline", () => {
    for (const code of Object.values(byId))
      expect(code).toContain("WANMO_API_KEY");
  });
});

describe("Quick Connect copy", () => {
  test("the prompt points at <siteUrl>/llms.txt without a double slash", () => {
    expect(quickConnectSiteUrl("https://wanmo.ai/")).toBe("https://wanmo.ai");
    expect(quickConnectSiteUrl("https://example.dev")).toBe(
      "https://example.dev",
    );
  });

  test("CLI / SDK is three env lines derived from the API host", () => {
    const lines = quickConnectEnvSnippet("https://api.example.dev/").split(
      "\n",
    );
    expect(lines).toEqual([
      'export OPENAI_BASE_URL="https://api.example.dev/v1"',
      'export ANTHROPIC_BASE_URL="https://api.example.dev"',
      'export OPENAI_API_KEY="sk-..."',
    ]);
  });
});
