"use client";

import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import type { IconName } from "@/lib/config/icon-map";
import { filterSkills, SKILL_QUERY_MAX } from "@/lib/ecosystem/skills-filter";
import {
  getSkillCategory,
  SKILL_CATEGORIES,
  SKILL_CLIENTS,
  SKILL_LICENSE_IDS,
  SKILLS,
  type SkillClientId,
  type SkillEntry,
  type SkillLocale,
} from "@/lib/ecosystem/skills-registry";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";
import type { ReactNode } from "react";
import {
  CARD,
  CTA_GHOST,
  FILTER,
  FILTER_OFF,
  FILTER_ON,
  FOCUS,
  PILL,
} from "./skills-style";
import { ClientMark, ClientMarks } from "./client-marks";
import {
  CLIENT_STATUS_LABEL,
  LicenseBadge,
  VerificationBadge,
} from "./skills-ui";

// nuqs owns the URL state (?q=&category=&client=&license=). One value per
// parameter; a value outside its list parses to null and filters nothing.
const PARSERS = {
  q: parseAsString.withDefault(""),
  category: parseAsStringLiteral(SKILL_CATEGORIES.map((entry) => entry.id)),
  client: parseAsStringLiteral(SKILL_CLIENTS.map((entry) => entry.id)),
  license: parseAsStringLiteral(SKILL_LICENSE_IDS),
};

function FilterButton(props: {
  active: boolean;
  onClick: () => void;
  icon?: IconName;
  mark?: SkillClientId;
  count?: number;
  mono?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={props.active}
      onClick={props.onClick}
      className={cn(
        FILTER,
        FOCUS,
        props.mono && "font-mono",
        props.active ? FILTER_ON : FILTER_OFF,
      )}
    >
      {props.icon && <Icon name={props.icon} className="size-4" aria-hidden />}
      {props.mark && <ClientMark id={props.mark} size={16} />}
      {props.children}
      {props.count !== undefined && (
        <span className="text-muted-foreground font-mono text-xs tabular-nums">
          {props.count}
        </span>
      )}
    </button>
  );
}

function FilterRow(props: { label: string; children: ReactNode }) {
  return (
    <div
      role="group"
      aria-label={props.label}
      className="flex items-center gap-2 overflow-x-auto pb-1"
    >
      <span className="text-muted-foreground w-24 shrink-0 text-sm">
        {props.label}
      </span>
      {props.children}
    </div>
  );
}

/** Three lines: title, one-line summary, badges. The whole card is the link. */
export function SkillCard(props: { skill: SkillEntry; locale: SkillLocale }) {
  const t = useTranslations();
  const { skill, locale } = props;
  const category = getSkillCategory(skill.category);
  return (
    <li>
      <Link
        href={{ pathname: "/skills/[slug]", params: { slug: skill.slug } }}
        data-skill={skill.slug}
        className={cn(
          CARD,
          FOCUS,
          "group flex h-full flex-col gap-2 p-4 transition-colors hover:border-(--mx-accent)",
        )}
      >
        <span className="flex items-center gap-2">
          <span
            title={category.label[locale]}
            className="bg-primary/10 flex size-8 shrink-0 items-center justify-center text-(--mx-ink)"
          >
            <Icon name={category.icon} className="size-4" aria-hidden />
            <span className="sr-only">{category.label[locale]}</span>
          </span>
          <span className="text-foreground min-w-0 flex-1 truncate text-base font-semibold">
            {skill.title[locale]}
          </span>
          <Icon
            name="arrow-right"
            className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:text-(--mx-ink)"
            aria-hidden
          />
        </span>
        <span className="line-clamp-1 text-sm text-(--wm-text-secondary)">
          {skill.summary[locale]}
        </span>
        <span className="mt-auto flex flex-wrap items-center gap-1.5">
          <LicenseBadge spdx={skill.license.spdx} />
          <VerificationBadge
            status={skill.verificationStatus}
            locale={locale}
          />
          <span className="ms-auto">
            <ClientMarks
              clients={skill.clients}
              label={(name, status) =>
                `${name}: ${t(CLIENT_STATUS_LABEL[status])}`
              }
            />
          </span>
        </span>
      </Link>
    </li>
  );
}

/** Where a new skill is proposed: the contact page or a pull request. */
export function SubmitLinks(props: { repoUrl: string }) {
  const t = useTranslations();
  return (
    <div className="flex flex-wrap gap-2">
      <Link href="/contact" className={cn(CTA_GHOST, FOCUS)}>
        <Icon name="mail" className="size-4" aria-hidden />
        {t("SKILLS.SUBMIT_CONTACT")}
      </Link>
      <a
        href={`${props.repoUrl}/pulls`}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(CTA_GHOST, FOCUS)}
      >
        <Icon name="git-branch" className="size-4" aria-hidden />
        {t("SKILLS.SUBMIT_GITHUB")}
        <Icon name="external-link" className="size-3.5" aria-hidden />
      </a>
    </div>
  );
}

/**
 * Search, three single-select filters and the card grid. The server render
 * already applies the URL's filters, so a shared link shows its results in
 * the first HTML; after that a change filters in the browser and nuqs
 * replaces the URL.
 */
