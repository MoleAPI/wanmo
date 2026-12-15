import {
  CATEGORY_ORDER,
  SETUP_GUIDES,
  type SetupCategory,
  type SetupGuide,
} from "@/components/pages/docs/setup-guides";
import type { Tint } from "@/components/elements/brand/tint";
import type { TranslationKey } from "@/lib/config/constants";
import type { IconName } from "@/lib/config/icon-map";

/** Product names are brands, not copy, so they are not translated. */
export const FEATURED_CLIENT_NAMES: Readonly<Record<string, string>> = {
  "claude-code": "Claude Code",
  codex: "Codex",
  opencode: "OpenCode",
  dsh: "DSH",
  workbuddy: "WorkBuddy",
  cline: "Cline",
  "roo-code": "Roo Code",
  "cherry-studio": "Cherry Studio",
  sillytavern: "SillyTavern",
  cursor: "Cursor",
  zed: "Zed",
  "kilo-code": "Kilo Code",
  "open-webui": "Open WebUI",
  "continue-dev": "Continue",
  aider: "Aider",
  "gemini-cli": "Gemini CLI",
  openclaw: "OpenClaw",
  // The product now ships as LobeHub; the guide slug keeps its old name.
  lobechat: "LobeHub",
  risuai: "RisuAI",
  chatbox: "Chatbox",
  "dsh-desktop": "DSH Desktop",
  goose: "Goose",
  amp: "Amp",
  pi: "Pi",
};

export type FeaturedClient = {
  name: string;
  guide: SetupGuide;
};

/** Featured clients in display order, each backed by a real setup guide, so
 *  every icon links to a page that exists. */
export function featuredClients(
  guides: readonly SetupGuide[] = SETUP_GUIDES,
): FeaturedClient[] {
  const bySlug = new Map(guides.map((g) => [g.slug, g]));
  return Object.entries(FEATURED_CLIENT_NAMES).flatMap(([slug, name]) => {
    const guide = bySlug.get(slug);
    return guide ? [{ name, guide }] : [];
  });
}

/**
 * The hero's floating client band (spec v2.4 §10): two rows that drift in
 * opposite directions. Row one is coding agents and CLIs, row two desktop
 * chat apps and the wider agent ecosystem. Each client carries the
 * functional colour its card glows in: the vendor colour where the product
 * has one, the nearest functional colour for a coloured mark, and the theme
 * accent for single-colour marks. Every slug must resolve in SETUP_GUIDES
 * (home-sections.test.ts checks all eighteen).
 */
export const HERO_STRIP_ROWS = [
  {
    id: "agents",
    clients: [
      { slug: "claude-code", tint: "anthropic" },
      { slug: "codex", tint: "openai" },
      { slug: "cursor", tint: "accent" },
      { slug: "dsh", tint: "deepseek" },
      { slug: "workbuddy", tint: "google" },
      { slug: "opencode", tint: "accent" },
      { slug: "cline", tint: "text" },
      { slug: "aider", tint: "audio" },
      { slug: "zed", tint: "google" },
    ],
  },
  {
    id: "desktop",
    clients: [
      { slug: "cherry-studio", tint: "image" },
      { slug: "open-webui", tint: "accent" },
      { slug: "sillytavern", tint: "bytedance" },
      { slug: "chatbox", tint: "text" },
      { slug: "lobechat", tint: "video" },
      { slug: "dsh-desktop", tint: "deepseek" },
      { slug: "goose", tint: "accent" },
      { slug: "amp", tint: "anthropic" },
      { slug: "pi", tint: "audio" },
    ],
  },
] as const satisfies readonly {
  id: string;
  clients: readonly { slug: string; tint: Tint }[];
}[];

export type HeroStripRowId = (typeof HERO_STRIP_ROWS)[number]["id"];

export const HERO_STRIP_SLUGS: readonly string[] = HERO_STRIP_ROWS.flatMap(
  (row) => row.clients.map((c) => c.slug),
);

export type HeroStripClient = FeaturedClient & { tint: Tint };

export type HeroStripRow = {
  id: HeroStripRowId;
  clients: HeroStripClient[];
};

/** Both rows, each client backed by its real guide. A client whose guide is
 *  missing is dropped, an empty row with it. */
export function heroStripRows(
  guides: readonly SetupGuide[] = SETUP_GUIDES,
): HeroStripRow[] {
  const bySlug = new Map(featuredClients(guides).map((c) => [c.guide.slug, c]));
  return HERO_STRIP_ROWS.flatMap(({ id, clients }) => {
    const resolved = clients.flatMap(({ slug, tint }) => {
      const client = bySlug.get(slug);
      return client ? [{ ...client, tint }] : [];
    });
    return resolved.length > 0 ? [{ id, clients: resolved }] : [];
  });
}

/** The hero's "Works with" line steps through these, in this order. */
export const HERO_ROTATOR_SLUGS = [
  "claude-code",
  "codex",
  "opencode",
  "dsh",
  "workbuddy",
] as const;

/** Seconds each rotator item stays up. globals.css `.hero-rotator` runs one
 *  cycle in HERO_ROTATOR_SLUGS.length * this (12.5s). */
export const HERO_ROTATOR_STEP_S = 2.5;

export function heroRotatorClients(
  guides: readonly SetupGuide[] = SETUP_GUIDES,
): FeaturedClient[] {
  const bySlug = new Map(featuredClients(guides).map((c) => [c.guide.slug, c]));
  return HERO_ROTATOR_SLUGS.flatMap((slug) => {
    const client = bySlug.get(slug);
    return client ? [client] : [];
  });
}

export type CategoryPath = {
  category: SetupCategory;
  icon: IconName;
  /** Spec v2.4 §6: each path card has its own colour (icon, hairline, top
   *  bar), from the `--wm-cat-*` tokens in globals.css. */
  tint: Tint;
  titleKey: TranslationKey;
  descKey: TranslationKey;
};

const CATEGORY_META: Record<SetupCategory, Omit<CategoryPath, "category">> = {
  coding: {
    tint: "coding",
    icon: "code",
    titleKey: "DOCS_INDEX.PATH_CODING_TITLE",
    descKey: "DOCS_INDEX.PATH_CODING_DESC",
  },
  cli: {
    tint: "cli",
    icon: "terminal",
    titleKey: "DOCS_INDEX.PATH_CLI_TITLE",
    descKey: "DOCS_INDEX.PATH_CLI_DESC",
  },
  general: {
    tint: "general",
    icon: "message-circle",
    titleKey: "DOCS_INDEX.PATH_GENERAL_TITLE",
    descKey: "DOCS_INDEX.PATH_GENERAL_DESC",
  },
  roleplay: {
    tint: "roleplay",
    icon: "drama",
    titleKey: "DOCS_INDEX.PATH_ROLEPLAY_TITLE",
    descKey: "DOCS_INDEX.PATH_ROLEPLAY_DESC",
  },
};

/** Home order is Coding agents / Character & fiction / Chat clients / CLI
 *  tools; any category the docs index adds later is appended rather than
 *  dropped. */
const HOME_CATEGORY_ORDER: SetupCategory[] = [
  "coding",
  "roleplay",
  "general",
  "cli",
];

export function categoryPaths(): CategoryPath[] {
  const order = [
    ...HOME_CATEGORY_ORDER,
    ...CATEGORY_ORDER.filter((c) => !HOME_CATEGORY_ORDER.includes(c)),
  ];
  return order.map((category) => ({ category, ...CATEGORY_META[category] }));
}
