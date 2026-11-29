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
  lobechat: "LobeChat",
  risuai: "RisuAI",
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
 * The hero's floating client band, in this order. Each client carries the
 * functional colour its pill glows in: the vendor colour where the product
 * has one, the nearest functional colour for a coloured mark (Cherry Studio),
 * and the theme accent for single-colour marks.
 */
export const HERO_STRIP: readonly { slug: string; tint: Tint }[] = [
  { slug: "claude-code", tint: "anthropic" },
  { slug: "codex", tint: "openai" },
  { slug: "cursor", tint: "accent" },
  { slug: "dsh", tint: "deepseek" },
  { slug: "workbuddy", tint: "google" },
  { slug: "opencode", tint: "accent" },
  { slug: "cherry-studio", tint: "image" },
  { slug: "open-webui", tint: "accent" },
  { slug: "cline", tint: "accent" },
];

export const HERO_STRIP_SLUGS = HERO_STRIP.map((c) => c.slug);

export type HeroStripClient = FeaturedClient & { tint: Tint };

export function heroStripClients(
  guides: readonly SetupGuide[] = SETUP_GUIDES,
): HeroStripClient[] {
  const bySlug = new Map(featuredClients(guides).map((c) => [c.guide.slug, c]));
  return HERO_STRIP.flatMap(({ slug, tint }) => {
    const client = bySlug.get(slug);
    return client ? [{ ...client, tint }] : [];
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
  titleKey: TranslationKey;
  descKey: TranslationKey;
};

const CATEGORY_META: Record<SetupCategory, Omit<CategoryPath, "category">> = {
  coding: {
    icon: "code",
    titleKey: "DOCS_INDEX.PATH_CODING_TITLE",
    descKey: "DOCS_INDEX.PATH_CODING_DESC",
  },
  cli: {
    icon: "terminal",
    titleKey: "DOCS_INDEX.PATH_CLI_TITLE",
    descKey: "DOCS_INDEX.PATH_CLI_DESC",
  },
  general: {
    icon: "message-circle",
    titleKey: "DOCS_INDEX.PATH_GENERAL_TITLE",
    descKey: "DOCS_INDEX.PATH_GENERAL_DESC",
  },
  roleplay: {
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
