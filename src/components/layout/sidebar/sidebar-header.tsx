"use client";

import { barNavigation } from "@/components/layout/nav/navigation";
import { PrefetchLink } from "@/components/layout/nav/prefetch-link";
import { LoginLink } from "@/components/elements/brand/login-link";
import { Icon } from "@/components/ui/icon";
import { DocsSearch } from "@/components/layout/docs/docs-search";
import type { SidebarNavConfig } from "@/components/layout/sidebar/app-sidebar";
import { UserAvatar } from "@/components/layout/user/user-avatar";
import { UserDropdown } from "@/components/layout/user/user-dropdown";
import { ChatStudioControls } from "@/components/pages/sidebar/chat/layout/chat-studio-split";
import { ChatActionsMenu } from "@/components/pages/sidebar/chat/chat-actions-menu";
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
      <header className="bg-header z-20 flex h-12 shrink-0 items-center gap-2 border-b px-2">
        <SidebarTrigger />
        <span className="min-w-0 flex-1 truncate text-sm font-medium">
          {t("NAV.CHAT")}
        </span>
        <ChatStudioControls />
        <ChatActionsMenu />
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
        {props.navConfig === "docs" && (
          <nav className="docs-main-nav hidden min-w-0 shrink-0 items-center gap-3 whitespace-nowrap text-xs font-medium">
            {barNavigation(!!userDisplay.user).map((item) => (
              <PrefetchLink
                key={item.name}
                href={item.href}
                className="hover:text-primary"
              >
                {t(item.name)}
              </PrefetchLink>
            ))}
          </nav>
        )}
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
