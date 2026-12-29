import { ECOSYSTEM_DOCS } from "@/components/pages/docs/doc-registry";
import { CHAT_DOCS } from "@/components/pages/docs/chat/chat-docs";
import { PLATFORM_DOCS } from "@/components/pages/docs/platform/platform-docs";
import { SETUP_GUIDES } from "@/components/pages/docs/setup-guides";
import { TERMS_VERSION } from "@/i18n/terms-version";
import {
  BlogEntry,
  DocEntry,
  PriorityEntry,
  SectionPriorities,
} from "@/lib/types";

// New guide/doc = add its date here; bump `updated` on real content edits only.
const GUIDE_DATES: Record<string, string> = {
  qoder: "2026-12-21",
  openwork: "2026-12-21",
  "t3-code": "2026-12-21",
  "factory-droid": "2026-12-21",
  zeroclaw: "2026-12-21",
  litellm: "2026-12-21",
  dify: "2026-12-21",
  rikkahub: "2026-12-21",
  kelivo: "2026-12-21",
  tavo: "2026-12-21",
  freebuff: "2026-12-21",
  chatwise: "2026-12-21",
  "claude-mem": "2026-12-21",
  junie: "2026-12-21",
  dyad: "2026-12-21",
  nanobrowser: "2026-12-21",
  lumiverse: "2026-12-21",
  voxta: "2026-12-21",
  openpencil: "2026-12-22",
  hammerai: "2026-12-22",
  openhands: "2026-12-22",
  zcode: "2026-12-22",
  portkey: "2026-12-22",
  "msty-go": "2026-12-22",
  openfic: "2026-12-22",
  tauritavern: "2026-12-22",
  airi: "2026-12-22",
  "vibe-tavern": "2026-12-22",
  yumina: "2026-12-22",
  "read-frog": "2026-12-22",
  "immersive-translate": "2026-12-22",
  onyx: "2026-12-22",
  astrbot: "2026-12-22",
  qwenpaw: "2026-12-22",
  "kiss-translator": "2026-12-22",
  "agent-zero": "2026-12-22",
  deeptutor: "2026-12-22",
  mantella: "2026-12-22",
  aiderdesk: "2026-12-22",
  "claude-code": "2026-02-26",
  codex: "2026-03-23",
  "gemini-cli": "2026-03-22",
  openclaw: "2026-02-26",
  "cc-switch": "2026-03-27",
  sillytavern: "2026-04-23",
  "janitor-ai": "2026-04-23",
  risuai: "2026-04-23",
  chub: "2026-04-23",
  hermes: "2026-05-29",
  librechat: "2026-07-05",
  "open-webui": "2026-07-05",
  lobechat: "2026-07-05",
  anythingllm: "2026-07-05",
  "cherry-studio": "2026-07-05",
  typingmind: "2026-07-05",
  boltai: "2026-07-05",
  "page-assist": "2026-07-05",
  chatbox: "2026-07-05",
  "big-agi": "2026-07-05",
  opencode: "2026-07-05",
  "kilo-code": "2026-07-05",
  zed: "2026-07-05",
  cline: "2026-07-05",
  "roo-code": "2026-07-05",
  "continue-dev": "2026-07-05",
  aider: "2026-07-05",
  cursor: "2026-11-13",
  "github-copilot": "2026-11-13",
  n8n: "2026-11-13",
  jan: "2026-11-13",
  msty: "2026-11-13",
  "obsidian-copilot": "2026-11-13",
  agnai: "2026-11-13",
  dsh: "2026-11-29",
  "dsh-desktop": "2026-11-29",
  workbuddy: "2026-11-29",
  amp: "2026-11-29",
  goose: "2026-11-29",
  pi: "2026-11-29",
  "pi-roam": "2026-12-23",
};

function guideDate(slug: string): string {
  const date = GUIDE_DATES[slug];
  if (!date) throw new Error(`GUIDE_DATES missing entry for "${slug}"`);
  return date;
}

const GUIDE_UPDATED: Record<string, string> = {
  "janitor-ai": "2026-12-28",
  "claude-code": "2026-11-29",
  codex: "2026-11-29",
  "gemini-cli": "2026-11-29",
  sillytavern: "2026-12-21",
  chatbox: "2026-11-29",
  opencode: "2026-12-20",
  "cherry-studio": "2026-12-21",
  jan: "2026-12-21",
  anythingllm: "2026-12-21",
  "roo-code": "2026-12-20",
  hermes: "2026-12-23",
  "kilo-code": "2026-12-23",
  goose: "2026-12-23",
  zed: "2026-12-23",
  cline: "2026-12-23",
  agnai: "2026-12-23",
  amp: "2026-12-23",
  "big-agi": "2026-12-23",
  dsh: "2026-12-23",
  "dsh-desktop": "2026-12-23",
  workbuddy: "2026-12-23",
  msty: "2026-12-23",
  "github-copilot": "2026-12-23",
};

