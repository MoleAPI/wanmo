import { SubmitLinks } from "@/components/pages/navbar/skills/skills-hub";
import {
  CARD,
  CTA,
  CTA_GHOST,
  FOCUS,
  H2,
  SECTION,
  WRAP,
} from "@/components/pages/navbar/skills/skills-style";
import { Pill } from "@/components/pages/navbar/skills/skills-ui";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { WANMO_CLIENTS } from "@/lib/ecosystem/mcp-config";
import {
  MCP_INTEGRATION_LEVEL_IDS,
  MCP_INTEGRATION_META,
  MCP_SERVERS,
  WANMO_OFFICIAL_MCP,
  type McpLocale,
} from "@/lib/ecosystem/mcp-registry";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { McpClientMark } from "./mcp-client-mark";
import { McpDirectory } from "./mcp-directory";
import {
  CommunityBadge,
  LevelBadge,
  OfficialBadge,
  PreviewBadge,
  WorksTodayBadge,
} from "./mcp-ui";
import { ScenarioCard } from "./scenario-card";

/**
 * /mcp. Two tracks, in this order and never blended:
 * 1. Wanmo's own server, above the fold, badged Official AND Preview, with
 *    the six scenario cards. Its two buttons are links to pages that
 *    exist; nothing here claims to connect or install.
 * 2. The third-party open-source directory, under its own heading and a
 *    "third-party" badge, on neutral cards.
 * Everything is in the server HTML, and nothing needs a login to read.
 *
 * From lg the status and tools card sits beside the hero text, which
 * brings the scenario cards into the first screen at 1280x800.
 *
 * The navbar is fixed (h-14) and the layout adds no top offset, so the
 * first section pads itself past it (pt-24), like /enterprise.
 */
export function McpHome(props: { locale: McpLocale; repoUrl: string }) {
  const t = useTranslations();
  const { locale } = props;
  const { tools, scenarios } = WANMO_OFFICIAL_MCP;
  const readOnly = tools.filter((tool) => tool.access === "read-only");
  const paid = tools.filter((tool) => tool.access === "paid-write");

  return (
    <div className="relative">
      <section
        id="official"
        data-track="official"
        className={cn(
          WRAP,
          "grid gap-8 pt-24 pb-10 sm:pt-28 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-end",
        )}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <OfficialBadge />
            <PreviewBadge />
          </div>
          <h1 className="font-display text-foreground mt-4 max-w-4xl text-4xl leading-tight font-bold tracking-tight sm:text-5xl">
            {t("MCP.H1")}
          </h1>
          <p className="mt-4 max-w-3xl text-base text-(--wm-text-secondary) md:text-lg">
            {t("MCP.LEAD")}
          </p>

          <ul
            aria-label={t("MCP.CLIENTS_LABEL")}
            className="mt-5 flex flex-wrap gap-2"
          >
            {WANMO_CLIENTS.map((client) => (
              <li
                key={client.id}
                data-client={client.id}
                className="border-border text-foreground inline-flex h-8 items-center gap-1.5 border px-2.5 text-sm"
              >
                <McpClientMark id={client.id} size={16} />
                {client.name}
              </li>
            ))}
          </ul>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link href="/mcp/wanmo" data-cta="wanmo" className={cn(CTA, FOCUS)}>
              <Icon name="server" className="size-4" aria-hidden />
              {t("MCP.CTA_WANMO")}
              <Icon name="arrow-right" className="size-4" aria-hidden />
            </Link>
            <Link
              href="/ai-image"
              data-cta="ai-image"
              className={cn(CTA_GHOST, FOCUS, "h-11")}
            >
              <Icon name="image" className="size-4" aria-hidden />
              {t("MCP.CTA_IMAGE")}
            </Link>
          </div>
        </div>

        <div
          data-official-card
          className="bg-card border border-(--mx-accent) p-4 sm:p-5"
        >
          <p className="text-foreground flex items-start gap-2 text-sm">
            <Icon
              name="info"
              className="mt-0.5 size-4 shrink-0 text-(--wm-warn)"
              aria-hidden
            />
            {t("MCP.HERO_STATUS")}
          </p>
          <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-1">
            <div>
              <Pill icon="eye" tone="ok">
                {t("MCP.TOOLS_READ", { count: readOnly.length })}
              </Pill>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {readOnly.map((tool) => (
                  <li key={tool.name}>
                    <Pill icon={tool.icon} mono>
                      {tool.name}
                    </Pill>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <Pill icon="wallet" tone="warn">
                {t("MCP.TOOLS_PAID", { count: paid.length })}
              </Pill>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {paid.map((tool) => (
                  <li key={tool.name}>
                    <Pill icon={tool.icon} mono>
                      {tool.name}
                    </Pill>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <WorksTodayBadge />
            <Link
              href={{ pathname: "/mcp/wanmo", hash: "rest" }}
              className={cn(
                FOCUS,
                "text-foreground inline-flex items-center gap-1 text-sm font-medium underline underline-offset-4",
              )}
            >
              {t("MCP.REST_LINK")}
              <Icon name="arrow-right" className="size-3.5" aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      <section id="scenarios" data-track="official" className={SECTION}>
        <div className={WRAP}>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className={H2}>{t("MCP.SCENARIOS_TITLE")}</h2>
            <OfficialBadge />
          </div>
          <p className="mt-2 max-w-3xl text-sm text-(--wm-text-secondary)">
            {t("MCP.SCENARIOS_NOTE")}
          </p>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {scenarios.map((scenario) => (
              <ScenarioCard
                key={scenario.id}
                scenario={scenario}
                locale={locale}
              />
            ))}
          </ul>
        </div>
      </section>

      <section
        id="directory"
        data-track="community"
        className={cn(SECTION, "bg-muted/20")}
      >
        <div className={WRAP}>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className={H2}>{t("MCP.DIRECTORY_TITLE")}</h2>
            <CommunityBadge />
            <Pill icon="layers">
              {t("MCP.STAT_SERVERS", { count: MCP_SERVERS.length })}
            </Pill>
          </div>
          <p className="mt-2 max-w-3xl text-sm text-(--wm-text-secondary)">
            {t("MCP.DIRECTORY_NOTE")}
          </p>
          <div className="mt-5">
            <McpDirectory locale={locale} repoUrl={props.repoUrl} />
          </div>
        </div>
      </section>

      <section id="levels" className={SECTION}>
        <div className={WRAP}>
          <h2 className={H2}>{t("MCP.LEVELS_TITLE")}</h2>
          <ul className="mt-5 grid gap-3 md:grid-cols-3">
            {MCP_INTEGRATION_LEVEL_IDS.map((level) => (
              <li
                key={level}
                data-legend={level}
                className={cn(CARD, "flex flex-col items-start gap-2 p-4")}
              >
                <LevelBadge level={level} locale={locale} />
                <p className="text-sm leading-snug text-(--wm-text-secondary)">
                  {MCP_INTEGRATION_META[level].body[locale]}
                </p>
              </li>
            ))}
          </ul>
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
            <h2 className={H2}>{t("MCP.SUBMIT_TITLE")}</h2>
            <p className="mt-2 max-w-2xl text-sm text-(--wm-text-secondary)">
              {t("MCP.SUBMIT_BODY")}
            </p>
          </div>
          <SubmitLinks repoUrl={props.repoUrl} />
        </div>
      </section>
    </div>
  );
}
