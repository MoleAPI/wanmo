"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { APP_VALUES } from "@/lib/config/constants";
import { GuideIcon } from "@/components/pages/docs/guide-icon";
import { matchesGuide } from "@/components/pages/docs/guide-search";
import {
  SETUP_GUIDES,
  type SetupGuide,
} from "@/components/pages/docs/setup-guides";
import {
  ccSwitchApps,
  ccSwitchLink,
  desktopApps,
  desktopLink,
} from "@/components/pages/docs/cli/cc-switch/cc-switch-link";
import { useFetchTokenKeyMutation } from "@/hooks/billing/token-hook";
import { useDeepLink } from "@/hooks/ui/use-deep-link";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";

const tools = ccSwitchApps.map((app) => ({
  ...app,
  slug: app.slug ?? app.app,
}));
const featured = [...desktopApps, { slug: "cc-switch" }, ...tools];
const manual = SETUP_GUIDES.filter(
  (guide) => !featured.some((app) => app.slug === guide.slug),
);
const bySlug = new Map(SETUP_GUIDES.map((guide) => [guide.slug, guide]));

export default function TokenImports({ tokenId }: { tokenId: number }) {
  const t = useTranslations();
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);
  const fetchKey = useFetchTokenKeyMutation();
  const { openDeepLink, showInstall, installRef } = useDeepLink();
  const matches = (guide: SetupGuide) =>
    matchesGuide(t(guide.badgeKey, APP_VALUES), guide.slug, query);
  const cc = bySlug.get("cc-switch")!;
  const ccMatch = matches(cc);
  const children = tools.filter(
    (tool) => ccMatch || matches(bySlug.get(tool.slug)!),
  );
  const clients = desktopApps.filter((app) => matches(bySlug.get(app.slug)!));
  const docs = manual.filter(matches);
  const rowClass =
    "hover:bg-muted flex min-h-12 min-w-0 items-center gap-3 max-[380px]:gap-2 rounded-lg px-2 py-2 text-left text-sm font-medium focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";
  function brand(g: SetupGuide) {
    return (
      <>
        <span
          aria-hidden
          className="flex size-6 shrink-0 items-center justify-center"
        >
          <GuideIcon
            iconKey={g.iconKey}
            logoSrc={g.logoSrc}
            logoBg={g.logoBg}
            logoMono={g.logoMono}
            accentClass={g.color.accent}
            size={24}
          />
        </span>
        <span className="min-w-0 flex-1 break-words">
          {t(g.badgeKey, APP_VALUES)}
        </span>
      </>
    );
  }
  function guide(g: SetupGuide, only = false) {
    return (
      <Link
        key={g.slug}
        target="_blank"
        rel="noopener noreferrer"
        prefetch={false}
        href={g.href}
        className={
          only
            ? rowClass + " w-full"
            : "text-muted-foreground hover:text-primary flex min-h-11 min-w-11 max-w-[42%] items-center justify-center rounded-lg px-2"
        }
        aria-label={
          t(g.badgeKey, APP_VALUES) + " · " + t("MODEL_PAGE.VIEW_DOCS")
        }
      >
        {only && brand(g)}
        <span
          className={
            only
              ? "text-muted-foreground inline-flex max-w-[42%] items-center gap-1 text-xs leading-4"
              : "inline-flex items-center gap-1 text-xs leading-4"
          }
        >
          <span className={only ? undefined : "max-[380px]:sr-only"}>
            {t("MODEL_PAGE.VIEW_DOCS")}
          </span>
          <Icon name="external-link" className="size-3.5 shrink-0" />
        </span>
      </Link>
    );
  }
  function launch(app: (typeof desktopApps)[number] | (typeof tools)[number]) {
    const g = bySlug.get(app.slug)!;
    return (
      <div key={app.slug} className="flex items-center justify-between gap-1">
        <button
          type="button"
          className={rowClass + " flex-1 disabled:opacity-50"}
          disabled={fetchKey.isPending}
          onClick={(e) =>
            fetchKey.mutate(
              { id: tokenId },
              {
                onSuccess: ({ key }) =>
                  openDeepLink(
                    e,
                    "app" in app
                      ? ccSwitchLink(app, "sk-" + key)
                      : desktopLink(app.slug, "sk-" + key),
                  ),
              },
            )
          }
        >
          {brand(g)}
          <span className="text-primary inline-flex items-center gap-1 text-xs">
            {t("THEME.IMPORT")}
            <Icon name="arrow-up-right" className="size-3.5 shrink-0" />
          </span>
        </button>
        {guide(g)}
      </div>
    );
  }
  return (
    <>
      <Input
        type="search"
        className="h-10 shrink-0"
        placeholder={t("DOCS_INDEX.PATHS_TITLE")}
        aria-label={t("DOCS_INDEX.PATHS_TITLE")}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setExpanded(!!e.target.value.trim());
        }}
      />
      {showInstall && (
        <div
          ref={installRef}
          role="status"
          className="text-muted-foreground text-sm"
        >
          {t("TOKEN.CONNECT_HELP")}
        </div>
      )}
      <div className="min-h-0 overflow-y-auto overscroll-contain" key={query}>
        {clients.map(launch)}
        {children.length > 0 && (
          <>
            <div className="flex items-center justify-between gap-1">
              <button
                type="button"
                className={rowClass + " flex-1"}
                aria-expanded={expanded}
                onClick={() => setExpanded(!expanded)}
              >
                {brand(cc)}
                <Icon
                  name="chevron-down"
                  className={expanded ? "size-4 rotate-180" : "size-4"}
                />
              </button>
              {guide(cc)}
            </div>
            {expanded && (
              <div className="border-border ml-4 border-l pl-2 max-[380px]:ml-2 max-[380px]:pl-1">
                {children.map(launch)}
              </div>
            )}
          </>
        )}
        {docs.length > 0 && (
          <div className="border-border mt-1 border-t pt-2">
            {docs.map((g) => guide(g, true))}
          </div>
        )}
        {!clients.length && !children.length && !docs.length && (
          <p className="text-muted-foreground py-6 text-center">
            {t("SEARCH.NO_RESULTS")}
          </p>
        )}
      </div>
      <Link
        className="text-primary inline-flex min-h-10 shrink-0 items-center gap-1 border-t pt-2 text-sm hover:underline"
        target="_blank"
        rel="noopener noreferrer"
        href="/docs/integrations"
      >
        {t("HOME.CODE.READ_DOCS")}
        <Icon name="external-link" className="size-3.5" />
      </Link>
    </>
  );
}
