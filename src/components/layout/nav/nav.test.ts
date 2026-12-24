import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  barNavigation,
  navigation,
  sidebarNavigation,
  toolsNavigation,
} from "./navigation";

const ROOT = join(import.meta.dir, "../../../..");
const I18N = join(ROOT, "public/i18n");
const LOCALES = readdirSync(I18N)
  .filter((file) => file.endsWith(".json"))
  .map((file) => file.replace(/\.json$/, ""));
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");

type Tree = { [key: string]: Tree | string };
const messages = (locale: string): Tree =>
  JSON.parse(readFileSync(join(I18N, `${locale}.json`), "utf8"));
const label = (tree: Tree, key: string): string => {
  let node: Tree | string = tree;
  for (const part of key.split(".")) {
    if (typeof node === "string") break;
    node = node[part];
  }
  if (typeof node !== "string") throw new Error(`no message for ${key}`);
  return node;
};

const names = (authenticated: boolean) =>
  barNavigation(authenticated).map((item) => item.name);

describe("desktop bar: order", () => {
  test("nine items for a visitor, Dashboard first once signed in", () => {
    const guest = [
      "NAV.MODELS",
      "NAV.PRICING",
      "NAV.CHAT",
      "NAV.AI_IMAGE",
      "NAV.AI_VIDEO",
      "NAV.STUDIO",
      "NAV.ECOSYSTEM",
      "NAV.ENTERPRISE",
      "NAV.DOCS",
    ];
    expect(names(false)).toEqual(guest);
    expect(names(true)).toEqual(["NAV.DASHBOARD", ...guest]);
  });

  test("Enterprise sits immediately left of Docs, and Docs is last", () => {
    for (const authenticated of [false, true]) {
      const bar = names(authenticated);
      expect(bar.indexOf("NAV.ENTERPRISE")).toBe(bar.indexOf("NAV.DOCS") - 1);
      expect(bar.at(-1)).toBe("NAV.DOCS");
    }
    // The bar renders barNavigation() in order and moves only Docs, which
    // is already last, so the rendered order is this order.
    const source = read("src/components/layout/nav/navbar.tsx");
    expect(source).toContain("barNavigation(hydrated && !!authQuery.data)");
    expect(source).toContain(
      'navItems.filter((item) => item.name !== "NAV.DOCS")',
    );
  });

  test("Chat, Images, Video and Studio are four direct links", () => {
    for (const authenticated of [false, true]) {
      const bar = barNavigation(authenticated);
      const direct = bar
        .filter((item) =>
          ["/chat", "/ai-image", "/ai-video", "/create"].includes(
            String(item.href),
          ),
        )
        .map((item) => [item.name, item.href, item.submenu]);
      expect(direct).toEqual([
        ["NAV.CHAT", "/chat", undefined],
        ["NAV.AI_IMAGE", "/ai-image", undefined],
        ["NAV.AI_VIDEO", "/ai-video", undefined],
        ["NAV.STUDIO", "/create", undefined],
      ]);
      // None of the four is buried in another item's submenu.
      const nested = bar
        .filter((item) => item.name !== "NAV.DOCS")
        .flatMap((item) => item.submenu ?? [])
        .map((item) => item.href);
      for (const href of ["/chat", "/ai-image", "/ai-video", "/create"])
        expect(nested).not.toContain(href);
    }
  });

  test("only Models, Ecosystem and Docs open a submenu", () => {
    expect(
      barNavigation(true)
        .filter((item) => item.submenu)
        .map((item) => item.name),
    ).toEqual(["NAV.MODELS", "NAV.ECOSYSTEM", "NAV.DOCS"]);
    const models = barNavigation(false).find(
      (item) => item.name === "NAV.MODELS",
    );
    expect(models?.submenu?.map((item) => item.href)).toEqual([
      "/rankings",
      "/compare",
      "/ai-api-model-tester",
    ]);
  });

  test("the labels are the short ones", () => {
    const en = messages("en");
    const zh = messages("zh-CN");
    const keys = ["NAV.CHAT", "NAV.AI_IMAGE", "NAV.AI_VIDEO", "NAV.STUDIO"];
    expect(keys.map((key) => label(en, key))).toEqual([
      "Chat",
      "Images",
      "Video",
      "Studio",
    ]);
    expect(keys.map((key) => label(zh, key))).toEqual([
      "对话",
      "图片",
      "视频",
      "工作台",
    ]);
    expect(label(zh, "NAV.ENTERPRISE")).toBe("企业服务");
    expect(label(zh, "NAV.DOCS")).toBe("文档");
  });
});

