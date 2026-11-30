import { CopyField } from "@/components/pages/navbar/skills/copy-field";
import {
  CARD,
  CTA,
  CTA_GHOST,
  FOCUS,
  H2,
  SECTION,
  WRAP,
} from "@/components/pages/navbar/skills/skills-style";
import { LicenseBadge, Pill } from "@/components/pages/navbar/skills/skills-ui";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import {
  getMcpCategory,
  MCP_INTEGRATION_META,
  mcpSourceUrl,
  relatedMcpServers,
  WANMO_OFFICIAL_MCP,
  type McpLocale,
  type McpServerEntry,
} from "@/lib/ecosystem/mcp-registry";
import { getSkill } from "@/lib/ecosystem/skills-registry";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import {
  CommunityBadge,
  LevelBadge,
  McpPermissionBadge,
  OfficialBadge,
  PreviewBadge,
  RuntimeBadge,
  TransportBadge,
} from "./mcp-ui";

const LINK_CARD =
  "text-foreground inline-flex h-10 items-center gap-2 px-3 text-sm font-medium transition-colors";

/**
 * /mcp/[slug]: one third-party server. It is badged third-party at the top
 * and names its maintainer; the official badge appears only inside the
 * "pair it with" link to Wanmo's own page. The config template holds
 * placeholders, never a key, and never a Wanmo key.
 */
