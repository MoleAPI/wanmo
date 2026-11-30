import { Icon } from "@/components/ui/icon";
import {
  SKILL_CATEGORIES,
  SKILL_CLIENTS,
  SKILL_VERIFICATION_META,
  SKILLS,
  type SkillLocale,
  type SkillVerificationStatus,
} from "@/lib/ecosystem/skills-registry";
import type { TranslationKey } from "@/lib/config/constants";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { SkillsHub, SubmitLinks } from "./skills-hub";
import { CARD, H2, SECTION, WRAP } from "./skills-style";
import { Pill, VerificationBadge } from "./skills-ui";

const LEGEND: readonly {
  status: SkillVerificationStatus;
  body: TranslationKey;
}[] = [
  { status: "source-official", body: "SKILLS.LEGEND_SOURCE_OFFICIAL" },
  {
    status: "open-source-reviewed",
    body: "SKILLS.LEGEND_OPEN_SOURCE_REVIEWED",
  },
  { status: "client-unverified", body: "SKILLS.LEGEND_CLIENT_UNVERIFIED" },
];

/**
 * /skills. The intro, every filter control, the cards the URL asks for and
 * the submit entry are all in the server HTML. No login, no script needed
 * to read it. No star, download or rating figure exists anywhere on it.
 */
export function SkillsList(props: { locale: SkillLocale; repoUrl: string }) {
  const t = useTranslations();
  return (
    <div className="relative">
      <section className={cn(WRAP, "pt-10 pb-8 sm:pt-14")}>
        <h1 className="font-display text-foreground max-w-4xl text-4xl leading-tight font-bold tracking-tight sm:text-5xl">
          {t("SKILLS.H1")}
        </h1>
        <p className="mt-4 max-w-3xl text-base text-(--wm-text-secondary) md:text-lg">
          {t("SKILLS.LEAD")}
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Pill icon="layers" tone="accent">
            {t("SKILLS.STAT_SKILLS", { count: SKILLS.length })}
          </Pill>
          <Pill icon="grid">
            {t("SKILLS.STAT_CATEGORIES", { count: SKILL_CATEGORIES.length })}
          </Pill>
          <Pill icon="monitor">
            {t("SKILLS.STAT_CLIENTS", { count: SKILL_CLIENTS.length })}
          </Pill>
          <Pill icon="git-branch">{t("SKILLS.STAT_PINNED")}</Pill>
        </div>
      </section>

      <section id="browse" className={cn(WRAP, "pb-12 lg:pb-16")}>
        <SkillsHub locale={props.locale} repoUrl={props.repoUrl} />
      </section>

      <section id="badges" className={SECTION}>
        <div className={WRAP}>
          <h2 className={H2}>{t("SKILLS.LEGEND_TITLE")}</h2>
          <ul className="mt-5 grid gap-3 md:grid-cols-3">
            {LEGEND.map((entry) => (
              <li
                key={entry.status}
                data-legend={entry.status}
                className={cn(CARD, "flex flex-col items-start gap-2 p-4")}
              >
                <VerificationBadge
                  status={entry.status}
                  locale={props.locale}
                />
                <p className="text-sm leading-snug text-(--wm-text-secondary)">
                  {t(entry.body)}
                </p>
              </li>
            ))}
          </ul>
          <p className="text-foreground mt-4 flex items-start gap-2 text-sm">
            <Icon
              name={SKILL_VERIFICATION_META["open-source-reviewed"].icon}
              className="mt-0.5 size-4 shrink-0 text-(--mx-ink)"
              aria-hidden
            />
            {t("SKILLS.REVIEW_NOTE")}
          </p>
        </div>
      </section>

      <section id="submit" className={SECTION}>
        <div
          className={cn(
            WRAP,
            "flex flex-wrap items-center justify-between gap-4",
          )}
        >
          <div className="min-w-0">
            <h2 className={H2}>{t("SKILLS.SUBMIT_TITLE")}</h2>
            <p className="mt-2 max-w-2xl text-sm text-(--wm-text-secondary)">
              {t("SKILLS.SUBMIT_BODY")}
            </p>
          </div>
          <SubmitLinks repoUrl={props.repoUrl} />
        </div>
      </section>
    </div>
  );
}
