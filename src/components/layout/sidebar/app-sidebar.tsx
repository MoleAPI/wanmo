"use client";

import { BrandLockup } from "@/components/elements/brand/brand";
import { Icon } from "@/components/ui/icon";
import { localDataOpenAtom } from "@/store/chat-store";
import { useSetAtom } from "jotai";
import { LanguageToggle } from "@/components/toggle/language-toggle";
import { ThemeToggle } from "@/components/toggle/theme-toggle";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { usePathname } from "@/i18n/navigation";
import { Link } from "@/i18n/navigation";
import { env } from "@/lib/config/env";
import { useTranslations } from "next-intl";
import NextLink from "next/link";
import * as React from "react";
import { SidebarNavigation } from "./sidebar-navigation";

export type SidebarNavConfig =
  "default" | "docs" | "chat" | "generate" | "workspace";

interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  navConfig?: SidebarNavConfig;
  chatContent?: React.ReactNode;
}

export function AppSidebar(props: AppSidebarProps) {
  const { navConfig = "default", chatContent, ...sidebarProps } = props;
  const t = useTranslations();
  const setDataOpen = useSetAtom(localDataOpenAtom);
  const pathname = usePathname();
  const studio = navConfig === "chat" && pathname === "/create";

  return (
    <Sidebar
      collapsible="icon"
      role={navConfig === "docs" ? "navigation" : undefined}
      aria-label={navConfig === "docs" ? t("DOCS_INDEX.TITLE") : undefined}
      {...sidebarProps}
    >
      <SidebarHeader className="h-14 justify-center border-b py-0">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              className="py-0 [&_.wanmo-brand-wordmark_svg]:w-auto"
              render={
                <Link
                  href="/"
                  className="flex w-full items-center gap-2 group-data-[collapsible=icon]:justify-center"
                >
                  <BrandLockup
                    size={28}
                    wordmarkClassName="group-data-[collapsible=icon]:hidden"
                  />
                </Link>
              }
            />
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      {navConfig === "chat" || navConfig === "generate" ? (
        <>
          <SidebarNavigation navConfig={studio ? "workspace" : navConfig} />
          {chatContent}
        </>
      ) : (
        <SidebarContent
          className={
            navConfig === "default"
              ? "group-data-[collapsible=icon]:overflow-y-auto"
              : undefined
          }
        >
          <SidebarNavigation navConfig={navConfig} />
        </SidebarContent>
      )}
      <SidebarFooter className="border-t">
        {navConfig === "chat" && (
          <SidebarMenuButton
            onClick={() => setDataOpen(true)}
            tooltip={t("CHAT.DATA.TITLE")}
          >
            <Icon name="database" className="size-4" />
            <span>{t("CHAT.DATA.TITLE")}</span>
          </SidebarMenuButton>
        )}
        {navConfig !== "chat" && (
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                tooltip={t("FOOTER.STATUS")}
                render={
                  <NextLink
                    href={env.statusUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center gap-2 group-data-[collapsible=icon]:justify-center"
                  >
                    <span className="relative flex h-2 w-2 shrink-0 items-center justify-center">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-500 opacity-75" />
                      <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-green-500" />
                    </span>
                    <span className="group-data-[collapsible=icon]:hidden">
                      {t("FOOTER.STATUS")}
                    </span>
                  </NextLink>
                }
              />
            </SidebarMenuItem>
          </SidebarMenu>
        )}
        {navConfig !== "chat" && (
          <div className="flex items-center gap-1 px-1 group-data-[collapsible=icon]:hidden md:hidden">
            <LanguageToggle />
            <ThemeToggle />
          </div>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
