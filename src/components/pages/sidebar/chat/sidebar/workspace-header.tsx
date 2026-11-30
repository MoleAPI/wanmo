"use client";

import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";

// The /chat sidebar names the surface Workspace and keeps creator tools one
// click away, without leading with them. v2.5 item 5: title at text-base and
// the links at text-sm in near-foreground ink, so the top-left reads crisply
// instead of as faint micro text.
export function WorkspaceSidebarHeader() {
  const t = useTranslations();
  const links = [
    { href: "/chat/presets", label: t("RP.SIDEBAR_TAB_PRESETS") },
    { href: "/chat/cards", label: t("RP.SIDEBAR_TAB_CARDS") },
    { href: "/chat/providers", label: t("CHAT.WORKSPACE.PROVIDERS") },
  ] as const;

  return (
    <div className="px-4 pt-3 pb-1.5 group-data-[collapsible=icon]:hidden">
      <div className="text-foreground text-base leading-snug font-semibold">
        {t("CHAT.WORKSPACE.TITLE")}
      </div>
      <nav className="text-foreground/80 mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm">
        {links.map((link, i) => (
          <span key={link.href} className="flex items-center gap-1.5">
            {i > 0 && (
              <span aria-hidden className="text-muted-foreground">
                ·
              </span>
            )}
            <Link
              href={link.href}
              className="hover:text-foreground font-medium transition-colors"
            >
              {link.label}
            </Link>
          </span>
        ))}
      </nav>
    </div>
  );
}