describe("desktop bar: one row at 1280px in all 18 locales", () => {
  // 12px mono labels, 0.02em tracking, 24px button padding at xl.
  const ROW = 1216;
  const SIDES = { guest: 430, signedIn: 286 };
  const CHEVRON = 16;
  const GAP_FLOOR = 2;
  const BUTTON_PADDING = 24;
  const advance = (text: string) =>
    [...text].reduce(
      (sum, char) => sum + (/[⺀-￿]/.test(char) ? 12.25 : 7.44),
      0,
    );

  test("there are 18 locales", () => {
    expect(LOCALES).toHaveLength(18);
  });

  for (const locale of LOCALES)
    for (const state of ["guest", "signedIn"] as const)
      test(`${locale} ${state}: the labels fit with separate full-height buttons`, () => {
        const tree = messages(locale);
        const items = barNavigation(state === "signedIn");
        const labels = items.reduce(
          (sum, item) =>
            sum +
            advance(label(tree, item.name)) +
            (item.submenu ? CHEVRON : 0),
          0,
        );
        // items - 1 gaps between items plus one at each end.
        const needed =
          labels +
          items.length * BUTTON_PADDING +
          (items.length + 1) * GAP_FLOOR;
        const room = ROW - SIDES[state];
        expect([Math.round(needed), needed <= room]).toEqual([
          Math.round(needed),
          true,
        ]);
      });

  test("nothing in the bar can wrap, overlap or be squeezed onto two lines", () => {
    const source = read("src/components/layout/nav/navbar.tsx");
    // The submenu trigger class, the plain links and the fallback login link.
    expect(
      source.match(/tracking-\[0\.02em\] whitespace-nowrap/g),
    ).toHaveLength(3);
    expect(source.match(/className=\{SUBMENU_TRIGGER\}/g)).toHaveLength(2);
    // The bar may shrink; what shrinks is the spacers, never a label.
    expect(source.replace(/\s+/g, " ")).toContain(
      'data-nav-bar className="hidden h-full min-w-0 items-stretch lg:flex"',
    );
    expect(source).toContain(
      'className={cn("min-w-0.5 shrink", props.edge ? "w-2" : "w-1")}',
    );
    expect(source.match(/<BarGap edge \/>/g)).toHaveLength(2);
    expect(source).toContain("{index > 0 && <BarGap />}");
    expect(source).toContain("{docsItem && <BarGap />}");
    expect(source).toContain(
      "flex h-full shrink-0 items-center rounded-none px-2.5",
    );
    // The brand and the controls keep their width.
    expect(source).toContain('className="flex shrink-0 items-center gap-2"');
    expect(source).toContain(
      'className="flex shrink-0 items-center gap-2 sm:gap-2"',
    );
    expect(source).not.toContain("flex-wrap");
    expect(
      read("src/components/layout/nav/nav-auth.tsx").match(
        /tracking-wider whitespace-nowrap/g,
      ),
    ).toHaveLength(2);
  });
});

