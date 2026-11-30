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
import { Pill } from "@/components/pages/navbar/skills/skills-ui";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import type { TranslationKey } from "@/lib/config/constants";
import {
  WANMO_KEY_ENV,
  type WanmoAuthKind,
  type WanmoClientConfig,
  type WanmoRestSnippet,
} from "@/lib/ecosystem/mcp-config";
import {
  MCP_TRANSPORT_META,
  WANMO_OFFICIAL_MCP,
  type McpLocale,
} from "@/lib/ecosystem/mcp-registry";
import { WANMO_MCP_STEPS } from "@/lib/ecosystem/mcp-seo";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { ConfigSwitcher, type ClientTab } from "./config-switcher";
import {
  AccessBadge,
  OfficialBadge,
  PreviewBadge,
  WorksTodayBadge,
} from "./mcp-ui";

const AUTH_LABEL: Record<WanmoAuthKind, TranslationKey> = {
  oauth: "MCP.WANMO.AUTH_OAUTH",
  "bearer-env": "MCP.WANMO.AUTH_BEARER",
};

const TH = "text-muted-foreground px-3 py-2 text-start text-sm font-medium";
const TD = "px-3 py-3 align-top text-sm";

/**
 * /mcp/wanmo. Every string that carries a host (the planned endpoint, the
 * server card link, the config templates, the REST snippets) is built on
 * the server from the request origin and handed in as a prop, so the first
 * client render matches the HTML: nothing here reads the browser's
 * location, so there is no React #418.
 *
 * The page says Preview wherever it shows an MCP config, and the only Copy
 * buttons for code belong to the REST API, which works today.
 */