const PRIORITY_GUIDES = new Set([
  "claude-code",
  "codex",
  "cursor",
  "cline",
  "opencode",
]);

const GUIDE_ENTRIES = SETUP_GUIDES.map((guide): DocEntry => ({
  slug: `docs/integrations/${guide.slug}`,
  path: guide.href,
  i18nPrefix: guide.i18nPrefix,
  date: guideDate(guide.slug),
  updated: GUIDE_UPDATED[guide.slug],
  priority:
    guide.slug === "janitor-ai"
      ? 0.6
      : PRIORITY_GUIDES.has(guide.slug)
        ? 0.9
        : 0.7,
  changeFrequency: "weekly",
}));

const CHAT_PLATFORM_DOCS_DATE = "2026-07-05";

const CHAT_DOC_DATES: Record<string, string> = {
  "janitorai-import": "2026-09-02",
  theme: "2026-09-14",
};

const CHAT_DOC_ENTRIES = CHAT_DOCS.map((doc): DocEntry => ({
  slug: `docs/chat/${doc.slug}`,
  path: doc.href,
  i18nPrefix: doc.i18nPrefix,
  date: CHAT_DOC_DATES[doc.slug] ?? CHAT_PLATFORM_DOCS_DATE,
  priority: 0.7,
  changeFrequency: "weekly",
}));

const PLATFORM_DOC_DATES: Record<string, string> = {
  notifications: "2026-07-19",
  "group-pinning": "2026-07-19",
  "platform-api": "2026-09-15",
  consents: "2026-10-20",
};

const PLATFORM_DOC_UPDATED: Record<string, string> = {
  "models-and-pricing": "2026-12-28",
  notifications: "2026-12-28",
  "group-pinning": "2026-12-28",
  "platform-api": "2026-12-28",
  consents: "2026-12-28",
  "errors-and-rate-limits": "2026-12-28",
  "account-and-billing": "2026-12-28",
};

const PLATFORM_DOC_ENTRIES = PLATFORM_DOCS.map((doc): DocEntry => ({
  slug: `docs/platform/${doc.slug}`,
  path: doc.href,
  i18nPrefix: doc.i18nPrefix,
  date: PLATFORM_DOC_DATES[doc.slug] ?? CHAT_PLATFORM_DOCS_DATE,
  updated: PLATFORM_DOC_UPDATED[doc.slug],
  priority: 0.7,
  changeFrequency: "weekly",
}));

export const DOCS_REGISTRY: readonly DocEntry[] = [
  {
    slug: "docs/integrations",
    path: "/docs/integrations",
    i18nPrefix: "DOCS_INDEX",
    date: "2026-02-22",
    updated: "2026-07-10",
    priority: 0.8,
    changeFrequency: "daily",
  },
  {
    slug: "docs/chat",
    path: "/docs/chat",
    i18nPrefix: "DOCS_CHAT.INDEX",
    date: "2026-07-05",
    priority: 0.8,
    changeFrequency: "weekly",
  },
  {
    slug: "docs/platform",
    path: "/docs/platform",
    i18nPrefix: "DOCS_PLATFORM.INDEX",
    date: "2026-07-05",
    priority: 0.8,
    changeFrequency: "weekly",
  },
  ...ECOSYSTEM_DOCS.map((doc): DocEntry => ({
    slug: `docs/${doc.slug}`,
    path: doc.href,
    i18nPrefix: doc.i18nPrefix,
    date: "2026-12-01",
    priority: 0.7,
    changeFrequency: "weekly",
  })),
  ...GUIDE_ENTRIES,
  ...CHAT_DOC_ENTRIES,
  ...PLATFORM_DOC_ENTRIES,
];

export const LEGAL_REGISTRY = [
  { slug: "legal/privacy", date: "2026-03-07", updated: "2026-10-20" },
  { slug: "legal/terms", date: "2026-03-07", updated: TERMS_VERSION },
  { slug: "legal/refund", date: "2026-06-17" },
  { slug: "legal/aup", date: "2026-06-30", updated: "2026-12-23" },
  { slug: "legal/impressum", date: "2026-10-14" },
] as const satisfies readonly {
  slug: `legal/${string}`;
  date: string;
  updated?: string;
}[];

// Search guides ship in English and Simplified Chinese first. Add a locale
// here only once its translation is real (it is then indexed and hreflang'd).
const GUIDE_LOCALES = ["en", "zh-CN"] as const;

