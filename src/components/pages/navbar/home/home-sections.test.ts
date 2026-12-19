import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { SETUP_GUIDES } from "@/components/pages/docs/setup-guides";
import {
  categoryPaths,
  featuredClients,
  HERO_ROTATOR_SLUGS,
  HERO_ROTATOR_STEP_S,
  HERO_STRIP_ROWS,
  HERO_STRIP_SLUGS,
  heroRotatorClients,
  heroStripRows,
} from "./featured-clients";
import {
  quickConnectBaseUrl,
  quickConnectEnvSnippet,
  quickConnectSiteUrl,
} from "./quick-connect";
import { quickstartSnippets } from "./quickstart-snippets";
import { buildShellCss, SHELL_THEMES } from "@/lib/theme/shell-themes";

const dir = import.meta.dir;
const read = (name: string) =>
  readFileSync(join(dir, name), "utf8").replaceAll("\r\n", "\n");

describe("home section order", () => {
  const home = read("home.tsx");

  test("renders exactly the seven sections in spec order", () => {
    const order = [
      "<HeroSection />",
      "<ModelGallerySection />",
      "<IntegrationBanner />",
      "<WorkspaceSection />",
      "<CodeSection />",
      "<FaqSection />",
      "<CtaSection />",
    ];
    const positions = order.map((tag) => home.indexOf(tag));
    for (const pos of positions) expect(pos).toBeGreaterThan(-1);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    // Every top-level section tag is one of the seven (the backdrop
    // canvases are not sections).
    const sections = [...home.matchAll(/<([A-Z]\w+) \/>/g)]
      .map((m) => m[1])
      .filter((name) => !name?.endsWith("CanvasLazy"));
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

  test("hero grid: 1200px container, 7fr/5fr columns, right column top-aligned with the H1", () => {
    const hero = read("hero-section.tsx");
    expect(hero).toContain("max-w-[1200px]");
    expect(hero).toContain(
      "lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start lg:gap-16",
    );
    // v2.5 item 1: the card's top edge sits level with the H1, not centred.
    expect(hero).toMatch(/className="grid gap-10 /);
    expect(hero).not.toMatch(/className="grid items-center /);
    // The dark-only rain mask hangs off the left column (globals.css).
    expect(hero).toContain('className="hero-copy');
    expect(hero).toContain("overflow-x-clip");
  });

  test("hero DOM order is the mobile stack order (charter 4.5, spec v2.4)", () => {
    const hero = read("hero-section.tsx");
    const order = [
      'HOME.HERO.TITLE_LINE1")',
      "<ScrambleRotate words={rotate} />",
      "<HeroSubtitle />",
      "<HeroValueStrip />",
      "<GetStartedLink",
      'href="/models"',
      'href="/chat"',
      "<HeroStatsGrid />",
      // Right column: the live card, the receipt printer docked under it.
      "<StatsPanel />",
      "<CallReceiptPrinter />",
      // The two-row client band runs full width under both columns.
      "<HeroClientStrip />",
    ];
    const positions = order.map((tag) => hero.indexOf(tag));
    for (const pos of positions) expect(pos).toBeGreaterThan(-1);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    // Spec v2.4 §6: Quick Connect left the hero for the client section.
    expect(hero).not.toContain("QuickConnectCard");
  });

  test("v2.4 §1: bold two-line display title, the second line rotates in a fixed line box", () => {
    const hero = read("hero-section.tsx");
    expect(hero).toContain('t("HOME.HERO.TITLE_LINE1")');
    expect(hero).toContain('rotateWords(t("HOME.HERO.TITLE_ROTATE"))');
    expect(hero).not.toContain("TITLE_END");
    expect(hero).toContain(
      "font-display text-foreground text-4xl leading-[1.08] font-bold tracking-tight sm:text-5xl md:text-6xl xl:text-7xl",
    );
    // Reserved line height: a word switch never moves the subtitle.
    expect(hero).toContain('className="hero-accent block min-h-[1.15em]"');
    const css = read("../../../../app/globals.css");
    // The only text glow on the page, and only in the dark theme.
    expect(css.match(/text-shadow:/g) ?? []).toHaveLength(1);
    expect(css).toMatch(
      /\.dark :is\(\.wanmo-shell, \.wanmo-matrix-home\) \.hero-accent \{\s*text-shadow: 0 0 18px rgb\(0 255 136 \/ 0\.38\);/,
    );
    const rotate = readFileSync(
      join(dir, "../../../elements/fx/scramble-rotate.tsx"),
      "utf8",
    );
    // Timer only in an effect; reduced motion pins the first phrase.
    expect(rotate).toMatch(/useEffect\(\(\) => \{[\s\S]*setInterval/);
    expect(rotate).toContain("useMediaQuery(REDUCED_MOTION)");
    expect(rotate).toContain("reduced || step === 0 ? current");
    expect(rotate).not.toContain("Math.random");
  });

  test("v2.4 §3: three equal 48px square CTAs, Playground is an outline button with the chat icon", () => {
    const hero = read("hero-section.tsx");
    expect(hero.match(/matrix-cta\b(?!-)/g) ?? []).toHaveLength(1);
    expect(hero.match(/matrix-cta-ghost/g) ?? []).toHaveLength(2);
    expect(hero.indexOf("matrix-cta ")).toBeLessThan(
      hero.indexOf("matrix-cta-ghost"),
    );
    // One shared class: same 48px height, square corners from --radius.
    expect(hero).toContain(
      '"inline-flex h-12 w-full items-center justify-center gap-2 rounded-(--radius) px-6 text-base font-semibold whitespace-nowrap sm:w-auto"',
    );
    expect(hero.match(/\$\{HERO_CTA_CLASS\}/g) ?? []).toHaveLength(3);
    expect(hero).toContain(
      "flex flex-col gap-3 sm:mt-10 sm:flex-row sm:flex-wrap sm:items-center",
    );
    expect(hero).toContain('ctaLocation="hero"');
    expect(hero).toMatch(
      /href="\/models"\s+className=\{`matrix-cta-ghost \$\{HERO_CTA_CLASS\}`\}[\s\S]*?t\("HOME\.HERO\.CTA_MODELS"\)/,
    );
    expect(hero).toMatch(
      /href="\/chat" className=\{`matrix-cta-ghost \$\{HERO_CTA_CLASS\}`\}>\s*<Icon name="message-circle" className="size-4" \/>\s*\{t\("HOME\.HERO\.CTA_WORKSPACE"\)\}/,
    );
    expect(hero).not.toContain("matrix-link");
    expect(hero.match(/<Link\b/g) ?? []).toHaveLength(2);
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

  test("one natural tagline instead of three cells (spec v2.3 §6.5)", () => {
    const value = read("hero-value-strip.tsx");
    expect(value).toContain('"HOME.HERO.TAGLINE"');
    expect(value).toContain('"HOME.HERO.TAGLINE_COLD"');
    expect(value).not.toContain("HOME.HERO.PILLARS");
    expect(value).not.toContain("md:border-l");
    expect(value).not.toContain("<ul");
    // One line of text, wrapping between phrases with accent separators.
    expect(value).toContain("text-base text-(--wm-text-secondary)");
    expect(value).toContain("flex-wrap");
    expect(value).toContain('.split("·")');
    expect(value).toContain("bg-(--mx-accent)");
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

  test("v2.4 §2: live card is the original two tiers, always rendered, nothing else in the box", () => {
    const panel = read("stats-panel.tsx");
    expect(panel).not.toContain("ENDPOINT_LABEL");
    expect(panel).not.toContain("CopyButton");
    expect(panel).not.toContain("/v1");
    expect(panel).not.toContain("NODE // TELEMETRY");
    expect(panel).not.toContain("matrix-");
    expect(panel).not.toContain("BAR_SEGMENTS");
    for (const key of ["TOKENS_SERVED", "REQUESTS", "TOKENS_MIN", "LIVE"])
      expect(panel).toContain(`"HOME.STATS.PANEL.${key}"`);
    // Tier one full width, tier two a 2-column grid split by 1px rules.
    expect(panel).toContain(
      "wm-stats-panel wm-phosphor bg-border border-border flex w-full flex-col gap-px overflow-hidden rounded-(--radius) border",
    );
    expect(panel).toContain('"bg-border grid grid-cols-2 gap-px"');
    expect(panel).toContain('<Icon name="activity"');
    // v2.5 item 1: sizes step down by formatted length (stats-size.ts),
    // never truncated.
    expect(panel).toContain('statNumberClass(tokens, "primary")');
    expect(panel).toContain('statNumberClass(requests, "secondary")');
    expect(panel).toContain('statNumberClass(tpm, "secondary")');
    expect(panel).toContain("font-bold tracking-tight");
    expect(panel).not.toMatch(/truncate text-(xl|2xl|4xl)/);
    // Never hidden: no early return, a zero shows as 0.
    expect(panel).not.toContain("return null");
    expect(panel).not.toContain(".filter(");
    expect(panel).not.toContain("hidden sm:flex");
    // The v2.3 protocol pills and their colour strip are gone.
    for (const name of ['"OpenAI"', '"Anthropic"', '"Gemini"', "wm-pill"])
      expect(panel).not.toContain(name);
    expect(panel).not.toContain("wm-live-card");
    // Status semantic tokens only: no palette classes, no tiny or wide caps.
    expect(panel).toContain("wm-live-dot wm-live-pulse");
    expect(panel).toContain("wm-live-text");
    expect(panel).not.toMatch(/(bg|text)-(green|emerald)-\d/);
    expect(panel).not.toContain("uppercase");
    expect(panel).not.toContain("tracking-widest");
    expect(panel).not.toMatch(/text-\[\d+px\]/);
    expect(panel).toContain('"HOME.STATS.PANEL.STATUS_LABEL"');
    expect(panel).toMatch(/<Link\s+href="\/status"/);
    // Counts tick in useLiveStats' effect, never during render.
    expect(panel).toContain("useLiveStats()");
    const hook = readFileSync(
      join(dir, "../../../../hooks/ui/use-live-stats.ts"),
      "utf8",
    );
    expect(hook).toMatch(/useEffect\(\(\) => \{[\s\S]*setInterval/);
    const css = read("../../../../app/globals.css");
    expect(css).toContain("@keyframes wm-live-pulse");
    expect(css).toMatch(
      /prefers-reduced-motion: reduce\)[\s\S]*\.wm-live-pulse::before \{\s*animation: none;/,
    );
  });

  test("Quick Connect: one prompt, one Copy, manual setup in a closed disclosure", () => {
    const card = read("quick-connect-card.tsx");
    expect(card).toContain('"HOME.QUICK_CONNECT.PROMPT"');
    expect(card).toContain('"HOME.QUICK_CONNECT.COPY"');
    expect(card).toContain('"HOME.QUICK_CONNECT.COPIED"');
    expect(card).toContain('"HOME.QUICK_CONNECT.MANUAL"');
    expect(card).toContain('"HOME.QUICK_CONNECT.BASE_URL"');
    // v2.5 item 4: the origin is a server-resolved prop, never env or window.
    expect(card).toContain("quickConnectSiteUrl(props.siteOrigin)");
    expect(card).toContain("QuickConnectCard(props: { siteOrigin: string })");
    expect(card).not.toContain("env.siteOrigin");
    expect(card).not.toContain("window.location");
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
    // Corners follow --radius (0px in the shell, spec v2.3 §6.6).
    expect(card).toContain("border-border bg-card w-full rounded-lg border");
    expect(card).not.toContain("rounded-none");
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
    const css = read("../../../../app/globals.css");
    expect(css).toContain(
      `animation: hero-rotator ${HERO_ROTATOR_SLUGS.length * HERO_ROTATOR_STEP_S}s`,
    );
    expect(css).toMatch(
      /prefers-reduced-motion: reduce\)\s*\{\s*\.hero-rotator > \*/,
    );
  });

  test("v2.4 §10: two client rows drift in opposite directions, feathered, paused on hover, static under reduced motion", () => {
    const strip = read("hero-client-strip.tsx");
    expect(strip).toContain("heroStripRows()");
    expect(strip).toContain("reverse={i % 2 === 1}");
    expect(strip).toContain('data-reverse={props.reverse ? "" : undefined}');
    expect(strip).toContain("rounded-(--radius)");
    expect(strip).toContain("wm-phosphor");
    expect(strip).toContain("href={guide.href}");
    expect(strip).toContain("<GuideIcon");
    expect(strip).toContain("wm-client-marquee");
    expect(strip).toContain("wm-client-track");
    expect(strip).toContain("wm-glow");
    expect(strip).toContain("hover:-translate-y-0.5");
    expect(strip).toContain('dir="ltr"');
    // The loop copy is invisible to assistive tech and the tab order.
    expect(strip).toContain("aria-hidden={props.duplicate || undefined}");
    expect(strip).toContain("tabIndex={props.duplicate ? -1 : undefined}");
    expect(strip).not.toContain("WORKS_WITH");
    expect(strip).not.toContain("matrix-hud-card");
    expect(strip).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    const css = read("../../../../app/globals.css");
    // Both edges fade through a mask: no logo is ever cut in half.
    expect(css).toContain(
      "mask-image: linear-gradient(\n    to right,\n    transparent,\n    black 8%,\n    black 92%,\n    transparent\n  );",
    );
    expect(css).toContain("-webkit-mask-image: linear-gradient(");
    expect(css).toMatch(
      /\.wm-client-marquee:is\(:hover, :focus-within\)\s*\.wm-client-track \{\s*animation-play-state: paused;/,
    );
    expect(css).toMatch(/\.wm-client-track > \[data-dup\] \{\s*display: none;/);
    expect(css).toMatch(
      /\.wm-client-track\[data-reverse\] \{\s*animation-direction: reverse;/,
    );
    expect(existsSync(join(dir, "hero-client-marquee.tsx"))).toBe(false);
    expect(heroStripRows().map((r) => r.clients.length)).toEqual([9, 9]);
  });

  test("no live model ticker on home (critic v2: it competed with Quick Connect)", () => {
    const home = read("home.tsx");
    expect(home).not.toContain("ModelTicker");
    expect(home).not.toContain("model-ticker");
    expect(existsSync(join(dir, "../../../elements/fx/model-ticker.tsx"))).toBe(
      false,
    );
  });

  test("home sections carry no kickers and no terminal chrome", () => {
    for (const file of [
      "model-gallery-section.tsx",
      "model-showcase-card.tsx",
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
      // Wave-4 1.2: the one bold element of a section is the gallery's
      // verified -XX% badge (the same weight as the receipt's saved total).
      expect(src.match(/font-bold/g) ?? []).toHaveLength(
        file === "model-showcase-card.tsx" ? 1 : 0,
      );
    }
    const badge = read("model-showcase-card.tsx");
    expect(badge.indexOf("font-bold")).toBeGreaterThan(
      badge.indexOf('data-discount-badge=""'),
    );
    expect(badge.indexOf("font-bold")).toBeLessThan(
      badge.indexOf("{`-${price.pct}%`}"),
    );
    // v2.4 §1/§2: otherwise bold only on the display H1 and the live card's
    // counts.
    const hero = read("hero-section.tsx");
    expect(hero).not.toContain("KICKER");
    expect(hero).not.toContain("matrix-kicker");
    expect(hero.match(/font-bold/g) ?? []).toHaveLength(1);
    expect(existsSync(join(dir, "pricing-section.tsx"))).toBe(false);
  });

  test("v2.4 §6: four coloured category cards, then Quick Connect directly below, no icon wall", () => {
    const banner = read("integration-banner.tsx");
    expect(banner).toContain("categoryPaths()");
    expect(banner).not.toContain("featuredClients");
    expect(banner).not.toContain("GuideIcon");
    expect(categoryPaths()).toHaveLength(4);
    // Each card: its tint class, a tinted hairline + top bar, a coloured icon.
    expect(banner).toContain("tintClass(path.tint)");
    expect(banner).toContain("wm-glow wm-bar wm-cat-card");
    expect(banner).toContain('className="size-5 text-(--wm-tint)"');
    expect(new Set(categoryPaths().map((p) => p.tint)).size).toBe(4);
    // Quick Connect sits after the grid, inside the same section.
    expect(banner).toContain("<QuickConnectCard siteOrigin={siteOrigin} />");
    expect(
      banner.indexOf("<QuickConnectCard siteOrigin={siteOrigin} />"),
    ).toBeGreaterThan(banner.indexOf("paths.map("));
    expect(
      banner.indexOf("<QuickConnectCard siteOrigin={siteOrigin} />"),
    ).toBeLessThan(banner.indexOf("</section>"));
    // Semantic tokens in globals.css, never palette classes.
    expect(banner).not.toMatch(
      /(bg|text|border)-(blue|pink|green|amber|emerald|violet|orange)-\d/,
    );
    const css = read("../../../../app/globals.css");
    for (const cat of ["coding", "roleplay", "general", "cli"]) {
      expect(
        css.match(new RegExp(`--wm-cat-${cat}: #[0-9a-f]{6};`, "g")),
      ).toHaveLength(2);
      expect(css).toContain(
        `.wm-tint-${cat} {\n  --wm-tint: var(--wm-cat-${cat});`,
      );
    }
  });

  test("v2.4 §7: the workspace heading says router AND web chat client, with one sentence under it", () => {
    const ws = read("workspace-section.tsx");
    expect(ws).toContain('t("HOME.WORKSPACE.TITLE")');
    expect(ws).toContain('t("HOME.WORKSPACE.SUBTITLE")');
    expect(ws.indexOf("HOME.WORKSPACE.TITLE")).toBeLessThan(
      ws.indexOf("HOME.WORKSPACE.SUBTITLE"),
    );
  });

  test("quickstart separates the heading and subtitle", () => {
    const code = read("code-section.tsx");
    expect(code).toMatch(
      /<h2[^>]*>\s*\{t\("HOME\.HOW_IT_WORKS\.TITLE"\)\}\s*<\/h2>/,
    );
    expect(code).toMatch(
      /<p className="text-base text-\(--wm-text-secondary\) md:text-lg">\s*\{t\("HOME\.HOW_IT_WORKS\.SUBTITLE"\)\}/,
    );
    expect(code).toContain('className="space-y-3"');
  });

  test("home headings share a scale and only the workspace surface is removed", () => {
    for (const file of [
      "model-gallery-section.tsx",
      "integration-banner.tsx",
      "workspace-section.tsx",
      "code-section.tsx",
      "faq-section.tsx",
      "cta-section.tsx",
    ]) {
      const heading = read(file).match(/<h2 className="([^"]+)"/)!;
      expect(heading[1].replace("mb-8 ", "")).toBe(
        "font-display text-foreground text-2xl font-semibold tracking-tight md:text-3xl",
      );
    }
    expect(read("workspace-section.tsx")).toContain(
      '<section className="relative z-10 py-16 lg:py-24">',
    );
    expect(read("faq-section.tsx")).toContain(
      '<section className="matrix-surface relative z-10 py-16 lg:py-24">',
    );
  });

  test("restored modules carry no upstream branding", () => {
    for (const file of [
      "integration-banner.tsx",
      "featured-clients.ts",
      "hero-client-strip.tsx",
      "code-section.tsx",
      "quickstart-snippets.ts",
      "hero-product-rotator.tsx",
      "hero-value-strip.tsx",
      "quick-connect-card.tsx",
      "quick-connect.ts",
      "stats-panel.tsx",
      "model-gallery-section.tsx",
      "model-showcase-card.tsx",
      "model-gallery.ts",
      "call-receipt.ts",
      "call-receipt-printer.tsx",
      "showcase-cover.tsx",
      "../../../elements/fx/scramble-rotate.tsx",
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

  test("v2.4 §10: row one is nine coding agents and CLIs, row two nine desktop and ecosystem clients", () => {
    const rows = heroStripRows();
    expect(rows.map((r) => r.id)).toEqual(["agents", "desktop"]);
    expect(rows[0]?.clients.map((c) => c.name)).toEqual([
      "Claude Code",
      "Codex",
      "Cursor",
      "DSH",
      "WorkBuddy",
      "OpenCode",
      "Cline",
      "Aider",
      "Zed",
    ]);
    expect(rows[1]?.clients.map((c) => c.name)).toEqual([
      "Cherry Studio",
      "Open WebUI",
      "SillyTavern",
      "Chatbox",
      "LobeHub",
      "DSH Desktop",
      "Goose",
      "Amp",
      "Pi",
    ]);
  });

  test("all eighteen band slugs resolve in SETUP_GUIDES and link to their own guide", () => {
    expect(HERO_STRIP_SLUGS).toHaveLength(18);
    expect(new Set(HERO_STRIP_SLUGS).size).toBe(18);
    const slugs = new Set(SETUP_GUIDES.map((g) => g.slug));
    for (const slug of HERO_STRIP_SLUGS) expect(slugs.has(slug)).toBe(true);
    const clients = heroStripRows().flatMap((r) => r.clients);
    expect(clients).toHaveLength(18);
    for (const c of clients) {
      expect(c.guide.href).toEqual({
        pathname: "/docs/integrations/[slug]",
        params: { slug: c.guide.slug },
      });
      expect(c.tint).toBeTruthy();
    }
    // Colourful: the band is not one accent.
    expect(new Set(clients.map((c) => c.tint)).size).toBeGreaterThanOrEqual(8);
    // Rows come straight from the declared lists.
    expect(
      HERO_STRIP_ROWS.flatMap((r) => r.clients.map((c) => c.slug)),
    ).toEqual(clients.map((c) => c.guide.slug));
    const guides = SETUP_GUIDES.filter((g) => g.slug !== "cursor");
    expect(
      heroStripRows(guides).flatMap((r) => r.clients.map((c) => c.name)),
    ).not.toContain("Cursor");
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
    expect(byId.curl).toContain("https://api.wanmo.ai/v1/responses");
    expect(byId.python).toContain('base_url="https://api.wanmo.ai/v1"');
    expect(byId.typescript).toContain('baseURL: "https://api.wanmo.ai/v1"');
    expect(byId.codex).toContain('OPENAI_BASE_URL="https://api.wanmo.ai/v1"');
  });

  test("OpenAI tabs call the Responses API by default (wave-4 §1.3)", () => {
    expect(snippets.map((s) => s.id).slice(0, 3)).toEqual([
      "curl",
      "python",
      "typescript",
    ]);
    expect(byId.curl).toContain("curl https://api.wanmo.ai/v1/responses");
    expect(byId.curl).toContain('"input": "Hello!"');
    expect(byId.python).toContain("client.responses.create(");
    expect(byId.python).toContain("res.output_text");
    expect(byId.typescript).toContain("client.responses.create({");
    expect(byId.typescript).toContain("res.output_text");
    for (const id of ["curl", "python", "typescript"]) {
      expect(byId[id]).not.toContain("chat/completions");
      expect(byId[id]).not.toContain("chat.completions");
      expect(byId[id]).not.toContain('"messages"');
    }
  });

  test("Chat Completions stays as the secondary legacy variant", () => {
    const legacy = Object.fromEntries(snippets.map((s) => [s.id, s.legacy]));
    expect(legacy.curl).toContain(
      "curl https://api.wanmo.ai/v1/chat/completions",
    );
    expect(legacy.python).toContain("client.chat.completions.create(");
    expect(legacy.python).toContain('base_url="https://api.wanmo.ai/v1"');
    expect(legacy.typescript).toContain("client.chat.completions.create({");
    expect(legacy.typescript).toContain('baseURL: "https://api.wanmo.ai/v1"');
    // Same model and key source as the primary call.
    for (const id of ["curl", "python", "typescript"]) {
      expect(legacy[id]).toContain("gpt-x");
      expect(legacy[id]).toContain("WANMO_API_KEY");
      expect(legacy[id]).not.toContain("/responses");
    }
    // Native-protocol and client tabs have no OpenAI legacy form.
    for (const id of ["anthropic-sdk", "claude-code", "codex"])
      expect(legacy[id]).toBeUndefined();
  });

  test("Anthropic and Gemini-native routes are not rewritten to Responses", () => {
    expect(byId["anthropic-sdk"]).toContain("client.messages.create({");
    expect(byId["anthropic-sdk"]).not.toContain("responses");
    expect(byId["claude-code"]).not.toContain("/v1");
    expect(byId["claude-code"]).not.toContain("responses");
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

describe("v2.3 shell: square corners and functional colour", () => {
  const css = read("../../../../app/globals.css");

  test("one variable sets every corner: --radius is 0px in both themes", () => {
    // v2.5 item 3: the shell registry owns --radius (shell-themes.ts).
    expect(SHELL_THEMES.light.radius).toBe("0px");
    expect(SHELL_THEMES.dark.radius).toBe("0px");
    const [light, dark] = buildShellCss().split("}");
    expect(light).toContain("--radius: 0px;");
    expect(dark).toContain("--radius: 0px;");
    // Fixed-value radius utilities are folded onto the variable in the shell.
    expect(css).toMatch(
      /:is\(\.wanmo-shell, \.wanmo-matrix-home\)\s*:is\(\s*\.rounded,\s*\.rounded-xs,\s*\.rounded-xl,[\s\S]*?\{\s*border-radius: var\(--radius\);/,
    );
  });

  test("vendor and modality tokens exist in both themes", () => {
    for (const token of [
      "--wm-vendor-anthropic",
      "--wm-vendor-openai",
      "--wm-vendor-google",
      "--wm-vendor-bytedance",
      "--wm-vendor-deepseek",
      "--wm-mod-text",
      "--wm-mod-image",
      "--wm-mod-video",
      "--wm-mod-audio",
    ]) {
      // Declared once per theme, consumed through a .wm-tint-* class.
      expect(
        css.match(new RegExp(`${token}: #[0-9a-f]{6};`, "g")),
      ).toHaveLength(2);
      expect(css).toContain(`var(${token})`);
    }
  });

  test("new home modules carry no hex colours, no fixed corners", () => {
    for (const file of [
      "hero-client-strip.tsx",
      "stats-panel.tsx",
      "model-gallery-section.tsx",
      "model-showcase-card.tsx",
      "hero-value-strip.tsx",
      "call-receipt-printer.tsx",
      "showcase-cover.tsx",
      "integration-banner.tsx",
    ]) {
      const src = read(file);
      // A colour literal, not an issue number like "React #418".
      expect(src).not.toMatch(
        /#(?:[0-9a-f]{6}|[0-9a-f]{8})\b|#(?=[0-9]*[a-f])[0-9a-f]{3,4}\b/i,
      );
      expect(src).not.toContain("rounded-none");
      expect(src).not.toMatch(/rounded-\[/);
    }
  });

  test("v2.4 §5: two self-advancing rows, text covers on top, the shared one-model covers below", () => {
    const gallery =
      read("model-gallery-section.tsx") + read("model-showcase-card.tsx");
    // Row two draws the very same cover component as /models.
    expect(gallery).toContain("<MultimodalCover");
    expect(gallery).toContain("<TextShowcaseCover");
    expect(gallery).toContain("usePricingBrowseQuery()");
    // The price line comes from one pure helper; the card never works out
    // a percentage itself and never prints the model page's unit sentence.
    expect(
      gallery.match(/<PriceLine\s+price=\{galleryPrice\(model\)\}/g),
    ).toHaveLength(1);
    expect(gallery).not.toContain("PER_MILLION_IN_OUT_UNIT");
    expect(gallery).not.toContain("PRICE_UNIT_LABEL");
    expect(gallery).toContain('"HOME.GALLERY.BROWSE_ALL"');
    expect(gallery).toContain('href="/models"');
    // Every card and cover carries the vendor mark (spec v2.3 §6.9).
    expect(gallery).toContain("<VendorBrand");
    expect(gallery).toContain("<VendorIcon");
    // Carousel: auto-advance in an effect, paused on hover / focus, reduced
    // motion respected, Prev / Next and progress segments.
    expect(gallery).toContain("useMediaQuery(REDUCED_MOTION)");
    expect(gallery).toContain(
      "const autoplay = active && !reduced && !hovered && !focused && n > view.count;",
    );
    expect(gallery).toContain('"HOME.GALLERY.PREV"');
    expect(gallery).toContain('"HOME.GALLERY.NEXT"');
    expect(gallery).toContain('"HOME.GALLERY.GO_TO"');
    expect(gallery).toContain(
      'aria-roledescription={t("HOME.GALLERY.CAROUSEL")}',
    );
    expect(gallery).toContain("snap-x snap-mandatory");
    expect(gallery).toContain("setInterval(tick, SHOWCASE_INTERVAL_MS)");
    // Geometry is never read during render: card 0 on the server.
    expect(gallery).toContain("useState<View>({ first: 0, count: 1 })");
    // The /models table is untouched: the text cover lives in home/.
    expect(existsSync(join(dir, "showcase-cover.tsx"))).toBe(true);
    // Hidden, not a skeleton, when the catalog is empty.
    expect(gallery).toContain(
      "if (gallery.text.length === 0 && gallery.media.length === 0) return null;",
    );
    // The page prefetches the catalog the gallery reads (React #418).
    const page = readFileSync(
      join(dir, "../../../../app/[locale]/(navbar)/(home)/page.tsx"),
      "utf8",
    );
    expect(page).toContain("queryKeys.pricingBrowse()");
  });
});

describe("server / client boundary (v2.4 regression)", () => {
  const ROOT = join(dir, "../../../..");
  const resolve = (spec: string, from: string): string | null => {
    const base = spec.startsWith("@/")
      ? join(ROOT, spec.slice(2))
      : spec.startsWith(".")
        ? join(from, "..", spec)
        : null;
    if (!base) return null;
    for (const ext of [".tsx", ".ts", "/index.ts", "/index.tsx"])
      if (existsSync(base + ext)) return base + ext;
    return null;
  };
  const isClient = (file: string) =>
    /^\s*["']use client["']/.test(readFileSync(file, "utf8"));

  test("no server-rendered home component calls a function exported from a 'use client' module", () => {
    // A server component may RENDER a client component (PascalCase) but not
    // call one of its functions: rotateWords() in scramble-rotate.tsx was a
    // 500 on /en in the production build until it moved to rotate-words.ts.
    const offenders: string[] = [];
    for (const name of [
      "hero-section.tsx",
      "hero-client-strip.tsx",
      "hero-subtitle.tsx",
      "hero-product-rotator.tsx",
      "integration-banner.tsx",
      "workspace-section.tsx",
      "code-section.tsx",
      "home.tsx",
    ]) {
      const file = join(dir, name);
      if (isClient(file)) continue;
      const src = readFileSync(file, "utf8");
      for (const m of src.matchAll(
        /import\s+\{([^}]+)\}\s+from\s+"([^"]+)"/g,
      )) {
        const target = resolve(m[2] ?? "", file);
        if (!target || !isClient(target)) continue;
        for (const raw of (m[1] ?? "").split(",")) {
          const id = raw.trim();
          if (!id || id.startsWith("type ")) continue;
          if (/^[a-z]/.test(id) && new RegExp(`\\b${id}\\(`).test(src))
            offenders.push(`${name}: ${id}() from ${m[2]}`);
        }
      }
    }
    expect(offenders).toEqual([]);
    expect(isClient(join(dir, "../../../elements/fx/rotate-words.ts"))).toBe(
      false,
    );
  });
});
