"use client";

import { LoginLink } from "@/components/elements/brand/login-link";
import { CompanyName } from "@/components/elements/brand/brand";
import { Link } from "@/i18n/navigation";
import { ChatStudioControls } from "@/components/pages/sidebar/chat/layout/chat-studio-split";
import { Icon } from "@/components/ui/icon";
import { DocsSearch } from "@/components/layout/docs/docs-search";
import type { SidebarNavConfig } from "@/components/layout/sidebar/app-sidebar";
import { UserAvatar } from "@/components/layout/user/user-avatar";
import { UserDropdown } from "@/components/layout/user/user-dropdown";
import { ChatActionsMenu } from "@/components/pages/sidebar/chat/chat-actions-menu";
import { ChatControls } from "@/components/pages/sidebar/chat/chat-elements";
import { ImageActionsMenu } from "@/components/pages/sidebar/image/image-actions-menu";
import { NotifyBell } from "@/components/elements/notify/notify-bell";
import { LanguageToggle } from "@/components/toggle/language-toggle";
import { ThemeToggle } from "@/components/toggle/theme-toggle";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useUserDisplay } from "@/hooks/ui/user-display-hook";
import { useTranslations } from "next-intl";

interface SidebarHeaderProps {
  showSearch?: boolean;
  navConfig?: SidebarNavConfig;
}

export function SidebarHeader(props: SidebarHeaderProps) {
  const t = useTranslations();
  const userDisplay = useUserDisplay();
  const account = userDisplay.user ? (
    <UserDropdown>
      <button
        aria-label={t("COMMON.OPEN_MENU")}
        className="hover:bg-accent cursor-pointer rounded-md p-1 transition-colors"
      >
        <UserAvatar />
      </button>
    </UserDropdown>
  ) : (
    <LoginLink
      aria-label={t("NAV.LOG_IN")}
      className="hover:bg-accent rounded-md p-1 transition-colors"
    >
      <Icon name="log-in" className="size-5" />
    </LoginLink>
  );
  if (props.navConfig === "chat") {
    return (
      <header className="bg-header z-20 grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-1 gap-y-1 border-b p-2 lg:grid-cols-[auto_minmax(0,1fr)_auto_auto] lg:gap-x-2">
        <div className="flex min-w-0 items-center">
          <SidebarTrigger />
          <nav aria-label={t("SIDEBAR.NAVIGATE")} className="flex items-center">
            {(
              [
                ["/", "house", "NAV.HOME"],
                ["/models", "layout-grid", "NAV.MODELS"],
                ["/docs", "book-open", "NAV.DOCS"],
              ] as const
            ).map(([href, icon, label]) => (
              <Link
                key={href}
                href={href}
                title={t(label)}
                aria-label={t(label)}
                className="hover:bg-accent flex h-8 min-w-8 items-center justify-center rounded-md px-1"
              >
                <Icon
                  name={icon}
                  className={href === "/" ? "hidden size-4 md:block" : "size-4"}
                />
                {href === "/" && (
                  <CompanyName glyphHeight={12} className="md:hidden" />
                )}
              </Link>
            ))}
          </nav>
        </div>
        <div className="col-start-1 row-start-2 min-w-0 lg:col-start-2 lg:row-start-1">
          <ChatControls />
        </div>
        <div className="col-start-2 row-start-2 flex justify-end lg:col-start-3 lg:row-start-1">
          <ChatStudioControls />
        </div>
        <div className="col-start-2 row-start-1 flex items-center justify-end gap-1 lg:col-start-4">
          <div className="hidden items-center xl:flex">
            <NotifyBell />
            <LanguageToggle />
            <ThemeToggle />
          </div>
          <ChatActionsMenu />
          {account}
        </div>
      </header>
    );
  }
  return (
    <header className="bg-header sticky top-0 z-20 flex h-12 shrink-0 items-center border-b transition-[width,height] ease-linear">
      <div className="flex h-full w-full items-center gap-1.5 px-2 sm:gap-2 sm:px-4">
        <SidebarTrigger className="-ml-1" />
        <Separator
          orientation="vertical"
          className="mx-1 h-8 self-auto! sm:mx-2"
        />
        {props.showSearch && (
          <div className="max-w-56 min-w-0 flex-1">
            <DocsSearch />
          </div>
        )}
        <div className="ml-auto flex items-center gap-2">
          <NotifyBell />
          <div className="hidden items-center gap-2 md:flex">
            <LanguageToggle />
            <ThemeToggle />
          </div>
          {props.navConfig === "generate" && <ImageActionsMenu />}
          {account}
        </div>
      </div>
    </header>
  );
}
