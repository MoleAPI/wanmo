import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { SETUP_GUIDES } from "@/components/pages/docs/setup-guides";
import {
  categoryPaths,
  featuredClients,
  HERO_ROTATOR_SLUGS,
  HERO_ROTATOR_STEP_S,
  HERO_STRIP_SLUGS,
  heroRotatorClients,
  heroStripClients,
} from "./featured-clients";
import {
  quickConnectBaseUrl,
  quickConnectEnvSnippet,
  quickConnectSiteUrl,
} from "./quick-connect";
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

  test("hero grid: 1200px container, 7fr/5fr columns, right column centred", () => {
    const hero = read("hero-section.tsx");
    expect(hero).toContain("max-w-[1200px]");
    expect(hero).toContain(
      "lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16",
    );
    expect(hero).toMatch(/className="grid items-center /);
    // The dark-only rain mask hangs off the left column (globals.css).
    expect(hero).toContain('className="hero-copy');
    expect(hero).toContain("overflow-x-clip");
  });

  test("hero DOM order is the mobile stack order (charter 4.5)", () => {
    const hero = read("hero-section.tsx");
    const order = [
      'HOME.HERO.TITLE_LINE1")',
      "<HeroSubtitle />",
      "<HeroValueStrip />",
      "<GetStartedLink",
      'href="/chat"',
      "<HeroStatsGrid />",
      "<QuickConnectCard />",
      "<StatsPanel />",
      "<HeroClientMarquee />",
    ];
    const positions = order.map((tag) => hero.indexOf(tag));
    for (const pos of positions) expect(pos).toBeGreaterThan(-1);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  test("hero title is static, standard sizes, glow only via hero-accent", () => {
    const hero = read("hero-section.tsx");
    expect(hero).not.toContain("ScrambleRotate");
    expect(hero).not.toContain("TITLE_ROTATE");
    expect(hero).not.toContain("matrix-decode");
    expect(hero).toContain('t("HOME.HERO.TITLE_LINE1")');
    expect(hero).toContain('t("HOME.HERO.TITLE_END")');
    expect(hero).toContain(
      "text-4xl font-semibold tracking-tight md:text-5xl md:leading-[1.05] lg:text-6xl",
    );
    expect(hero).toContain('className="hero-accent block"');
    const css = readFileSync(join(dir, "../../../../app/globals.css"), "utf8");
    // The only text glow on the page, and only in the dark theme.
    expect(css.match(/text-shadow:/g) ?? []).toHaveLength(1);
    expect(css).toMatch(
      /\.dark :is\(\.wanmo-shell, \.wanmo-matrix-home\) \.hero-accent \{\s*text-shadow: 0 0 16px rgb\(0 255 136 \/ 0\.25\);/,
    );
  });

  test("hero has exactly two 48px CTAs, stacked full width on mobile, primary first", () => {
    const hero = read("hero-section.tsx");
    expect(hero.match(/matrix-cta\b(?!-)/g) ?? []).toHaveLength(1);
    expect(hero.match(/matrix-cta-ghost/g) ?? []).toHaveLength(1);
    expect(hero.indexOf("matrix-cta ")).toBeLessThan(
      hero.indexOf("matrix-cta-ghost"),
    );
    expect(hero).toContain(
      '"inline-flex h-12 w-full items-center justify-center gap-2 px-6 text-base font-semibold sm:w-auto"',
    );
    expect(hero).toContain("flex flex-col gap-3 sm:mt-10 sm:flex-row");
    expect(hero).toContain('ctaLocation="hero"');
    expect(hero).toMatch(
      /<Link href="\/chat" className=\{`matrix-cta-ghost[\s\S]*?t\("HOME\.HERO\.CTA_WORKSPACE"\)/,
    );
    // No third competing link, no plans link, no decorative badge.
    expect(hero.match(/<Link\b/g) ?? []).toHaveLength(1);
    expect(hero).not.toContain("matrix-link");
    expect(hero).not.toContain('href="/pricing"');
    expect(hero).not.toContain("CTA_SECONDARY");
    expect(hero).not.toContain("HOME.HERO.BADGE");
    expect(hero).not.toContain("matrix-badge");
  });

  test("subtitle carries the product slot inline, no Works with label", () => {
    const subtitle = read("hero-subtitle.tsx");
    expect(subtitle).toContain('t.rich("HOME.HERO.SUBTITLE"');
    expect(subtitle).toContain("product: () => <HeroProductRotator />");
    expect(subtitle).toContain("text-base");
    expect(subtitle).toContain("md:text-lg");
    expect(subtitle).not.toContain("SUBTITLE_COLD");
    const rotator = read("hero-product-rotator.tsx");
    expect(rotator).not.toContain("WORKS_WITH");
  });

  test("three anchors: stacked on mobile, one divided row from md", () => {
    const value = read("hero-value-strip.tsx");
    for (const key of ["MODELS", "MODELS_COLD", "PASSTHROUGH", "FAILOVER"])
      expect(value).toContain(`"HOME.HERO.PILLARS.${key}"`);
    expect(value).toContain("flex flex-col gap-2 text-base");
    expect(value).toContain("md:flex-row");
    expect(value).toContain("md:border-l");
    expect(value).toContain('name="check"');
    expect(value).not.toContain("HOME.HERO.VALUE.");
  });

  test("three borderless counts: no card, no sub-labels, no paid cell", () => {
    const grid = read("hero-stats-grid.tsx");
    expect(grid).not.toContain("matrix-hud-card");
    expect(grid).not.toContain("bg-border");
    expect(grid).not.toContain("HOME.STATS.PAID");
    expect(grid).not.toContain("HOME.STATS.FREE");
    for (const key of ["MODELS", "PROVIDERS", "PROTOCOLS"])
      expect(grid).toContain(`"HOME.STATS.${key}"`);
    expect(grid).toContain("divide-x");
    expect(grid).toContain(
      "font-mono text-2xl font-semibold tabular-nums transition-colors group-hover:text-(--mx-accent) md:text-3xl",
    );
    expect(grid).toContain("text-muted-foreground mt-1 block text-sm");
    // Missing or zero counts are dropped, never shown as a placeholder.
    expect(grid).toContain(".filter((s) => s.value > 0)");
    expect(grid).not.toContain('"-"');
  });

  test("telemetry: plain card linking to /status, hidden without data, tokens only on mobile", () => {
    const panel = read("stats-panel.tsx");
    expect(panel).not.toContain("ENDPOINT_LABEL");
    expect(panel).not.toContain("CopyButton");
    expect(panel).not.toContain("/v1");
    expect(panel).not.toContain("NODE // TELEMETRY");
    expect(panel).not.toContain("matrix-");
    expect(panel).not.toContain("BAR_SEGMENTS");
    expect(panel).not.toContain("animate-pulse");
    expect(panel).not.toContain("HOME.STATS.PANEL.LIVE");
    for (const key of ["TOKENS_SERVED", "REQUESTS", "TOKENS_MIN"])
      expect(panel).toContain(`"HOME.STATS.PANEL.${key}"`);
    expect(panel).toMatch(/<Link\s+href="\/status"/);
    expect(panel).toContain('"HOME.STATS.PANEL.STATUS_LABEL"');
    expect(panel).toContain("if (columns.length === 0) return null;");
    expect(panel).toContain('"hidden flex-1 sm:block"');
    expect(panel).toContain("size-1.5 shrink-0 rounded-full bg-(--mx-accent)");
  });

  test("Quick Connect: one prompt, one Copy, manual setup in a closed disclosure", () => {
    const card = read("quick-connect-card.tsx");
    expect(card).toContain('"HOME.QUICK_CONNECT.PROMPT"');
    expect(card).toContain('"HOME.QUICK_CONNECT.COPY"');
    expect(card).toContain('"HOME.QUICK_CONNECT.COPIED"');
    expect(card).toContain('"HOME.QUICK_CONNECT.MANUAL"');
    expect(card).toContain('"HOME.QUICK_CONNECT.BASE_URL"');
    expect(card).toContain("quickConnectSiteUrl(env.siteOrigin)");
    expect(card).toContain("quickConnectBaseUrl(env.apiUrl)");
    expect(card).toContain("quickConnectEnvSnippet(env.apiUrl)");
    // Default state: the prompt, clamped to four lines, and ONE Copy button.
    expect(card).toContain("line-clamp-4");
    expect(card.match(/<button\b/g) ?? []).toHaveLength(1);
    expect(card).toContain("copyText(t, prompt)");
    // The manual setup is a native disclosure, closed by default.
    expect(card).toContain("<details");
    expect(card).toContain("<summary");
    expect(card).not.toMatch(/<details[^>]*\bopen\b/);
    // No multi-tab SDK clutter.
    expect(card).not.toContain('role="tablist"');
    expect(card).not.toContain("TAB_AI");
    expect(card).not.toContain("TAB_CLI");
    expect(card).toContain("border-border bg-card w-full rounded-lg border");
    expect(card).not.toMatch(/bg-card\/\d/);
    // 44px touch targets on mobile.
    expect(card).toContain("h-11");
    expect(card).toContain("font-mono text-sm");
    expect(card).not.toContain("matrix-hud-card");
  });

  test("hero product slot steps through five clients with icons", () => {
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

  test("client strip is one borderless, hover-pausing 40px row of guide links", () => {
    const strip = read("hero-client-marquee.tsx");
    expect(strip).toContain("heroStripClients()");
    expect(strip).toContain("{protocol}");
    expect(strip).toContain("text-muted-foreground text-xs");
    expect(strip).toContain("marquee-row");
    expect(strip).toContain("marquee-fade");
    expect(strip).toContain("animate-marquee");
    expect(strip).toContain("marquee-dup");
    expect(strip).toContain("href={guide.href}");
    expect(strip).toContain("h-10");
    expect(strip).toContain("size={16}");
    expect(strip).not.toContain("WORKS_WITH");
    expect(strip).not.toContain("matrix-hud-card");
    expect(strip).not.toMatch(/\bborder\b/);
  });

  test("model ticker: 56px row, vendor icon and an explicit unit price per item", () => {
    const ticker = readFileSync(
      join(dir, "../../../elements/fx/model-ticker.tsx"),
      "utf8",
    );
    expect(ticker).toContain("h-14");
    expect(ticker).not.toContain("py-4");
    expect(ticker).toContain("<VendorIcon");
    expect(ticker).toContain("size={16}");
    expect(ticker).toContain("compactUnitPrice(m)");
    expect(ticker).toContain("{model.price}");
    // An unpriced model is dropped, never rendered as a bare id.
    expect(ticker).toContain('price && price !== "-"');
    expect(ticker).toContain("marquee-row");
    expect(ticker).toContain("marquee-dup");
  });

  test("home sections carry no kickers and no terminal chrome", () => {
    for (const file of [
      "hero-section.tsx",
      "integration-banner.tsx",
      "workspace-section.tsx",
      "code-section.tsx",
      "code-tabs-client.tsx",
      "faq-section.tsx",
      "cta-section.tsx",
    ]) {
      const src = read(file);
      expect(src).not.toContain("KICKER");
      expect(src).not.toContain("matrix-kicker");
      expect(src).not.toContain("matrix-term-bar");
      expect(src).not.toContain("matrix-caret");
      expect(src).not.toContain("@matrix:~$");
      expect(src).not.toContain("font-bold");
    }
    expect(existsSync(join(dir, "pricing-section.tsx"))).toBe(false);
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

  test("the hero strip is six high-intent clients with their protocol", () => {
    expect(HERO_STRIP_SLUGS).toHaveLength(6);
    expect(
      heroStripClients().map((c) => [c.name, c.protocol, c.guide.slug]),
    ).toEqual([
      ["Claude Code", "Anthropic", "claude-code"],
      ["Codex", "OpenAI", "codex"],
      ["Cursor", "OpenAI", "cursor"],
      ["DSH", "OpenAI", "dsh"],
      ["WorkBuddy", "OpenAI", "workbuddy"],
      ["Open WebUI", "OpenAI", "open-webui"],
    ]);
    for (const c of heroStripClients())
      expect(c.guide.href).toEqual({
        pathname: "/docs/integrations/[slug]",
        params: { slug: c.guide.slug },
      });
    const guides = SETUP_GUIDES.filter((g) => g.slug !== "cursor");
    expect(heroStripClients(guides).map((c) => c.name)).not.toContain("Cursor");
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

  test("the manual Base URL is <host>/v1 without a double slash", () => {
    expect(quickConnectBaseUrl("https://api.example.dev/")).toBe(
      "https://api.example.dev/v1",
    );
  });

  test("manual setup is three env lines derived from the API host", () => {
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