export const BLOG_REGISTRY = [
  {
    slug: "codex-key-alternatives",
    date: "2026-11-29",
    tags: ["guide", "product"],
    i18nKey: "BLOG.POSTS.CODEX_KEY_ALTERNATIVES",
    priority: 0.8,
    changeFrequency: "monthly",
    category: "product",
    wordCount: 640,
    locales: GUIDE_LOCALES,
    schema: "TechArticle",
    headings: [
      { id: "choose", i18nLeaf: "H_CHOOSE", level: 2 },
      { id: "verify", i18nLeaf: "H_VERIFY", level: 2 },
      { id: "bill", i18nLeaf: "H_BILL", level: 2 },
      { id: "safety", i18nLeaf: "H_SAFETY", level: 2 },
    ],
  },
  {
    slug: "dsh-api-cost",
    date: "2026-11-29",
    tags: ["guide", "product"],
    i18nKey: "BLOG.POSTS.DSH_API_COST",
    priority: 0.8,
    changeFrequency: "monthly",
    category: "product",
    wordCount: 620,
    locales: GUIDE_LOCALES,
    schema: "TechArticle",
    headings: [
      { id: "need", i18nLeaf: "H_NEED", level: 2 },
      { id: "free", i18nLeaf: "H_FREE", level: 2 },
      { id: "paid", i18nLeaf: "H_PAID", level: 2 },
      { id: "verify", i18nLeaf: "H_VERIFY", level: 2 },
    ],
  },
  {
    slug: "claude-native-gateway",
    date: "2026-11-29",
    tags: ["guide", "engineering"],
    i18nKey: "BLOG.POSTS.CLAUDE_NATIVE_GATEWAY",
    priority: 0.8,
    changeFrequency: "monthly",
    category: "engineering",
    wordCount: 550,
    locales: GUIDE_LOCALES,
    schema: "TechArticle",
    headings: [
      { id: "what", i18nLeaf: "H_WHAT", level: 2 },
      { id: "how", i18nLeaf: "H_HOW", level: 2 },
      { id: "read", i18nLeaf: "H_READ", level: 2 },
      { id: "pay", i18nLeaf: "H_PAY", level: 2 },
    ],
  },
] as const satisfies readonly BlogEntry[];

export type BlogSlug = (typeof BLOG_REGISTRY)[number]["slug"];

// Marketing pages outside docs, blog and legal that still publish a date
// (sitemap lastmod, WebPage JSON-LD). Bump `updated` on real copy edits only.
export const PAGE_REGISTRY = [
  { slug: "page/enterprise", date: "2026-11-30" },
  // Alternative pages: `updated` moves with real copy or evidence edits,
  // never with a price refresh.
  { slug: "page/alternatives/openrouter-alternative", date: "2026-11-30" },
  { slug: "page/alternatives/fal-ai-alternative", date: "2026-11-30" },
  { slug: "page/alternatives/replicate-alternative", date: "2026-11-30" },
  // Multimodal landing pages. `updated` moves with copy or demo manifest
  // edits, never with a catalog price change.
  { slug: "page/ai-image", date: "2026-11-30" },
  { slug: "page/ai-video", date: "2026-11-30" },
  // Skill Hub. One date for the list and every detail page: `updated` moves
  // when the registry (src/lib/ecosystem/skills-registry.ts) is re-verified.
  { slug: "page/skills", date: "2026-11-30" },
  // MCP hub, the official server page and every third-party detail page.
  // `updated` moves when src/lib/ecosystem/mcp-registry.ts is re-verified
  // or the official server changes stage (Preview to live).
  { slug: "page/mcp", date: "2026-11-30" },
] as const satisfies readonly {
  slug: `page/${string}`;
  date: string;
  updated?: string;
}[];

export type SeoTimestampSlug =
  | (typeof DOCS_REGISTRY)[number]["slug"]
  | `blog/${BlogSlug}`
  | (typeof LEGAL_REGISTRY)[number]["slug"]
  | (typeof PAGE_REGISTRY)[number]["slug"];

export const SECTION_PRIORITIES = {
  "/": { priority: 1.0, changeFrequency: "daily" },
  "/models": { priority: 0.8, changeFrequency: "daily" },
  "/pricing": { priority: 0.8, changeFrequency: "daily" },
  "/enterprise": { priority: 0.8, changeFrequency: "weekly" },
  "/ai-image": { priority: 0.8, changeFrequency: "weekly" },
  "/ai-video": { priority: 0.8, changeFrequency: "weekly" },
  "/skills": { priority: 0.8, changeFrequency: "weekly" },
  "/mcp": { priority: 0.8, changeFrequency: "weekly" },
  "/mcp/wanmo": { priority: 0.8, changeFrequency: "weekly" },
  "/blog": { priority: 0.8, changeFrequency: "weekly" },
} as const satisfies SectionPriorities;

export const DEFAULT_PRIORITY: PriorityEntry = {
  priority: 0.5,
  changeFrequency: "weekly",
};

export const SITEMAP_NAMES = [
  "static",
  "models",
  "compare",
  "docs",
  "blog",
  "coming-soon",
] as const;