describe("submenu trigger: hover and open feedback", () => {
  const source = read("src/components/layout/nav/navbar.tsx");
  const trigger = source.slice(
    source.indexOf("const SUBMENU_TRIGGER ="),
    source.indexOf("export function Navbar("),
  );

  test("contrasting text and an ice surface on hover and while open", () => {
    for (const token of [
      "hover:text-accent-foreground",
      "hover:bg-accent",
      "data-open:bg-accent",
      "data-open:text-accent-foreground",
      "data-popup-open:bg-accent",
      "data-popup-open:text-accent-foreground",
    ])
      expect(trigger).toContain(token);
    // The old trigger cancelled every surface.
    expect(source).not.toContain("hover:bg-transparent");
    expect(source).not.toContain("data-open:bg-transparent");
  });

  test("full-height feedback has no vertical displacement", () => {
    expect(source).not.toContain("translate-y-");
    expect(trigger).toContain("h-full flex items-center rounded-none");
    expect(trigger).toContain("data-[active=true]:font-semibold");
    expect(
      source.match(/NavigationMenuList className="h-full items-stretch"/g),
    ).toHaveLength(2);
  });

  test("the chevron turns 180deg while open", () => {
    for (const token of [
      "[&>svg]:transition-transform",
      "[&>svg]:duration-150",
      "data-open:[&>svg]:rotate-180",
      "data-popup-open:[&>svg]:rotate-180",
      "motion-reduce:[&>svg]:transition-none",
    ])
      expect(trigger).toContain(token);
    // The chevron itself comes from the primitive.
    expect(read("src/components/ui/navigation-menu.tsx")).toContain(
      'name="chevron-down"',
    );
  });

  test("the surface has explicit button padding", () => {
    expect(trigger).not.toContain("-mx-");
    expect(trigger).toContain(" px-2.5 xl:px-3 ");
  });
});

describe("mobile drawer: every route", () => {
  test("the drawer renders the public navigation", () => {
    const source = read("src/components/layout/nav/mobile-nav.tsx");
    expect(source).toContain("navigation(hydrated && !!authQuery.data)");
    expect(source).toContain("<LoginLink");
    expect(source).toContain('t("NAV.LOG_IN")');
    expect(source).toContain('name: "SIDEBAR.TOKENS"');
    expect(source).not.toContain("barNavigation");
    expect(source).not.toContain("drawerOnly");
    const reachable = navigation(true)
      .filter((item) => !item.hidden)
      .flatMap((item) => [item, ...(item.submenu ?? [])])
      .map((item) => String(item.href));
    for (const href of [
      "/dashboard",
      "/models",
      "/rankings",
      "/compare",
      "/ai-api-model-tester",
      "/chat",
      "/ai-image",
      "/ai-video",
      "/create",
      "/mcp",
      "/mcp/wanmo",
      "/skills",
      "/pricing",
      "/enterprise",
      "/docs/platform",
    ])
      expect(reachable).toContain(href);
  });

  test("every drawer label exists in all 18 locales", () => {
    const keys = navigation(true)
      .filter((item) => !item.hidden && item.name !== "NAV.DOCS")
      .flatMap((item) => [item, ...(item.submenu ?? [])])
      .map((item) => item.name);
    for (const locale of LOCALES) {
      const tree = messages(locale);
      for (const key of keys)
        expect(label(tree, key).trim().length).toBeGreaterThan(0);
    }
  });
});

