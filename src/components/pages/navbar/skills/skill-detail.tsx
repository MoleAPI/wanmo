import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import type { LinkHref } from "@/i18n/routing";
import type { TranslationKey } from "@/lib/config/constants";
import {
  buildSafeGitPrepareCommand,
  buildSkillInstallPrompt,
  SKILL_SOURCE_DIR,
} from "@/lib/ecosystem/command-safety";
import {
  getMcpServer,
  WANMO_MCP_SLUG,
  WANMO_OFFICIAL_MCP,
} from "@/lib/ecosystem/mcp-registry";
import {
  getSkillCategory,
  LIVE_MCP_SLUGS,
  relatedSkills,
  SKILL_CLIENTS,
  type SkillClientScope,
  type SkillEntry,
  type SkillLocale,
} from "@/lib/ecosystem/skills-registry";
import {
  SKILL_INSTALL_STEPS,
  skillSourceUrl,
} from "@/lib/ecosystem/skills-seo";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { CopyField } from "./copy-field";
import { InstallTabs, type InstallTab } from "./install-tabs";
import { CARD, CTA, FOCUS, H2, SECTION, WRAP } from "./skills-style";
import {
  CLIENT_STATUS_LABEL,
  LicenseBadge,
  PermissionBadge,
  Pill,
  VerificationBadge,
} from "./skills-ui";

const SCOPE_LABEL: Record<SkillClientScope, TranslationKey> = {
  project: "SKILLS.DETAIL.SCOPE_PROJECT",
  user: "SKILLS.DETAIL.SCOPE_USER",
  unspecified: "SKILLS.DETAIL.SCOPE_UNSPECIFIED",
};

/**
 * Where a related MCP slug leads: Wanmo's own server has a static page,
 * every other live slug is a third-party entry of the MCP registry.
 */
function mcpHref(slug: string): LinkHref {
  return slug === WANMO_MCP_SLUG
    ? "/mcp/wanmo"
    : { pathname: "/mcp/[slug]", params: { slug } };
}

function mcpTitle(slug: string): string {
  return slug === WANMO_MCP_SLUG
    ? WANMO_OFFICIAL_MCP.name
    : (getMcpServer(slug)?.title ?? slug);
}

/** A full commit SHA is shown by its first seven characters, a branch whole. */
function shortRef(ref: string): string {
  return /^[0-9a-f]{40}$/.test(ref) ? ref.slice(0, 7) : ref;
}

