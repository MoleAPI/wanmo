import {
  SKILL_CATEGORIES,
  SKILL_CLIENTS,
  SKILL_LICENSE_IDS,
  type SkillCategoryId,
  type SkillClientId,
  type SkillEntry,
  type SkillLicenseId,
} from "./skills-registry";

/** Search input is cut here before it is matched (07-skill-mcp-hub-spec §2.2). */
export const SKILL_QUERY_MAX = 100;

/** The four URL parameters of /skills. One value each, no arrays. */
export const SKILL_FILTER_PARAMS = [
  "q",
  "category",
  "client",
  "license",
] as const;

export type SkillFilters = {
  q?: string;
  category?: SkillCategoryId;
  /** Skills reviewed for this client (see `SkillClientStatus`). */
  client?: SkillClientId;
  license?: SkillLicenseId;
};

/** Trimmed, lower-cased, at most `SKILL_QUERY_MAX` characters. */
export function normalizeSkillQuery(q: unknown): string {
  if (typeof q !== "string") return "";
  return q.trim().slice(0, SKILL_QUERY_MAX).trim().toLowerCase();
}

type RawParams = Record<string, string | string[] | undefined>;

function single(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

/**
 * Filters from a query string. A value outside its allowlist is dropped,
 * not guessed: `?category=nope` filters nothing.
 */
export function parseSkillFilters(params: RawParams): SkillFilters {
  const category = single(params.category);
  const client = single(params.client);
  const license = single(params.license);
  const q = normalizeSkillQuery(single(params.q));
  return {
    q: q || undefined,
    category: SKILL_CATEGORIES.find((entry) => entry.id === category)?.id,
    client: SKILL_CLIENTS.find((entry) => entry.id === client)?.id,
    license: SKILL_LICENSE_IDS.find((entry) => entry === license),
  };
}

/**
 * True when the URL carries any search or filter parameter, valid or not.
 * Such a URL is `noindex, follow` and canonical to the clean list, so no
 * filter combination becomes its own indexed page.
 */
export function hasSkillFilterParams(params: RawParams): boolean {
  return SKILL_FILTER_PARAMS.some((name) => params[name] !== undefined);
}

// Lower is better. Spec order: exact name, title prefix, tag, summary; the
// author and the repository match last.
function rank(skill: SkillEntry, needle: string): number | null {
  const titles = [skill.title.en, skill.title["zh-CN"]].map((title) =>
    title.toLowerCase(),
  );
  if (skill.slug === needle || titles.includes(needle)) return 0;
  if (
    skill.slug.startsWith(needle) ||
    titles.some((title) => title.startsWith(needle))
  )
    return 1;
  if (skill.tags.some((tag) => tag.includes(needle))) return 2;
  if (
    titles.some((title) => title.includes(needle)) ||
    skill.summary.en.toLowerCase().includes(needle) ||
    skill.summary["zh-CN"].toLowerCase().includes(needle)
  )
    return 3;
  if (
    skill.author.name.toLowerCase().includes(needle) ||
    skill.sourceRepo.toLowerCase().includes(needle)
  )
    return 4;
  return null;
}

/**
 * Category, client and licence intersect; the query then ranks what is
 * left. Plain string matching, no model and no fuzzy scoring. Ties keep the
 * registry's curated order, and so does the result without a query.
 */
export function filterSkills(
  skills: readonly SkillEntry[],
  filters: SkillFilters = {},
): SkillEntry[] {
  const kept = skills.filter(
    (skill) =>
      (!filters.category || skill.category === filters.category) &&
      (!filters.license || skill.license.spdx === filters.license) &&
      (!filters.client || skill.clients[filters.client].status === "reviewed"),
  );
  const needle = normalizeSkillQuery(filters.q);
  if (!needle) return kept;
  return kept
    .map((skill, index) => ({ skill, index, rank: rank(skill, needle) }))
    .filter(
      (entry): entry is { skill: SkillEntry; index: number; rank: number } =>
        entry.rank !== null,
    )
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((entry) => entry.skill);
}
