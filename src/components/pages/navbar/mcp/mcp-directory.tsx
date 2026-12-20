"use client";

import { SubmitLinks } from "@/components/pages/navbar/skills/skills-hub";
import {
  CARD,
  CTA_GHOST,
  FILTER,
  FILTER_OFF,
  FILTER_ON,
  FOCUS,
  PILL,
} from "@/components/pages/navbar/skills/skills-style";
import { LicenseBadge } from "@/components/pages/navbar/skills/skills-ui";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import type { IconName } from "@/lib/config/icon-map";
import { filterMcpServers, MCP_QUERY_MAX } from "@/lib/ecosystem/mcp-filter";
import {
  getMcpCategory,
  MCP_CATEGORIES,
  MCP_INTEGRATION_LEVEL_IDS,
  MCP_INTEGRATION_META,
  MCP_SERVERS,
  MCP_TRANSPORT_IDS,
  MCP_TRANSPORT_META,
  type McpLocale,
  type McpServerEntry,
} from "@/lib/ecosystem/mcp-registry";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";
import type { ReactNode } from "react";
import { LevelBadge, RuntimeBadge } from "./mcp-ui";

// nuqs owns the URL state (?q=&category=&transport=&level=). One value per
// parameter; a value outside its list parses to null and filters nothing.
const PARSERS = {
  q: parseAsString.withDefault(""),
  category: parseAsStringLiteral(MCP_CATEGORIES.map((entry) => entry.id)),
  transport: parseAsStringLiteral(MCP_TRANSPORT_IDS),
  level: parseAsStringLiteral(MCP_INTEGRATION_LEVEL_IDS),
};

