"use client";

import {
  chatDocsNavGroups,
  chatDocsNavItemsOverview,
  ecosystemDocsNavItems,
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
  toolsNavigation,
} from "@/components/layout/nav/navigation";
import { WorkspaceSidebarHeader } from "@/components/pages/sidebar/chat/sidebar/workspace-header";
import {
  useSidebar,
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
import { useTranslations } from "next-intl";
import type { SidebarNavConfig } from "./app-sidebar";

function NavGroup(props: { label: string; items: NavigationItem[] }) {
  const t = useTranslations();
  const pathname = usePathname();
  const sidebar = useSidebar();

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
                    <PrefetchLink
                      href={item.href}
                      onClick={(e) => {
                        item.onClick?.(e);
                        if (sidebar.isMobile && !e.defaultPrevented)
                          sidebar.setOpenMobile(false);
                      }}
                    />
                  }
                  tooltip={t(item.name, APP_VALUES)}
                  isActive={isActive}
                  className={cn(
                    "max-md:min-h-11",
                    isActive && "bg-primary/10 text-primary font-medium",
                  )}
                >
                  {item.guideIcon ? (
                    <span
                      aria-hidden
                      className="flex size-4 shrink-0 items-center justify-center"
                    >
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
  if (props.navConfig === "chat") return <WorkspaceSidebarHeader />;
  if (props.navConfig === "workspace")
    return (
      <NavGroup
        label={t("SIDEBAR.NAVIGATE")}
        items={[
          { name: "NAV.HOME", href: "/", iconName: "house" },
          { name: "NAV.MODELS", href: "/models", iconName: "layers" },
          { name: "NAV.PRICING", href: "/pricing", iconName: "dollar-sign" },
          { name: "SIDEBAR.BILLING", href: "/billing", iconName: "wallet" },
          { name: "SIDEBAR.TOKENS", href: "/token", iconName: "key" },
          {
            name: "CHAT.NEW_CONVERSATION",
            href: "/chat",
            iconName: "plus",
            exact: true,
          },
        ]}
      />
    );

  if (props.navConfig === "generate") {
    return <GenerateSidebarNav authenticated={authenticated} />;
  }

  if (props.navConfig === "docs") {
    const platformDocs = pathname.startsWith("/docs/platform");
    const chatDocs = !platformDocs && pathname.startsWith("/docs/chat");
    const ecosystemDocs = /^\/docs\/(skills|mcp)/.test(pathname);
    const overview = ecosystemDocs
      ? ecosystemDocsNavItems
      : platformDocs
        ? platformDocsNavItemsOverview
        : chatDocs
          ? chatDocsNavItemsOverview
          : docsNavItemsOverview;
    const groups = ecosystemDocs
      ? []
      : platformDocs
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
      </>
    );
  }

  const navItems = sidebarNavigation().filter((item) => !item.hidden);
  return (
    <nav className="grid grid-cols-2 divide-x group-data-[collapsible=icon]:grid-cols-1 group-data-[collapsible=icon]:divide-x-0 group-data-[collapsible=icon]:divide-y [&_[data-sidebar=menu-button]]:h-auto md:[&_[data-sidebar=menu-button]]:min-h-10 [&_[data-sidebar=menu-button]>span:last-child]:wrap-anywhere [&_[data-sidebar=menu-button]>span:last-child]:whitespace-normal">
      <NavGroup label={t("BILLING.ACCOUNT")} items={navItems} />
      <NavGroup label={t("CHAT.TOOLS.MENU")} items={toolsNavigation} />
    </nav>
  );
}

function GenerateSidebarNav(props: { authenticated: boolean }) {
  const t = useTranslations();
  const items = navigation(props.authenticated).filter((item) => !item.hidden);
  return <NavGroup label={t("SIDEBAR.NAVIGATE")} items={items} />;
}
