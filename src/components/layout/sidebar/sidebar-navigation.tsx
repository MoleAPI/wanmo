"use client";

import {
  chatDocsNavGroups,
  chatDocsNavItemsOverview,
  docsNavGroups,
  docsNavItemsOverview,
  platformDocsNavGroups,
  platformDocsNavItemsOverview,
} from "@/components/layout/docs/docs-navigation";
import {
  type NavigationItem,
  isActiveLink,
  navigation,
  sidebarNavigation,
} from "@/components/layout/nav/navigation";
import { WorkspaceSidebarHeader } from "@/components/pages/sidebar/chat/sidebar/workspace-header";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { GuideIcon } from "@/components/pages/docs/guide-icon";
import { Icon } from "@/components/ui/icon";
import { APP_VALUES } from "@/lib/config/constants";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { usePathname } from "@/i18n/navigation";
import { PrefetchLink } from "@/components/layout/nav/prefetch-link";
import { cn } from "@/lib/utils";
import { useAui } from "@assistant-ui/react";
import { useTranslations } from "next-intl";
import type { SidebarNavConfig } from "./app-sidebar";

function NavGroup(props: { label: string; items: NavigationItem[] }) {
  const t = useTranslations();
  const pathname = usePathname();

  return (
    <SidebarGroup>
      <SidebarGroupLabel>{props.label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {props.items.map((item) => {
            const isActive = isActiveLink(pathname, item.href, item.exact);
            return (
              <SidebarMenuItem key={item.name}>
                <SidebarMenuButton
                  render={
                    <PrefetchLink href={item.href} onClick={item.onClick} />
                  }
                  tooltip={t(item.name, APP_VALUES)}
                  isActive={isActive}
                  className={cn(
                    isActive && "bg-primary/10 text-primary font-medium",
                  )}
                >
                  {item.guideIcon ? (
                    <span className="flex size-4 shrink-0 items-center justify-center">
                      <GuideIcon
                        iconKey={item.guideIcon.iconKey}
                        logoSrc={item.guideIcon.logoSrc}
                        logoBg={item.guideIcon.logoBg}
                        logoMono={item.guideIcon.logoMono}
                        accentClass={isActive ? "text-primary" : ""}
                        size={16}
                      />
                    </span>
                  ) : item.iconName ? (
                    <Icon
                      name={item.iconName}
                      className={cn("size-4", isActive && "text-primary")}
                    />
                  ) : null}
                  <span>{t(item.name, APP_VALUES)}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

interface SidebarNavigationProps {
  navConfig?: SidebarNavConfig;
}

export function SidebarNavigation(props: SidebarNavigationProps) {
  const t = useTranslations();
  const pathname = usePathname();
  const { data: user } = useAuthQuery();
  const authenticated = !!user;
  // A negotiated top-up bonus is what marks an enterprise partner account.
  const isPartner = (user?.topup_bonus_percent ?? 0) > 0;

  if (props.navConfig === "chat") {
    return (
      <ChatSidebarNav authenticated={authenticated} isPartner={isPartner} />
    );
  }

  if (props.navConfig === "generate") {
    return <GenerateSidebarNav authenticated={authenticated} />;
  }

  if (props.navConfig === "docs") {
    const mainNavItems = navigation(authenticated).filter(
      (item) => !item.hidden && item.href !== "/docs/platform",
    );
    const platformDocs = pathname.startsWith("/docs/platform");
    const chatDocs = !platformDocs && pathname.startsWith("/docs/chat");
    const overview = platformDocs
      ? platformDocsNavItemsOverview
      : chatDocs
        ? chatDocsNavItemsOverview
        : docsNavItemsOverview;
    const groups = platformDocs
      ? platformDocsNavGroups
      : chatDocs
        ? chatDocsNavGroups
        : docsNavGroups;
    return (
      <>
        <NavGroup label={t("DOCS_SIDEBAR.TITLE")} items={overview} />
        {groups.map((group) => (
          <NavGroup
            key={group.labelKey}
            label={t(group.labelKey)}
            items={group.items}
          />
        ))}
        <NavGroup label={t("SIDEBAR.NAVIGATE")} items={mainNavItems} />
      </>
    );
  }

  const navItems = sidebarNavigation(isPartner).filter((item) => !item.hidden);
  const sidebarPaths = new Set(navItems.map((item) => item.href));
  const mainNavItems = navigation(authenticated).filter(
    (item) => !item.hidden && !sidebarPaths.has(item.href),
  );

  return (
    <>
      <NavGroup label={t("SIDEBAR.MENU")} items={navItems} />
      <NavGroup label={t("SIDEBAR.NAVIGATE")} items={mainNavItems} />
    </>
  );
}

function ChatSidebarNav(props: { authenticated: boolean; isPartner: boolean }) {
  const t = useTranslations();
  const aui = useAui();

  const newThread = () => aui.threads().switchToNewThread();

  if (props.authenticated) {
    const accountItems = sidebarNavigation(props.isPartner);
    // /image sits in the Create submenu of the top bar; here it stays a
    // first-level entry next to /chat.
    const entries = navigation(true)
      .flatMap((item) => [item, ...(item.submenu ?? [])])
      .filter((item) => item.href === "/chat" || item.href === "/image")
      .map((item) =>
        item.href === "/chat" ? { ...item, onClick: newThread } : item,
      );
    const items = accountItems.toSpliced(1, 0, ...entries);
    return (
      <>
        <WorkspaceSidebarHeader />
        <NavGroup label={t("SIDEBAR.MENU")} items={items} />
      </>
    );
  }

  const items = navigation(false)
    .filter((item) => !item.hidden)
    .map((item) =>
      item.href === "/chat" ? { ...item, onClick: newThread } : item,
    );

  return (
    <>
      <WorkspaceSidebarHeader />
      <NavGroup label={t("SIDEBAR.NAVIGATE")} items={items} />
    </>
  );
}

function GenerateSidebarNav(props: { authenticated: boolean }) {
  const t = useTranslations();
  // /image sits in the Create submenu of the top bar; this sidebar is the
  // image page's own, so it keeps its first-level entry.
  const items = navigation(props.authenticated)
    .filter((item) => !item.hidden)
    .flatMap((item) => [
      item,
      ...(item.submenu ?? []).filter((sub) => sub.href === "/image"),
    ]);
  return <NavGroup label={t("SIDEBAR.NAVIGATE")} items={items} />;
}