export function WanmoMcpPage(props: {
  locale: McpLocale;
  /** The planned remote endpoint for this request's origin. */
  endpoint: string;
  /** The WebMCP server card this site serves, on this request's origin. */
  serverCardUrl: string;
  restBase: string;
  configs: WanmoClientConfig[];
  stdioTemplate: string;
  rest: WanmoRestSnippet[];
}) {
  const t = useTranslations();
  const { locale } = props;
  const mcp = WANMO_OFFICIAL_MCP;
  const preview = mcp.status === "preview";

  const clients: ClientTab[] = props.configs.map((config) => ({
    id: config.id,
    name: config.name,
    status: config.status,
    statusLabel: t(config.status === "preview" ? "MCP.PREVIEW" : "MCP.LIVE"),
    transportLabel: MCP_TRANSPORT_META[config.transport].label[locale],
    authLabel: t(AUTH_LABEL[config.auth]),
    target: config.target[locale],
    code: config.code[locale],
    note: config.note[locale],
  }));

  return (
    <div className="relative" data-track="official">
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
          <span aria-current="page" className="text-foreground">
            {mcp.name}
          </span>
        </nav>

        <div className="mt-6 flex items-start gap-4">
          <span className="bg-primary/10 hidden size-12 shrink-0 items-center justify-center text-(--mx-ink) sm:flex">
            <Icon name="server" className="size-6" aria-hidden />
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-foreground text-3xl leading-tight font-bold tracking-tight sm:text-4xl">
              {t("MCP.WANMO.H1")}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <OfficialBadge />
              {preview && <PreviewBadge />}
              {mcp.transports.map((transport) => (
                <Pill
                  key={transport}
                  icon={MCP_TRANSPORT_META[transport].icon}
                  mono
                >
                  {MCP_TRANSPORT_META[transport].label[locale]}
                </Pill>
              ))}
            </div>
          </div>
        </div>

        <p className="mt-5 max-w-3xl text-base text-(--wm-text-secondary) md:text-lg">
          {mcp.summary[locale]}
        </p>

        {preview && (
          <div
            role="note"
            data-banner="preview"
            className="bg-card mt-6 border border-(--wm-warn) p-4"
          >
            <p className="text-foreground flex items-center gap-2 text-base font-semibold">
              <Icon
                name="circle-dashed"
                className="size-5 shrink-0 text-(--wm-warn)"
                aria-hidden
              />
              {t("MCP.WANMO.BANNER_TITLE")}
            </p>
            <p className="mt-2 max-w-3xl text-sm leading-snug text-(--wm-text-secondary)">
              {t("MCP.WANMO.BANNER_BODY", {
                endpoint: props.endpoint,
                package: mcp.package.name,
              })}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <a
                href={props.serverCardUrl}
                data-server-card
                className={cn(
                  FOCUS,
                  "text-foreground inline-flex items-center gap-1.5 text-sm font-medium underline underline-offset-4",
                )}
              >
                <Icon name="file-text" className="size-4" aria-hidden />
                {t("MCP.WANMO.SERVER_CARD")}
              </a>
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <a href="#rest" data-cta="rest" className={cn(CTA, FOCUS)}>
            <Icon name="terminal" className="size-4" aria-hidden />
            {t("MCP.WANMO.CTA_REST")}
          </a>
          <Link
            href="/token"
            data-cta="token"
            className={cn(CTA_GHOST, FOCUS, "h-11")}
          >
            <Icon name="key" className="size-4" aria-hidden />
            {t("MCP.WANMO.CTA_KEY")}
          </Link>
        </div>
      </section>

      <section id="tools" className={SECTION}>
        <div className={WRAP}>
          <h2 className={H2}>{t("MCP.WANMO.TOOLS_TITLE")}</h2>
          <p className="mt-2 max-w-3xl text-sm text-(--wm-text-secondary)">
            {t("MCP.WANMO.TOOLS_NOTE")}
          </p>
          <div className={cn(CARD, "mt-5 overflow-x-auto")}>
            <table data-tools className="w-full min-w-[720px] border-collapse">
              <thead>
                <tr className="border-border border-b">
                  <th scope="col" className={TH}>
                    {t("MCP.WANMO.COL_TOOL")}
                  </th>
                  <th scope="col" className={TH}>
                    {t("MCP.WANMO.COL_ACCESS")}
                  </th>
                  <th scope="col" className={TH}>
                    {t("MCP.WANMO.COL_DOES")}
                  </th>
                  <th scope="col" className={TH}>
                    {t("MCP.WANMO.COL_GUARD")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {mcp.tools.map((tool) => (
                  <tr
                    key={tool.name}
                    data-tool={tool.name}
                    data-access={tool.access}
                    className="border-border border-b last:border-b-0"
                  >
                    <th scope="row" className={cn(TD, "text-start")}>
                      <span className="text-foreground flex items-center gap-2 font-mono font-semibold whitespace-nowrap">
                        <Icon
                          name={tool.icon}
                          className="size-4 shrink-0 text-(--mx-ink)"
                          aria-hidden
                        />
                        {tool.name}
                      </span>
                      {tool.inputs.length > 0 && (
                        <span className="text-muted-foreground mt-1.5 block font-mono text-xs font-normal">
                          {tool.inputs.join(", ")}
                        </span>
                      )}
                    </th>
                    <td className={TD}>
                      <AccessBadge access={tool.access} />
                      <span className="text-muted-foreground mt-1.5 block font-mono text-xs whitespace-nowrap">
                        readOnlyHint: {String(tool.readOnlyHint)}
                      </span>
                    </td>
                    <td className={cn(TD, "text-foreground")}>
                      {tool.description[locale]}
                    </td>
                    <td className={cn(TD, "text-(--wm-text-secondary)")}>
                      {tool.guard[locale]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section id="guardrails" className={SECTION}>
        <div className={WRAP}>
          <h2 className={H2}>{t("MCP.WANMO.GUARDRAILS_TITLE")}</h2>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {mcp.guardrails.map((guard) => (
              <li
                key={guard.id}
                data-guardrail={guard.id}
                className={cn(CARD, "flex flex-col gap-2 p-4")}
              >
                <h3 className="text-foreground flex items-center gap-2 text-base font-semibold">
                  <Icon
                    name={guard.icon}
                    className="size-4 shrink-0 text-(--mx-ink)"
                    aria-hidden
                  />
                  {guard.title[locale]}
                </h3>
                <p className="text-sm leading-snug text-(--wm-text-secondary)">
                  {guard.body[locale]}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="connect" className={SECTION}>
        <div className={WRAP}>
          <h2 className={H2}>{t("MCP.WANMO.CONNECT_TITLE")}</h2>
          <ol className="mt-5 grid gap-3 md:grid-cols-3">
            {WANMO_MCP_STEPS.map((step, index) => (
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

          <div id="rest" className="mt-5 scroll-mt-20">
            <ConfigSwitcher
              label={t("MCP.WANMO.TAB_LABEL")}
              clients={clients}
              rest={props.rest}
              restNote={t("MCP.WANMO.REST_NOTE", {
                base: props.restBase,
                keyVar: WANMO_KEY_ENV,
              })}
            />
          </div>

          <div
            data-stdio
            data-published={String(mcp.package.published)}
            className={cn(CARD, "mt-6 space-y-3 p-4")}
          >
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-foreground flex items-center gap-2 text-base font-semibold">
                <Icon name="terminal" className="size-4" aria-hidden />
                {t("MCP.WANMO.STDIO_TITLE")}
              </h3>
              {!mcp.package.published && <PreviewBadge />}
            </div>
            <p className="max-w-3xl text-sm leading-snug text-(--wm-text-secondary)">
              {t("MCP.WANMO.STDIO_NOTE", {
                package: mcp.package.name,
                keyVar: WANMO_KEY_ENV,
              })}
            </p>
            <pre className="border-border bg-background text-foreground overflow-x-auto border border-dashed p-3 font-mono text-sm leading-relaxed">
              {props.stdioTemplate}
            </pre>
          </div>
        </div>
      </section>

      <section id="scenarios" className={SECTION}>
        <div className={WRAP}>
          <h2 className={H2}>{t("MCP.WANMO.SCENARIOS_TITLE")}</h2>
          <ul className="mt-5 grid gap-3 md:grid-cols-2">
            {mcp.scenarios.map((scenario) => (
              <li
                key={scenario.id}
                data-scenario={scenario.id}
                className={cn(CARD, "space-y-3 p-4")}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-foreground flex items-center gap-2 text-base font-semibold">
                    <Icon
                      name={scenario.icon}
                      className="size-4 shrink-0 text-(--mx-ink)"
                      aria-hidden
                    />
                    {scenario.title[locale]}
                  </h3>
                  <AccessBadge
                    access={scenario.spends ? "paid-write" : "read-only"}
                  />
                </div>
                <CopyField
                  kind="scenario"
                  text={scenario.prompt[locale]}
                  label={t("MCP.COPY_PROMPT")}
                  preview={t("MCP.WANMO.PROMPT_PREVIEW")}
                />
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="errors" className={SECTION}>
        <div className={WRAP}>
          <h2 className={H2}>{t("MCP.WANMO.ERRORS_TITLE")}</h2>
          <div className={cn(CARD, "mt-5 overflow-x-auto")}>
            <table data-errors className="w-full min-w-[640px] border-collapse">
              <thead>
                <tr className="border-border border-b">
                  <th scope="col" className={TH}>
                    {t("MCP.WANMO.COL_CODE")}
                  </th>
                  <th scope="col" className={TH}>
                    {t("MCP.WANMO.COL_CAUSE")}
                  </th>
                  <th scope="col" className={TH}>
                    {t("MCP.WANMO.COL_FIX")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {mcp.errors.map((error) => (
                  <tr
                    key={error.code}
                    data-error={error.code}
                    className="border-border border-b last:border-b-0"
                  >
                    <th
                      scope="row"
                      className={cn(
                        TD,
                        "text-foreground text-start font-mono font-semibold whitespace-nowrap",
                      )}
                    >
                      {error.code}
                    </th>
                    <td className={cn(TD, "text-(--wm-text-secondary)")}>
                      {error.cause[locale]}
                    </td>
                    <td className={cn(TD, "text-foreground")}>
                      {error.fix[locale]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section id="revoke" className={SECTION}>
        <div className={WRAP}>
          <h2 className={H2}>{t("MCP.WANMO.REVOKE_TITLE")}</h2>
          <ol data-revocation className="mt-5 grid gap-3 md:grid-cols-3">
            {mcp.revocation.map((step, index) => (
              <li
                key={step.text.en}
                data-available={step.available}
                className={cn(CARD, "flex flex-col items-start gap-2 p-4")}
              >
                <span className="flex items-center gap-2">
                  <span className="bg-primary/10 flex size-7 shrink-0 items-center justify-center font-mono text-sm font-semibold text-(--mx-ink)">
                    {index + 1}
                  </span>
                  {step.available === "today" ? (
                    <WorksTodayBadge />
                  ) : (
                    <PreviewBadge />
                  )}
                </span>
                <p className="text-foreground flex items-start gap-2 text-sm leading-snug">
                  <Icon
                    name={step.icon}
                    className="mt-0.5 size-4 shrink-0"
                    aria-hidden
                  />
                  {step.text[locale]}
                </p>
              </li>
            ))}
          </ol>
          <ul data-safety className="mt-5 space-y-2">
            {mcp.safety.map((line) => (
              <li
                key={line.en}
                className="text-foreground flex items-start gap-2 text-sm"
              >
                <Icon
                  name="shield-check"
                  className="mt-0.5 size-4 shrink-0 text-(--wm-ok)"
                  aria-hidden
                />
                {line[locale]}
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link href="/token" className={cn(CTA_GHOST, FOCUS)}>
              <Icon name="key" className="size-4" aria-hidden />
              {t("MCP.WANMO.TOKENS_LINK")}
            </Link>
            <Link href="/mcp" className={cn(CTA_GHOST, FOCUS)}>
              <Icon name="layers" className="size-4" aria-hidden />
              {t("MCP.DIRECTORY_TITLE")}
            </Link>
            <Link href="/skills" className={cn(CTA_GHOST, FOCUS)}>
              <Icon name="book-open" className="size-4" aria-hidden />
              {t("SKILLS.H1")}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
