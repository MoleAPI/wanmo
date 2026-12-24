"use client";

import { WorkspaceModes, StudioSplitButton } from "./workspace-modes";
import { Button } from "@/components/ui/button";
import { Link, usePathname } from "@/i18n/navigation";
import { AgentRunningBadge } from "../nav/agent-running-badge";
import { useAtomValue } from "jotai";
import { chatAgentModeAtom } from "@/store/chat-store";
import { DocsTabs } from "@/components/layout/docs/docs-tabs";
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
import { sidebarNavigation } from "@/components/layout/nav/navigation";
import { SidebarPageHeader } from "@/components/elements/content/sidebar-page-header";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useUserDisplay } from "@/hooks/ui/user-display-hook";
import { useTranslations } from "next-intl";

interface SidebarHeaderProps {
  showSearch?: boolean;
  navConfig?: SidebarNavConfig;
}

export function SidebarHeader(props: SidebarHeaderProps) {
  const t = useTranslations();
  const agent = useAtomValue(chatAgentModeAtom).on;
  const userDisplay = useUserDisplay();
  const pathname = usePathname();
  const studio = pathname === "/create";
  const page =
    (!props.navConfig || props.navConfig === "default") &&
    sidebarNavigation(true).find((item) => item.href === pathname);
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
      <header
        data-workspace-header
        className="bg-header z-20 grid h-14 shrink-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b px-2 xl:grid-cols-[1fr_minmax(0,20rem)_minmax(max-content,1fr)]"
      >
        <div className="flex min-w-0 items-center gap-2">
          <SidebarTrigger />
          <h1 className="hidden truncate text-sm font-medium lg:block">
            {t(
              studio
                ? "STUDIO.CREATE.H1"
                : agent
                  ? "CHAT.AGENT.TOGGLE"
                  : "NAV.CHAT",
            )}
          </h1>
        </div>
        <div className="flex min-w-0 justify-center">
          <WorkspaceModes />
        </div>
        <div className="flex min-w-0 items-center justify-end gap-1">
          {!studio && <AgentRunningBadge />}
          {studio ? <StudioSplitButton /> : <ChatStudioControls />}
          <Button
            variant="ghost"
            size="sm"
            className="hidden md:inline-flex"
            render={<Link href="/docs/platform" />}
          >
            <Icon name="book-open" className="size-4" />
            {t("NAV.DOCS")}
          </Button>
          <div className="hidden items-center gap-1 border-x px-1 md:flex">
            <NotifyBell />
            <LanguageToggle />
            <ThemeToggle />
          </div>
          {account}
          <div
            className={`flex shrink-0 items-center gap-1 [&>button>span:not(.sr-only)]:hidden ${studio ? "invisible max-md:hidden" : ""}`}
            aria-hidden={studio || undefined}
            inert={studio || undefined}
          >
            <ChatActionsMenu />
          </div>
        </div>
      </header>
    );
  }
  return (
    <header className="bg-header sticky top-0 z-20 flex h-14 shrink-0 items-center border-b">
      <div className="flex h-full w-full items-center gap-1.5 px-2 sm:gap-2 sm:px-4">
        <SidebarTrigger className="-ml-1" />
        <Separator
          orientation="vertical"
          className="mx-1 h-8 self-auto! sm:mx-2"
        />
        {page && <SidebarPageHeader title={t(page.name)} />}
        {props.navConfig === "docs" && <DocsTabs />}
        {props.showSearch && props.navConfig !== "docs" && (
          <div className="max-w-56 min-w-0 flex-1">
            <DocsSearch />
          </div>
        )}
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {props.showSearch && props.navConfig === "docs" && (
            <div className="w-8 shrink-0 md:w-48 lg:w-60">
              <DocsSearch />
            </div>
          )}
          <AgentRunningBadge />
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
