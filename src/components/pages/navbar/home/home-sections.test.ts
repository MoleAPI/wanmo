import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SETUP_GUIDES } from "@/components/pages/docs/setup-guides";
import { categoryPaths, featuredClients } from "./featured-clients";
import { quickstartSnippets } from "./quickstart-snippets";

const dir = import.meta.dir;
const read = (name: string) => readFileSync(join(dir, name), "utf8");

describe("home section order", () => {
  const home = read("home.tsx");

  test("renders the eight sections in spec order", () => {
    const order = [
      "<HeroSection />",
      "<ModelTicker />",
      "<IntegrationBanner />",
      "<PlansStrip />",
      "<WorkspaceSection />",
      "<CodeSection />",
      "<FaqSection />",
      "<CtaSection />",
    ];
    const positions = order.map((tag) => home.indexOf(tag));
    for (const pos of positions) expect(pos).toBeGreaterThan(-1);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  test("failover and featured pricing are off the home page", () => {
    expect(home).not.toContain("FailoverSection");
    expect(home).not.toContain("FeaturedPricingSection");
  });

  test("hero keeps its live telemetry", () => {
    const hero = read("hero-section.tsx");
    expect(hero).toContain("<StatsPanel />");
    expect(hero).toContain("<HeroStatsGrid />");
  });

  test("restored modules carry no upstream branding", () => {
    for (const file of [
      "integration-banner.tsx",
      "featured-clients.ts",
      "code-section.tsx",
      "quickstart-snippets.ts",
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

  test("four category paths in Coding / CLI / General / Roleplay order", () => {
    expect(categoryPaths().map((p) => p.category)).toEqual([
      "coding",
      "cli",
      "general",
      "roleplay",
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