// The navbar is fixed and 56px tall (h-14), and the (navbar) layout adds no
// top padding of its own, so the first block of every page clears it itself.
describe("fixed navbar: no page starts underneath it", () => {
  const NAVBAR_PX = 56;
  const FIRST_BLOCK: [route: string, file: string, marker: string][] = [
    [
      "/ai-image, /ai-video",
      "src/components/pages/navbar/studio/studio-landing.tsx",
      'cn(WRAP, "scroll-mt-20 pt-24 pb-12 sm:pt-28 lg:pb-16")',
    ],
    [
      "/enterprise",
      "src/components/pages/navbar/enterprise/enterprise.tsx",
      'cn(WRAP, "scroll-mt-20 pt-24 pb-14 sm:pt-28 lg:pb-20")',
    ],
    [
      "/skills",
      "src/components/pages/navbar/skills/skills-list.tsx",
      'cn(WRAP, "pt-24 pb-8 sm:pt-28")',
    ],
    [
      "/skills/[slug]",
      "src/components/pages/navbar/skills/skill-detail.tsx",
      'cn(WRAP, "pt-24 pb-10 sm:pt-28")',
    ],
    [
      "/mcp",
      "src/components/pages/navbar/mcp/mcp-home.tsx",
      "pt-24 pb-10 sm:pt-28",
    ],
    [
      "/mcp/[slug]",
      "src/components/pages/navbar/mcp/mcp-detail.tsx",
      'cn(WRAP, "pt-24 pb-10 sm:pt-28")',
    ],
    [
      "/mcp/wanmo",
      "src/components/pages/navbar/mcp/wanmo-mcp-page.tsx",
      'cn(WRAP, "pt-24 pb-10 sm:pt-28")',
    ],
    [
      "/alternatives/[slug]",
      "src/components/pages/navbar/alternatives/alternative-hero.tsx",
      'cn(WRAP, "scroll-mt-20 pt-24 pb-14 sm:pt-28 lg:pb-20")',
    ],
    [
      "/pricing",
      "src/components/pages/navbar/pricing/pricing.tsx",
      '<section className="relative z-10 pt-24 pb-16 sm:pt-28">',
    ],
  ];

  test("the navbar is fixed and 56px tall", () => {
    const source = read("src/components/layout/nav/navbar.tsx");
    expect(source).toContain("fixed top-0 right-0 left-0 z-50");
    expect(source).toMatch(/<nav className="navbar-scroll[^"\n]* h-14 /);
    expect(source).toContain("flex h-full max-w-[1280px]");
  });

  for (const [route, file, marker] of FIRST_BLOCK)
    test(`${route}: the first block clears the fixed navbar`, () => {
      const source = read(file);
      expect(source).toContain(marker);
      const top = Number(marker.match(/(?<![:\w])pt-(\d+)/)?.[1]) * 4;
      expect(top).toBe(96);
      expect(top - NAVBAR_PX).toBe(40);
      expect(marker).toContain("sm:pt-28");
    });

  test("the home hero keeps its own padding and the layout adds none", () => {
    expect(read("src/components/pages/navbar/home/hero-section.tsx")).toContain(
      "pt-24 pb-12 sm:pt-28 lg:px-10 lg:pt-32 lg:pb-16 xl:pt-36",
    );
    const layout = read("src/app/[locale]/(navbar)/layout.tsx");
    // ContentBoundary's className styles the error fallback only; a padded
    // wrapper here would double the hero's.
    expect(layout).toContain("<SkipLink />");
    expect(layout).toMatch(
      /<main\s+id="main-content"\s+tabIndex=\{-1\}\s+className="bg-background flex-1"/,
    );
    expect(layout).toContain('<ContentBoundary className="pt-24 pb-24">');
  });
});

test("workspace, docs and mobile branding share a 56px header", () => {
  for (const file of [
    "sidebar/sidebar-header.tsx",
    "sidebar/app-sidebar.tsx",
    "docs/docs-tabs.tsx",
    "nav/mobile-nav.tsx",
  ]) {
    const source = read(`src/components/layout/${file}`);
    expect(source).toContain("h-14");
    expect(source).not.toContain("h-12");
    expect(source).not.toContain("height: 47");
  }
});

test("console and tools have separate navigation groups", () => {
  expect(sidebarNavigation().map((i) => i.href)).toEqual([
    "/dashboard",
    "/token",
    "/logs",
    "/billing",
    "/affiliate",
    "/consents",
    "/settings",
  ]);
  expect(sidebarNavigation(true).map((item) => item.href)).toContain(
    "/gift-cards",
  );
  expect(toolsNavigation.map((i) => i.href)).toEqual([
    "/chat",
    "/ai-image",
    "/ai-video",
    "/models",
    "/rankings",
    "/ai-api-model-tester",
    "/docs/platform",
  ]);
});
