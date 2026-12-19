/**
 * Alternative / comparison pages (spec 08). Types only: no price, no copy.
 *
 * Honesty rules these types exist to enforce:
 * - a Wanmo price is always read from the public catalog, never typed here;
 * - a competitor figure exists only with its official source and check date,
 *   and `competitorPrice: null` is the normal state until a line is verified.
 */

export const ALTERNATIVE_SLUGS = [
  "openrouter-alternative",
  "fal-ai-alternative",
  "replicate-alternative",
] as const;
export type AlternativeSlug = (typeof ALTERNATIVE_SLUGS)[number];

/** The service each page compares against, by its own brand name. */
export const ALTERNATIVE_COMPETITOR_NAMES: Record<AlternativeSlug, string> = {
  "openrouter-alternative": "OpenRouter",
  "fal-ai-alternative": "fal.ai",
  "replicate-alternative": "Replicate",
};

/** The two languages with real copy (BILINGUAL_SEO_LOCALES). */
export type AltLocale = "en" | "zh-CN";
export type Bilingual<T = string> = Record<AltLocale, T>;

/** The date every competitor source on these pages was last opened. */
export const ALTERNATIVES_CHECKED_AT = "2026-11-30";

export const PRICE_UNITS = [
  "usd_per_million_tokens",
  "usd_per_image",
  "usd_per_call",
  "usd_per_second",
] as const;
export type PriceUnit = (typeof PRICE_UNITS)[number];

export type PriceRates = {
  /** USD per 1M input tokens. */
  input?: number;
  /** USD per 1M output tokens. */
  output?: number;
  /** USD per image, per call or per second, by unit. */
  fixed?: number;
};

export type PriceQuote = {
  unit: PriceUnit;
  currency: "USD";
  rates: PriceRates;
};

export type Workload = {
  inputTokens: number;
  outputTokens: number;
  images: number;
  calls: number;
  seconds: number;
};

export type Comparability = "comparable" | "estimated" | "unavailable";

export const PROVIDER_IDS = [
  "wanmo",
  "openrouter",
  "fal",
  "replicate",
  "anthropic",
  "apimart",
  "vendor-direct",
] as const;
export type ProviderId = (typeof PROVIDER_IDS)[number];

/** One competitor price line (spec 3.2). Field names follow the content
 *  contract, so a reviewer can diff this file against the evidence ledger. */
export type CompetitorPriceRecord = {
  provider: ProviderId;
  /** null: no per-model line has been verified, only the pricing entry. */
  model_id: string | null;
  unit: PriceUnit | null;
  currency: "USD";
  /** null until the exact line is read on the official page. Never a guess,
   *  never an aggregator's number. */
  competitorPrice: PriceRates | null;
  source_url: string;
  checked_at: string;
  eligibility: Bilingual;
  fees: Bilingual;
  comparability: Comparability;
  reason: Bilingual;
};

/** The six guarded UI states of C05, plus the one where a diff may show. */
export type ComparisonState =
  | "comparable"
  | "loading"
  | "error"
  | "missing"
  | "unsupported"
  | "stale"
  | "non_comparable";

export type CatalogStatus = "loading" | "error" | "ready";

export type MatrixStatus = "verified" | "unsupported" | "unverified";

// ---------------------------------------------------------------------------
// Page content. Copy lives in typed bilingual modules (content-*.ts): the two
// indexed languages are written by hand from one fact base, the other sixteen
// locales render the English page as noindex.
// ---------------------------------------------------------------------------

/** Internal routes these pages may link to. All exist today. The image and
 *  video team rows point at /ai-image and /ai-video (Wave-3B); /create is a
 *  noindex workspace and is never linked from here. */
export const ALTERNATIVE_LINK_ROUTES = [
  "/models",
  "/pricing",
  "/docs/integrations",
  "/enterprise",
  "/ai-image",
  "/ai-video",
] as const;
export type AlternativeRoute = (typeof ALTERNATIVE_LINK_ROUTES)[number];