function FilterButton(props: {
  active: boolean;
  onClick: () => void;
  icon?: IconName;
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

/**
 * Three lines: name, one-line summary, badges. The whole card is the link.
 * A third-party card never carries the official badge: its border stays
 * neutral and its maintainer is named on the first line.
 */
export function McpServerCard(props: {
  server: McpServerEntry;
  locale: McpLocale;
}) {
  const { server, locale } = props;
  const category = getMcpCategory(server.category);
  return (
    <li>
      <Link
        href={{ pathname: "/mcp/[slug]", params: { slug: server.slug } }}
        data-mcp={server.slug}
        data-track="community"
        className={cn(
          CARD,
          FOCUS,
          "group hover:border-foreground/40 flex h-full flex-col gap-2 p-4 transition-colors",
        )}
      >
        <span className="flex items-center gap-2">
          <span
            title={category.label[locale]}
            className="bg-muted flex size-8 shrink-0 items-center justify-center text-(--wm-text-secondary)"
          >
            <Icon name={category.icon} className="size-4" aria-hidden />
            <span className="sr-only">{category.label[locale]}</span>
          </span>
          <span className="text-foreground min-w-0 truncate text-base font-semibold">
            {server.title}
          </span>
          <span className="text-muted-foreground min-w-0 flex-1 truncate text-sm">
            {server.maintainer.name}
          </span>
          <Icon
            name="arrow-right"
            className="text-muted-foreground group-hover:text-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        </span>
        <span className="line-clamp-1 text-sm text-(--wm-text-secondary)">
          {server.summary[locale]}
        </span>
        <span className="mt-auto flex flex-wrap items-center gap-1.5">
          <LicenseBadge spdx={server.license.spdx} />
          <LevelBadge level={server.integrationLevel} locale={locale} />
          <RuntimeBadge runtime={server.runtimeLocation} locale={locale} />
        </span>
      </Link>
    </li>
  );
}

/**
 * Search, three single-select filters and the card grid of the third-party
 * directory. The server render already applies the URL's filters; after
 * that a change filters in the browser and nuqs replaces the URL.
 */
export function McpDirectory(props: { locale: McpLocale; repoUrl: string }) {
  const t = useTranslations();
  const [params, setParams] = useQueryStates(PARSERS, { history: "replace" });
  const results = filterMcpServers(MCP_SERVERS, {
    q: params.q,
    category: params.category ?? undefined,
    transport: params.transport ?? undefined,
    level: params.level ?? undefined,
  });
  const active =
    params.q.trim().length > 0 ||
    params.category !== null ||
    params.transport !== null ||
    params.level !== null;
  const clear = () => void setParams(null);
  const countBy = (match: (server: McpServerEntry) => boolean) =>
    MCP_SERVERS.filter(match).length;

  return (
    <div>
      <div className="space-y-3">
        <label className="border-border bg-card flex h-11 max-w-xl items-center gap-2 border px-3 focus-within:border-(--mx-accent)">
          <Icon
            name="search"
            className="text-muted-foreground size-4 shrink-0"
            aria-hidden
          />
          <span className="sr-only">{t("MCP.SEARCH_LABEL")}</span>
          <input
            type="search"
            name="q"
            value={params.q}
            maxLength={MCP_QUERY_MAX}
            autoComplete="off"
            placeholder={t("MCP.SEARCH_PLACEHOLDER")}
            onChange={(event) =>
              void setParams({ q: event.target.value || null })
            }
            className="text-foreground placeholder:text-muted-foreground h-full min-w-0 flex-1 bg-transparent text-sm outline-none"
          />
        </label>

        <FilterRow label={t("MCP.FILTER_CATEGORY")}>
          <FilterButton
            active={params.category === null}
            onClick={() => void setParams({ category: null })}
          >
            {t("MCP.ALL")}
          </FilterButton>
          {MCP_CATEGORIES.map((category) => (
            <FilterButton
              key={category.id}
              icon={category.icon}
              count={countBy((server) => server.category === category.id)}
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

        <FilterRow label={t("MCP.FILTER_TRANSPORT")}>
          <FilterButton
            active={params.transport === null}
            onClick={() => void setParams({ transport: null })}
          >
            {t("MCP.ALL")}
          </FilterButton>
          {MCP_TRANSPORT_IDS.map((transport) => (
            <FilterButton
              key={transport}
              mono
              icon={MCP_TRANSPORT_META[transport].icon}
              count={countBy((server) => server.transports.includes(transport))}
              active={params.transport === transport}
              onClick={() =>
                void setParams({
                  transport: params.transport === transport ? null : transport,
                })
              }
            >
              {MCP_TRANSPORT_META[transport].label[props.locale]}
            </FilterButton>
          ))}
        </FilterRow>

        <FilterRow label={t("MCP.FILTER_LEVEL")}>
          <FilterButton
            active={params.level === null}
            onClick={() => void setParams({ level: null })}
          >
            {t("MCP.ALL")}
          </FilterButton>
          {MCP_INTEGRATION_LEVEL_IDS.map((level) => (
            <FilterButton
              key={level}
              icon={MCP_INTEGRATION_META[level].icon}
              count={countBy((server) => server.integrationLevel === level)}
              active={params.level === level}
              onClick={() =>
                void setParams({
                  level: params.level === level ? null : level,
                })
              }
            >
              {MCP_INTEGRATION_META[level].label[props.locale]}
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
          {t("MCP.RESULTS", { count: results.length })}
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
            {t("MCP.CLEAR")}
          </button>
        )}
      </div>

      {results.length > 0 ? (
        <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((server) => (
            <McpServerCard
              key={server.slug}
              server={server}
              locale={props.locale}
            />
          ))}
        </ul>
      ) : (
        <div
          data-empty
          className={cn(CARD, "mt-3 flex flex-col items-start gap-4 p-6")}
        >
          <p className="text-foreground flex items-center gap-2 text-base font-semibold">
            <Icon name="search" className="size-5" aria-hidden />
            {t("MCP.EMPTY_TITLE")}
          </p>
          <p className="max-w-2xl text-sm text-(--wm-text-secondary)">
            {t("MCP.EMPTY_BODY")}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={clear}
              className={cn(CTA_GHOST, FOCUS)}
            >
              <Icon name="filter-x" className="size-4" aria-hidden />
              {t("MCP.CLEAR")}
            </button>
            <SubmitLinks repoUrl={props.repoUrl} />
          </div>
        </div>
      )}
    </div>
  );
}
