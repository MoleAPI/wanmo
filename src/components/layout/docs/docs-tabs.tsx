"use client";

import { usePathname } from "@/i18n/navigation";
import { PrefetchLink } from "@/components/layout/nav/prefetch-link";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

export function DocsTabs() {
  const t = useTranslations();
  const pathname = usePathname();
  const platformActive = pathname.startsWith("/docs/platform");
  const chatActive = pathname.startsWith("/docs/chat");
  const integrationsActive = pathname.startsWith("/docs/integrations");

  const tabClass = (active: boolean) =>
    cn(
      "flex h-12 shrink-0 items-center border-b-2 px-1 text-xs font-medium transition-colors",
      active
        ? "border-primary text-primary"
        : "text-muted-foreground hover:text-foreground border-transparent",
    );

  return (
    <nav
      aria-label={t("DOCS_PLATFORM.INDEX.TITLE")}
      className="no-scrollbar flex h-12 min-w-0 items-center gap-3 overflow-x-auto whitespace-nowrap"
    >
      <PrefetchLink href="/docs/platform" className={tabClass(platformActive)}>
        {t("DOCS_PLATFORM.COMMON.TAB_PLATFORM")}
      </PrefetchLink>
      <PrefetchLink
        href="/docs/integrations"
        className={tabClass(integrationsActive)}
      >
        {t("DOCS_CHAT.COMMON.TAB_INTEGRATIONS")}
      </PrefetchLink>
      <PrefetchLink href="/docs/chat" className={tabClass(chatActive)}>
        {t("DOCS_CHAT.COMMON.TAB_CHAT")}
      </PrefetchLink>
      {(["skills", "mcp"] as const).map((section) => (
        <PrefetchLink
          key={section}
          href={`/docs/${section}`}
          className={tabClass(pathname.startsWith(`/docs/${section}`))}
        >
          {section === "skills" ? "Skills" : "MCP"}
        </PrefetchLink>
      ))}
      <PrefetchLink href="/enterprise" className={tabClass(false)}>
        {t("NAV.ENTERPRISE")}
      </PrefetchLink>
    </nav>
  );
}
