import { SkillsList } from "@/components/pages/navbar/skills/skills-list";
import { localeUrl } from "@/i18n/navigation";
import { APP_VALUES, SOURCE_CODE_URL } from "@/lib/config/constants";
import { hasSkillFilterParams } from "@/lib/ecosystem/skills-filter";
import { skillLocale, SKILLS } from "@/lib/ecosystem/skills-registry";
import {
  buildSkillsListSchemas,
  skillsListMetadata,
} from "@/lib/ecosystem/skills-seo";
import { JsonLd } from "@/lib/seo/json-ld";
import { serverLocale } from "@/lib/utils/server";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

// The clean URL is indexed (en, zh-CN). Any ?q=, ?category=, ?client= or
// ?license= makes this response noindex, follow, canonical to /skills.
export async function generateMetadata(props: Props): Promise<Metadata> {
  const locale = await serverLocale(props);
  const t = await getTranslations({ locale });
  return skillsListMetadata(
    locale,
    {
      title: t("SKILLS.META.TITLE", APP_VALUES),
      description: t("SKILLS.META.DESCRIPTION", APP_VALUES),
      keywords: t("SKILLS.META.KEYWORDS", APP_VALUES),
    },
    hasSkillFilterParams(await props.searchParams),
  );
}

export default async function SkillsPage(props: Props) {
  const locale = await serverLocale(props);
  const t = await getTranslations({ locale });
  const language = skillLocale(locale);

  // The structured data always describes the whole directory, the page the
  // canonical points at, never a filtered view of it.
  const schemas = buildSkillsListSchemas({
    locale: language,
    homePath: localeUrl(locale, "/"),
    homeName: t("NAV.HOME"),
    listPath: localeUrl(locale, "/skills"),
    listName: t("SKILLS.BREADCRUMB"),
    name: t("SKILLS.H1"),
    description: t("SKILLS.META.DESCRIPTION", APP_VALUES),
    skills: SKILLS,
    skillPath: (slug) =>
      localeUrl(locale, { pathname: "/skills/[slug]", params: { slug } }),
  });

  return (
    <>
      <JsonLd id="skills-breadcrumb" data={schemas.breadcrumb} />
      <JsonLd id="skills-collection" data={schemas.collection} />
      <SkillsList locale={language} repoUrl={SOURCE_CODE_URL} />
    </>
  );
}
