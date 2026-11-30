import { SkillDetail } from "@/components/pages/navbar/skills/skill-detail";
import { localeUrl } from "@/i18n/navigation";
import { APP_VALUES } from "@/lib/config/constants";
import { getSkill, skillLocale } from "@/lib/ecosystem/skills-registry";
import {
  buildSkillDetailSchemas,
  SKILL_INSTALL_STEPS,
  skillDetailMetadata,
} from "@/lib/ecosystem/skills-seo";
import { JsonLd } from "@/lib/seo/json-ld";
import { notFoundMetadata } from "@/lib/seo/metadata";
import { serverLocale } from "@/lib/utils/server";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata(props: Props): Promise<Metadata> {
  const skill = getSkill((await props.params).slug);
  if (!skill) return notFoundMetadata();
  const locale = await serverLocale(props);
  const t = await getTranslations({ locale });
  const title = skill.title[skillLocale(locale)];
  return skillDetailMetadata(locale, skill, {
    title: t("SKILLS.DETAIL.META.TITLE", { ...APP_VALUES, title }),
    keywords: t("SKILLS.DETAIL.META.KEYWORDS", { title }),
  });
}

export default async function SkillPage(props: Props) {
  const skill = getSkill((await props.params).slug);
  if (!skill) notFound();
  const locale = await serverLocale(props);
  const t = await getTranslations({ locale });
  const language = skillLocale(locale);

  const schemas = buildSkillDetailSchemas({
    locale: language,
    skill,
    path: localeUrl(locale, {
      pathname: "/skills/[slug]",
      params: { slug: skill.slug },
    }),
    homePath: localeUrl(locale, "/"),
    homeName: t("NAV.HOME"),
    listPath: localeUrl(locale, "/skills"),
    listName: t("SKILLS.BREADCRUMB"),
    howToName: t("SKILLS.DETAIL.HOWTO_NAME", { title: skill.title[language] }),
    // The same three keys the page renders in its install section.
    steps: SKILL_INSTALL_STEPS.map((step) => ({
      name: t(step.name),
      text: t(step.text),
    })),
  });

  return (
    <>
      <JsonLd id={`skill-${skill.slug}-breadcrumb`} data={schemas.breadcrumb} />
      <JsonLd id={`skill-${skill.slug}-work`} data={schemas.creativeWork} />
      <JsonLd id={`skill-${skill.slug}-howto`} data={schemas.howTo} />
      <SkillDetail skill={skill} locale={language} />
    </>
  );
}