function BulletList(props: {
  title: string;
  items: readonly string[];
  tone: "ok" | "down";
}) {
  return (
    <div className={cn(CARD, "p-4")}>
      <h3 className="text-foreground flex items-center gap-2 text-base font-semibold">
        <Icon
          name={props.tone === "ok" ? "circle-check" : "circle-x"}
          className={cn(
            "size-4",
            props.tone === "ok" ? "text-(--wm-ok)" : "text-(--wm-down)",
          )}
          aria-hidden
        />
        {props.title}
      </h3>
      <ul className="mt-3 space-y-1.5">
        {props.items.map((item) => (
          <li
            key={item}
            className="flex items-start gap-2 text-sm text-(--wm-text-secondary)"
          >
            <Icon
              name={props.tone === "ok" ? "check" : "x"}
              className="mt-0.5 size-3.5 shrink-0"
              aria-hidden
            />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * /skills/[slug]. Everything is in the server HTML: source, licence,
 * boundaries, permissions, all five install prompts, the prepare command,
 * the uninstall note and the example. The two copy texts are built here,
 * on the server, from registry fields that passed `isSafeGitSource`.
 */
export function SkillDetail(props: { skill: SkillEntry; locale: SkillLocale }) {
  const t = useTranslations();
  const { skill, locale } = props;
  const category = getSkillCategory(skill.category);
  const gitCommand = buildSafeGitPrepareCommand(skill);
  const related = relatedSkills(skill);
  const mcp = skill.relatedMcpSlugs.filter((slug) =>
    LIVE_MCP_SLUGS.includes(slug),
  );

  const tabs: InstallTab[] = SKILL_CLIENTS.map((client) => {
    const support = skill.clients[client.id];
    return {
      id: client.id,
      name: client.name,
      status: support.status,
      statusLabel: t(CLIENT_STATUS_LABEL[support.status]),
      scopeLabel: t(SCOPE_LABEL[support.scope]),
      notes: support.notes[locale],
      prompt: buildSkillInstallPrompt(skill, client.id, locale),
    };
  });

  return (
    <div className="relative">
      <section className={cn(WRAP, "pt-24 pb-10 sm:pt-28")}>
        <nav
          aria-label="Breadcrumb"
          className="text-muted-foreground flex flex-wrap items-center gap-1.5 text-sm"
        >
          <Link href="/" className="hover:text-foreground transition-colors">
            {t("NAV.HOME")}
          </Link>
          <Icon name="chevron-right" className="size-3 shrink-0" aria-hidden />
          <Link
            href="/skills"
            className="hover:text-foreground transition-colors"
          >
            {t("SKILLS.BREADCRUMB")}
          </Link>
          <Icon name="chevron-right" className="size-3 shrink-0" aria-hidden />
          <span
            aria-current="page"
            className="text-foreground max-w-[60vw] truncate"
          >
            {skill.title[locale]}
          </span>
        </nav>

        <div className="mt-6 flex items-start gap-4">
          <span className="bg-primary/10 hidden size-12 shrink-0 items-center justify-center text-(--mx-ink) sm:flex">
            <Icon name={category.icon} className="size-6" aria-hidden />
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-foreground text-3xl leading-tight font-bold tracking-tight sm:text-4xl">
              {skill.title[locale]}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Pill icon={category.icon}>{category.label[locale]}</Pill>
              <a
                href={skill.license.url}
                target="_blank"
                rel="noopener noreferrer"
                data-license={skill.license.spdx}
                className={FOCUS}
              >
                <LicenseBadge spdx={skill.license.spdx} />
              </a>
              <VerificationBadge
                status={skill.verificationStatus}
                locale={locale}
              />
            </div>
          </div>
        </div>

        <p className="mt-5 max-w-3xl text-base text-(--wm-text-secondary) md:text-lg">
          {skill.summary[locale]}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <a
            href={skillSourceUrl(skill)}
            target="_blank"
            rel="noopener noreferrer"
            data-source
            className={cn(CTA, FOCUS)}
          >
            <Icon name="brand-github" className="size-4" aria-hidden />
            {t("SKILLS.DETAIL.SOURCE")}
            <Icon name="external-link" className="size-3.5" aria-hidden />
          </a>
          <a
            href={skill.author.url}
            target="_blank"
            rel="noopener noreferrer"
            className={FOCUS}
          >
            <Pill icon="user">{skill.author.name}</Pill>
          </a>
          <Pill icon="git-branch" mono>
            {shortRef(skill.pinnedRef)}
          </Pill>
          <Pill icon="file-text" mono className="max-w-full">
            <span className="truncate">{skill.sourcePath}</span>
          </Pill>
          <Pill icon="calendar">
            {t("SKILLS.DETAIL.CHECKED", { date: skill.verifiedAt })}
          </Pill>
        </div>
      </section>

      <section id="fit" className={SECTION}>
        <div className={WRAP}>
          <h2 className={H2}>{t("SKILLS.DETAIL.FIT_TITLE")}</h2>
          <div className="mt-5 grid gap-3 md:grid-cols-2">
            <BulletList
              title={t("SKILLS.DETAIL.USE_FOR")}
              items={skill.useCases[locale]}
              tone="ok"
            />
            <BulletList
              title={t("SKILLS.DETAIL.NOT_FOR")}
              items={skill.notFor[locale]}
              tone="down"
            />
          </div>
          <h3 className="text-foreground mt-6 text-base font-semibold">
            {t("SKILLS.DETAIL.PERMISSIONS")}
          </h3>
          <div data-permissions className="mt-3 flex flex-wrap gap-2">
            {skill.permissions.map((permission) => (
              <PermissionBadge
                key={permission}
                permission={permission}
                locale={locale}
              />
            ))}
          </div>
        </div>
      </section>

      <section id="install" className={SECTION}>
        <div className={WRAP}>
          <h2 className={H2}>{t("SKILLS.DETAIL.INSTALL_TITLE")}</h2>
          <ol className="mt-5 grid gap-3 md:grid-cols-3">
            {SKILL_INSTALL_STEPS.map((step, index) => (
              <li key={step.name} className={cn(CARD, "flex gap-3 p-4")}>
                <span className="bg-primary/10 flex size-7 shrink-0 items-center justify-center font-mono text-sm font-semibold text-(--mx-ink)">
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <h3 className="text-foreground text-base font-semibold">
                    {t(step.name)}
                  </h3>
                  <p className="mt-1 text-sm leading-snug text-(--wm-text-secondary)">
                    {t(step.text)}
                  </p>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-5">
            <InstallTabs tabs={tabs} label={t("SKILLS.DETAIL.TAB_LABEL")} />
          </div>
          <p className="text-foreground mt-3 flex items-start gap-2 text-sm">
            <Icon
              name="shield-check"
              className="mt-0.5 size-4 shrink-0 text-(--wm-ok)"
              aria-hidden
            />
            {t("SKILLS.DETAIL.NO_CLI_NOTE")}
          </p>

          <div className={cn(CARD, "mt-6 space-y-3 p-4")}>
            <h3 className="text-foreground flex items-center gap-2 text-base font-semibold">
              <Icon name="terminal" className="size-4" aria-hidden />
              {t("SKILLS.DETAIL.GIT_TITLE")}
            </h3>
            <p className="max-w-3xl text-sm leading-snug text-(--wm-text-secondary)">
              {t("SKILLS.DETAIL.GIT_NOTE", { dir: SKILL_SOURCE_DIR })}
            </p>
            <CopyField
              kind="git"
              mono
              open
              icon="terminal"
              text={gitCommand}
              label={t("SKILLS.DETAIL.COPY_GIT")}
              preview={t("SKILLS.DETAIL.GIT_PREVIEW")}
              unavailable={t("SKILLS.DETAIL.SOURCE_INVALID")}
            />
          </div>

          <h3 className="text-foreground mt-6 flex items-center gap-2 text-base font-semibold">
            <Icon name="trash-2" className="size-4" aria-hidden />
            {t("SKILLS.DETAIL.UNINSTALL")}
          </h3>
          <p
            data-uninstall
            className="mt-2 max-w-3xl text-sm text-(--wm-text-secondary)"
          >
            {skill.uninstallNote[locale]}
          </p>
        </div>
      </section>

      <section id="example" className={SECTION}>
        <div className={WRAP}>
          <h2 className={H2}>{t("SKILLS.DETAIL.WORKFLOW")}</h2>
          <ol
            data-workflow
            className="mt-5 flex flex-col items-stretch gap-2 md:flex-row md:items-center"
          >
            {skill.workflow[locale].map((step, index) => (
              <li key={step} className="flex flex-1 items-center gap-2">
                {index > 0 && (
                  <Icon
                    name="arrow-right"
                    className="text-muted-foreground hidden size-4 shrink-0 md:block"
                    aria-hidden
                  />
                )}
                <span
                  className={cn(
                    CARD,
                    "text-foreground flex min-h-16 flex-1 items-center gap-3 p-3 text-sm",
                  )}
                >
                  <span className="font-mono text-sm font-semibold text-(--mx-ink)">
                    {index + 1}
                  </span>
                  {step}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {(related.length > 0 || mcp.length > 0) && (
        <section id="related" className={SECTION}>
          <div className={WRAP}>
            {mcp.length > 0 && (
              <>
                <h2 className={H2}>{t("SKILLS.DETAIL.RELATED_MCP")}</h2>
                <ul data-related-mcp className="mt-4 mb-8 flex flex-wrap gap-2">
                  {mcp.map((slug) => (
                    <li key={slug}>
                      <Link
                        href={mcpHref(slug)}
                        data-mcp-link={slug}
                        className={cn(
                          CARD,
                          FOCUS,
                          "text-foreground inline-flex h-10 items-center gap-2 px-3 text-sm font-medium transition-colors hover:border-(--mx-accent)",
                        )}
                      >
                        <Icon name="server" className="size-4" aria-hidden />
                        {mcpTitle(slug)}
                        <Icon
                          name="arrow-right"
                          className="size-3.5"
                          aria-hidden
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {related.length > 0 && (
              <>
                <h2 className={H2}>{t("SKILLS.DETAIL.RELATED_SKILLS")}</h2>
                <ul data-related className="mt-4 flex flex-wrap gap-2">
                  {related.map((other) => (
                    <li key={other.slug}>
                      <Link
                        href={{
                          pathname: "/skills/[slug]",
                          params: { slug: other.slug },
                        }}
                        className={cn(
                          CARD,
                          FOCUS,
                          "text-foreground inline-flex h-10 items-center gap-2 px-3 text-sm font-medium transition-colors hover:border-(--mx-accent)",
                        )}
                      >
                        <Icon
                          name={category.icon}
                          className="size-4"
                          aria-hidden
                        />
                        {other.title[locale]}
                        <Icon
                          name="arrow-right"
                          className="size-3.5"
                          aria-hidden
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