export function McpDetail(props: {
  server: McpServerEntry;
  locale: McpLocale;
}) {
  const t = useTranslations();
  const { server, locale } = props;
  const category = getMcpCategory(server.category);
  const level = MCP_INTEGRATION_META[server.integrationLevel];
  const related = relatedMcpServers(server);
  const skills = server.relatedSkillSlugs
    .map((slug) => getSkill(slug))
    .filter((skill) => skill !== undefined);

  return (
    <div className="relative" data-track="community">
      <section className={cn(WRAP, "pt-20 pb-10 sm:pt-24")}>
        <nav
          aria-label="Breadcrumb"
          className="text-muted-foreground flex flex-wrap items-center gap-1.5 text-sm"
        >
          <Link href="/" className="hover:text-foreground transition-colors">
            {t("NAV.HOME")}
          </Link>
          <Icon name="chevron-right" className="size-3 shrink-0" aria-hidden />
          <Link href="/mcp" className="hover:text-foreground transition-colors">
            {t("MCP.BREADCRUMB")}
          </Link>
          <Icon name="chevron-right" className="size-3 shrink-0" aria-hidden />
          <span
            aria-current="page"
            className="text-foreground max-w-[60vw] truncate"
          >
            {server.title}
          </span>
        </nav>

        <div className="mt-6 flex items-start gap-4">
          <span className="bg-muted hidden size-12 shrink-0 items-center justify-center text-(--wm-text-secondary) sm:flex">
            <Icon name={category.icon} className="size-6" aria-hidden />
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-foreground text-3xl leading-tight font-bold tracking-tight sm:text-4xl">
              {server.title}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <CommunityBadge />
              <Pill icon={category.icon}>{category.label[locale]}</Pill>
              <a
                href={server.license.url}
                target="_blank"
                rel="noopener noreferrer"
                data-license={server.license.spdx}
                className={FOCUS}
              >
                <LicenseBadge spdx={server.license.spdx} />
              </a>
            </div>
          </div>
        </div>

        <p className="mt-5 max-w-3xl text-base text-(--wm-text-secondary) md:text-lg">
          {server.summary[locale]}
        </p>
        <p
          data-not-official
          className="text-foreground mt-3 flex items-start gap-2 text-sm"
        >
          <Icon name="info" className="mt-0.5 size-4 shrink-0" aria-hidden />
          {t("MCP.DETAIL.NOT_OFFICIAL", { maintainer: server.maintainer.name })}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <a
            href={mcpSourceUrl(server)}
            target="_blank"
            rel="noopener noreferrer"
            data-source
            className={cn(CTA, FOCUS)}
          >
            <Icon name="brand-github" className="size-4" aria-hidden />
            {t("MCP.DETAIL.SOURCE")}
            <Icon name="external-link" className="size-3.5" aria-hidden />
          </a>
          <a
            href={server.maintainer.url}
            target="_blank"
            rel="noopener noreferrer"
            data-maintainer
            className={FOCUS}
          >
            <Pill icon="user">{server.maintainer.name}</Pill>
          </a>
          <Pill icon="git-branch" mono>
            {server.pinnedRef.slice(0, 7)}
          </Pill>
          {server.package && (
            <Pill icon="tag" mono className="max-w-full">
              <span className="truncate">
                {server.package.name}@{server.package.version}
              </span>
            </Pill>
          )}
          <Pill icon="calendar">
            {t("MCP.DETAIL.CHECKED", { date: server.verifiedAt })}
          </Pill>
        </div>
      </section>

      <section id="fit" className={SECTION}>
        <div className={WRAP}>
          <h2 className={H2}>{t("MCP.DETAIL.FIT_TITLE")}</h2>
          <div className="mt-5 grid gap-3 md:grid-cols-2">
            <div data-fit className={cn(CARD, "space-y-3 p-4")}>
              <LevelBadge level={server.integrationLevel} locale={locale} />
              <p className="text-foreground text-sm leading-snug">
                {server.wanmoFit[locale]}
              </p>
              <p className="text-sm leading-snug text-(--wm-text-secondary)">
                {level.body[locale]}
              </p>
            </div>
            <div className={cn(CARD, "space-y-3 p-4")}>
              <h3 className="text-foreground text-base font-semibold">
                {t("MCP.DETAIL.RUNS_TITLE")}
              </h3>
              <div data-runtime className="flex flex-wrap gap-2">
                <RuntimeBadge
                  runtime={server.runtimeLocation}
                  locale={locale}
                />
                {server.transports.map((transport) => (
                  <TransportBadge
                    key={transport}
                    transport={transport}
                    locale={locale}
                  />
                ))}
              </div>
              <h3 className="text-foreground text-base font-semibold">
                {t("MCP.DETAIL.PERMISSIONS")}
              </h3>
              <div data-permissions className="flex flex-wrap gap-2">
                {server.permissions.map((permission) => (
                  <McpPermissionBadge
                    key={permission}
                    permission={permission}
                    locale={locale}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="config" className={SECTION}>
        <div className={WRAP}>
          <h2 className={H2}>{t("MCP.DETAIL.CONFIG_TITLE")}</h2>
          <p className="mt-2 max-w-3xl text-sm text-(--wm-text-secondary)">
            {server.configNote[locale]}
          </p>
          <div className={cn(CARD, "mt-5 p-4")}>
            <CopyField
              kind="mcp-config"
              mono
              open
              primary
              text={server.configTemplate.code}
              label={t("MCP.DETAIL.COPY_CONFIG")}
              preview={t("MCP.DETAIL.CONFIG_PREVIEW")}
            />
          </div>
          <p className="text-foreground mt-3 flex items-start gap-2 text-sm">
            <Icon
              name="shield-check"
              className="mt-0.5 size-4 shrink-0 text-(--wm-ok)"
              aria-hidden
            />
            {t("MCP.DETAIL.KEY_NOTE")}
          </p>
        </div>
      </section>

      <section id="related" className={SECTION}>
        <div className={WRAP}>
          <h2 className={H2}>{t("MCP.DETAIL.PAIR_TITLE")}</h2>
          <Link
            href="/mcp/wanmo"
            data-wanmo-link
            className={cn(
              FOCUS,
              "bg-card mt-4 flex flex-wrap items-center gap-2 border border-(--mx-accent) p-4",
            )}
          >
            <Icon
              name="server"
              className="size-5 shrink-0 text-(--mx-ink)"
              aria-hidden
            />
            <span className="text-foreground text-base font-semibold">
              {WANMO_OFFICIAL_MCP.name}
            </span>
            <OfficialBadge />
            {WANMO_OFFICIAL_MCP.status === "preview" && <PreviewBadge />}
            <Icon
              name="arrow-right"
              className="ms-auto size-4 shrink-0"
              aria-hidden
            />
          </Link>

          {skills.length > 0 && (
            <>
              <h2 className={cn(H2, "mt-8")}>
                {t("MCP.DETAIL.RELATED_SKILLS")}
              </h2>
              <ul data-related-skills className="mt-4 flex flex-wrap gap-2">
                {skills.map((skill) => (
                  <li key={skill.slug}>
                    <Link
                      href={{
                        pathname: "/skills/[slug]",
                        params: { slug: skill.slug },
                      }}
                      className={cn(
                        CARD,
                        FOCUS,
                        LINK_CARD,
                        "hover:border-(--mx-accent)",
                      )}
                    >
                      <Icon name="book-open" className="size-4" aria-hidden />
                      {skill.title[locale]}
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
              <h2 className={cn(H2, "mt-8")}>{t("MCP.DETAIL.RELATED_MCP")}</h2>
              <ul data-related-mcp className="mt-4 flex flex-wrap gap-2">
                {related.map((other) => (
                  <li key={other.slug}>
                    <Link
                      href={{
                        pathname: "/mcp/[slug]",
                        params: { slug: other.slug },
                      }}
                      className={cn(
                        CARD,
                        FOCUS,
                        LINK_CARD,
                        "hover:border-foreground/40",
                      )}
                    >
                      <Icon
                        name={category.icon}
                        className="size-4"
                        aria-hidden
                      />
                      {other.title}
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

          <div className="mt-8">
            <Link href="/mcp" className={cn(CTA_GHOST, FOCUS)}>
              <Icon name="layers" className="size-4" aria-hidden />
              {t("MCP.DIRECTORY_TITLE")}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