export type AltIcon =
  | "code"
  | "image"
  | "video"
  | "cpu"
  | "layers"
  | "key"
  | "shield-check"
  | "dollar-sign"
  | "clock"
  | "terminal"
  | "server"
  | "database"
  | "users"
  | "wrench"
  | "git-branch"
  | "repeat"
  | "tag";

export type ScopeChip = { icon: AltIcon; text: string };

export type DiffLine = { kind: "same" | "del" | "add"; text: string };

export type MigrationTab = {
  id: string;
  label: string;
  /** SDK and version the snippet was written against. */
  runtime: string;
  lines: DiffLine[];
  /** The complete "after" program, the only thing the copy button copies. */
  after: string;
};

export type WorkflowDiff = {
  beforeLabel: string;
  before: string[];
  afterLabel: string;
  after: string[];
};

export type MappingRow = { from: string; to: string; note: string };

export type MigrationContent = {
  /** Short facts under the diff card. */
  notes: ScopeChip[];
  /** fal.ai and Replicate: a protocol diff, not a one-line URL swap. */
  workflow?: WorkflowDiff;
  sectionTitle: string;
  steps: { title: string; body: string }[];
  mappingTitle?: string;
  mapping?: MappingRow[];
  rollbackTitle: string;
  rollback: string[];
};

export type ReasonArt =
  "catalog" | "protocol" | "bill" | "media" | "units" | "fork";

export type ReasonCard = {
  art: ReasonArt;
  title: string;
  claim: string;
  limit: string;
  href: AlternativeRoute;
  link: string;
};

export type DiagramTone = "client" | "wanmo" | "provider" | "result" | "other";

export type DiagramNode = {
  id: string;
  x: number;
  y: number;
  w: number;
  label: string;
  sub?: string;
  tone: DiagramTone;
};

export type DiagramEdge = {
  from: string;
  to: string;
  /** Solid: a path this page verified. Dashed: pending or model-dependent. */
  verified: boolean;
  dir?: "right" | "down";
  label?: string;
};

export type DiagramLane = { y: number; label: string };

export type ArchitectureContent = {
  title: string;
  /** SVG <title> and <desc>. */
  svgTitle: string;
  svgDesc: string;
  lanes?: DiagramLane[];
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  evidence: {
    endpoint: string;
    protocol: string;
    boundary: string;
    tested: string;
  };
};

export type MatrixCell = { status: MatrixStatus; text: string };

export type MatrixRow = {
  provider: ProviderId;
  workload: MatrixCell;
  billing: MatrixCell;
  protocol: MatrixCell;
  deployment: MatrixCell;
  limits: MatrixCell;
};

export type StrengthMock = "request" | "bill" | "catalog";

export type StrengthCard = {
  mock: StrengthMock;
  capability: string;
  scope: string;
  evidence: string;
  evidenceHref: AlternativeRoute;
  limit: string;
};

export type TeamRow = {
  icon: AltIcon;
  team: string;
  job: string;
  fit: string;
  keep: string;
  href: AlternativeRoute;
  link: string;
};

export type FaqItem = { question: string; answer: string };

export type AlternativeContent = {
  /** The competitor's own name, never translated. */
  competitor: string;
  breadcrumb: string;
  h1: string;
  description: string;
  lead: string;
  scope: ScopeChip[];
  migration: MigrationContent;
  reasons: {
    title: string;
    cards: [ReasonCard, ReasonCard, ReasonCard];
    keepTitle: string;
    keep: string[];
  };
  architecture: ArchitectureContent;
  pricing: { title: string; assumption: string };
  matrix: { title: string; rows: MatrixRow[] };
  strengths: { title: string; cards: StrengthCard[] };
  teams: { title: string; rows: [TeamRow, TeamRow, TeamRow, TeamRow] };
  faq: FaqItem[];
};
