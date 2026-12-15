import type { TranslationKey } from "@/lib/config/constants";
import {
  BILINGUAL_SEO_LOCALES,
  getPageMetadata,
  isBilingualSeoLocale,
} from "@/lib/seo/metadata";
import {
  buildBreadcrumbListSchema,
  buildCollectionPageSchema,
  buildHowToSchema,
} from "@/lib/seo/structured-data";
import { env } from "@/lib/config/env";
import type { Metadata } from "next";
import type { Locale } from "next-intl";
import type { CreativeWork, WithContext } from "schema-dts";
import {
  skillLocale,
  type SkillEntry,
  type SkillLocale,
} from "./skills-registry";

type MetaText = { title: string; description: string; keywords: string };

/**
 * /skills. Real copy in English and Simplified Chinese only, so those two
 * are indexed with a self canonical and each other as hreflang; every other
 * locale renders the English page as noindex, like /enterprise.
 *
 * A URL with a search or filter parameter (`filtered`) is `noindex, follow`
 * in every locale. Its canonical is the clean /skills either way: `href`
 * never carries the query, so no filter combination is ever canonical.
 */
export function skillsListMetadata(
  locale: Locale,
  text: MetaText,
  filtered: boolean,
): Metadata {
  return getPageMetadata({
    locale,
    href: "/skills",
    ...text,
    locales: BILINGUAL_SEO_LOCALES,
    robots: isBilingualSeoLocale(locale) && !filtered,
  });
}

/** /skills/[slug]: self canonical, same two indexed locales. */
export function skillDetailMetadata(
  locale: Locale,
  skill: SkillEntry,
  text: Pick<MetaText, "title" | "keywords">,
): Metadata {
  return getPageMetadata({
    locale,
    href: { pathname: "/skills/[slug]", params: { slug: skill.slug } },
    title: text.title,
    description: skill.summary[skillLocale(locale)],
    keywords: text.keywords,
    locales: BILINGUAL_SEO_LOCALES,
    robots: isBilingualSeoLocale(locale),
  });
}

/** The skill directory on GitHub at the pinned ref. */
export function skillSourceUrl(
  skill: Pick<SkillEntry, "sourceRepo" | "pinnedRef" | "sourcePath">,
): string {
  return `${skill.sourceRepo}/tree/${skill.pinnedRef}/${skill.sourcePath}`;
}

/**
 * The three install steps. The detail page renders exactly these keys and
 * the HowTo JSON-LD is built from the same ones, so the markup and the
 * visible steps cannot drift apart.
 */
export const SKILL_INSTALL_STEPS: readonly {
  name: TranslationKey;
  text: TranslationKey;
}[] = [
  { name: "SKILLS.DETAIL.STEP_1_NAME", text: "SKILLS.DETAIL.STEP_1_TEXT" },
  { name: "SKILLS.DETAIL.STEP_2_NAME", text: "SKILLS.DETAIL.STEP_2_TEXT" },
  { name: "SKILLS.DETAIL.STEP_3_NAME", text: "SKILLS.DETAIL.STEP_3_TEXT" },
];

// Authors who are a person, by profile URL. Everyone else is an organisation.
const INDIVIDUAL_AUTHORS = new Set(["https://github.com/obra"]);

type Crumbs = {
  homePath: string;
  homeName: string;
  listPath: string;
  listName: string;
};

/**
 * CollectionPage + ItemList and BreadcrumbList for /skills. The list is
 * the registry in its curated order. No rating, review, offer, star or
 * download count: the registry has no such field to print.
 */
export function buildSkillsListSchemas(
  input: Crumbs & {
    locale: SkillLocale;
    name: string;
    description: string;
    skills: readonly SkillEntry[];
    skillPath: (slug: string) => string;
  },
) {
  return {
    breadcrumb: buildBreadcrumbListSchema([
      { name: input.homeName, url: input.homePath },
      { name: input.listName, url: input.listPath },
    ]),
    collection: buildCollectionPageSchema({
      name: input.name,
      description: input.description,
      url: input.listPath,
      items: input.skills.map((skill) => ({
        name: skill.title[input.locale],
        url: input.skillPath(skill.slug),
        description: skill.summary[input.locale],
      })),
    }),
  };
}

/**
 * CreativeWork, BreadcrumbList and HowTo for one skill. A skill is a set of
 * instructions, so it is a CreativeWork, not a SoftwareApplication. The
 * HowTo steps are the three the page shows. No rating and no offer.
 */
export function buildSkillDetailSchemas(
  input: Crumbs & {
    locale: SkillLocale;
    path: string;
    skill: SkillEntry;
    howToName: string;
    steps: readonly { name: string; text: string }[];
  },
) {
  const { skill, locale } = input;
  const url = `${env.siteOrigin}${input.path}`;
  const creativeWork: WithContext<CreativeWork> = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    "@id": `${url}#skill`,
    name: skill.title[locale],
    description: skill.summary[locale],
    url,
    inLanguage: locale,
    author: {
      "@type": INDIVIDUAL_AUTHORS.has(skill.author.url)
        ? "Person"
        : "Organization",
      name: skill.author.name,
      url: skill.author.url,
    },
    license: skill.license.url,
    isBasedOn: skillSourceUrl(skill),
    keywords: skill.tags.join(", "),
    dateModified: skill.verifiedAt,
  };
  return {
    breadcrumb: buildBreadcrumbListSchema([
      { name: input.homeName, url: input.homePath },
      { name: input.listName, url: input.listPath },
      { name: skill.title[locale], url: input.path },
    ]),
    creativeWork,
    howTo: buildHowToSchema(
      input.howToName,
      skill.summary[locale],
      input.path,
      [...input.steps],
    ),
  };
}