export function SkillsHub(props: { locale: SkillLocale; repoUrl: string }) {
  const t = useTranslations();
  const [params, setParams] = useQueryStates(PARSERS, { history: "replace" });
  const filters = {
    q: params.q,
    category: params.category ?? undefined,
    client: params.client ?? undefined,
    license: params.license ?? undefined,
  };
  const results = filterSkills(SKILLS, filters);
  const active =
    params.q.trim().length > 0 ||
    params.category !== null ||
    params.client !== null ||
    params.license !== null;
  const clear = () => void setParams(null);

  // Counts are of the whole registry, so a pill says what it holds before
  // it is pressed.
  const categoryCount = (id: string) =>
    SKILLS.filter((skill) => skill.category === id).length;
  const clientCount = (id: SkillClientId) =>
    SKILLS.filter((skill) => skill.clients[id].status === "reviewed").length;
  const licenseCount = (id: string) =>
    SKILLS.filter((skill) => skill.license.spdx === id).length;

  return (
    <div>
      <div className="space-y-3">
        <label className="border-border bg-card flex h-11 max-w-xl items-center gap-2 border px-3 focus-within:border-(--mx-accent)">
          <Icon
            name="search"
            className="text-muted-foreground size-4 shrink-0"
            aria-hidden
          />
          <span className="sr-only">{t("SKILLS.SEARCH_LABEL")}</span>
          <input
            type="search"
            name="q"
            value={params.q}
            maxLength={SKILL_QUERY_MAX}
            autoComplete="off"
            placeholder={t("SKILLS.SEARCH_PLACEHOLDER")}
            onChange={(event) =>
              void setParams({ q: event.target.value || null })
            }
            className="text-foreground placeholder:text-muted-foreground h-full min-w-0 flex-1 bg-transparent text-sm outline-none"
          />
        </label>

        <FilterRow label={t("SKILLS.FILTER_CATEGORY")}>
          <FilterButton
            active={params.category === null}
            onClick={() => void setParams({ category: null })}
          >
            {t("SKILLS.ALL")}
          </FilterButton>
          {SKILL_CATEGORIES.map((category) => (
            <FilterButton
              key={category.id}
              icon={category.icon}
              count={categoryCount(category.id)}
              active={params.category === category.id}
              onClick={() =>
                void setParams({
                  category:
                    params.category === category.id ? null : category.id,
                })
              }
            >
              {category.label[props.locale]}
            </FilterButton>
          ))}
        </FilterRow>

        <FilterRow label={t("SKILLS.FILTER_CLIENT")}>
          <FilterButton
            active={params.client === null}
            onClick={() => void setParams({ client: null })}
          >
            {t("SKILLS.ALL")}
          </FilterButton>
          {SKILL_CLIENTS.map((client) => (
            <FilterButton
              key={client.id}
              mark={client.id}
              count={clientCount(client.id)}
              active={params.client === client.id}
              onClick={() =>
                void setParams({
                  client: params.client === client.id ? null : client.id,
                })
              }
            >
              {client.name}
            </FilterButton>
          ))}
        </FilterRow>

        <FilterRow label={t("SKILLS.FILTER_LICENSE")}>
          <FilterButton
            active={params.license === null}
            onClick={() => void setParams({ license: null })}
          >
            {t("SKILLS.ALL")}
          </FilterButton>
          {SKILL_LICENSE_IDS.map((license) => (
            <FilterButton
              key={license}
              mono
              count={licenseCount(license)}
              active={params.license === license}
              onClick={() =>
                void setParams({
                  license: params.license === license ? null : license,
                })
              }
            >
              {license}
            </FilterButton>
          ))}
        </FilterRow>
      </div>

      <div className="mt-6 flex min-h-9 items-center gap-3">
        <p
          role="status"
          aria-live="polite"
          className="text-foreground text-sm font-medium tabular-nums"
        >
          {t("SKILLS.RESULTS", { count: results.length })}
        </p>
        {active && (
          <button
            type="button"
            onClick={clear}
            className={cn(
              PILL,
              FOCUS,
              "border-border hover:text-foreground h-8 gap-1.5 px-3 text-sm text-(--wm-text-secondary)",
            )}
          >
            <Icon name="filter-x" className="size-4" aria-hidden />
            {t("SKILLS.CLEAR")}
          </button>
        )}
      </div>

      {results.length > 0 ? (
        <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((skill) => (
            <SkillCard key={skill.slug} skill={skill} locale={props.locale} />
          ))}
        </ul>
      ) : (
        <div
          data-empty
          className={cn(CARD, "mt-3 flex flex-col items-start gap-4 p-6")}
        >
          <p className="text-foreground flex items-center gap-2 text-base font-semibold">
            <Icon name="search" className="size-5" aria-hidden />
            {t("SKILLS.EMPTY_TITLE")}
          </p>
          <p className="max-w-2xl text-sm text-(--wm-text-secondary)">
            {t("SKILLS.EMPTY_BODY")}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={clear}
              className={cn(CTA_GHOST, FOCUS)}
            >
              <Icon name="filter-x" className="size-4" aria-hidden />
              {t("SKILLS.CLEAR")}
            </button>
            <SubmitLinks repoUrl={props.repoUrl} />
          </div>
        </div>
      )}
    </div>
  );
}
