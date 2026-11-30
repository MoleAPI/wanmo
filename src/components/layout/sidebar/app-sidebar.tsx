"use client";

import {
  CompanyName,
  LOGO_INK_RATIO,
  LogoImage,
} from "@/components/elements/brand/brand";
import { LoginLink } from "@/components/elements/brand/login-link";
import { UserAvatar } from "@/components/layout/user/user-avatar";
import { UserDropdown } from "@/components/layout/user/user-dropdown";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { SidebarTrigger } from "@/components/ui/sidebar";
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
import { Link } from "@/i18n/navigation";
import { env } from "@/lib/config/env";
import { useTranslations } from "next-intl";
import NextLink from "next/link";
import * as React from "react";
import { SidebarNavigation } from "./sidebar-navigation";

export type SidebarNavConfig = "default" | "docs" | "chat" | "generate";

interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  navConfig?: SidebarNavConfig;
  chatContent?: React.ReactNode;
}

export function AppSidebar(props: AppSidebarProps) {
  const { navConfig = "default", chatContent, ...sidebarProps } = props;
  const t = useTranslations();
  const auth = useAuthQuery();
  const markSize = navConfig === "chat" ? 34 : 28;

  return (
    <Sidebar collapsible="icon" {...sidebarProps}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              className={
                navConfig === "chat"
                  ? "py-0 [&_.wanmo-brand-wordmark_svg]:w-auto"
                  : "py-0"
              }
              render={
                <Link
                  href="/"
                  className="flex w-full items-center gap-2 group-data-[collapsible=icon]:justify-center"
                >
                  <LogoImage
                    className="shrink-0"
                    width={markSize}
                    height={markSize}
                  />
                  <CompanyName
                    glyphHeight={markSize * LOGO_INK_RATIO}
                    className="group-data-[collapsible=icon]:hidden"
                  />
                </Link>
              }
            />
          </SidebarMenuItem>
        </SidebarMenu>
        {navConfig === "chat" && (
          <SidebarTrigger className="absolute top-4 right-2" />
        )}
      </SidebarHeader>
      {navConfig === "chat" || navConfig === "generate" ? (
        <>
          <SidebarNavigation navConfig={navConfig} />
          {chatContent}
        </>
      ) : (
        <SidebarContent>
          <SidebarNavigation navConfig={navConfig} />
        </SidebarContent>
      )}
      <SidebarFooter className="border-t">
        {navConfig === "chat" && (
          <div className="flex items-center gap-2 px-2 py-1">
            {auth.data ? (
              <UserDropdown>
                <button type="button" aria-label={t("COMMON.OPEN_MENU")}>
                  <UserAvatar />
                </button>
              </UserDropdown>
            ) : (
              <LoginLink className="text-sm font-medium">
                {t("NAV.LOG_IN")}
              </LoginLink>
            )}
            <div className="ml-auto flex items-center">
              <LanguageToggle />
              <ThemeToggle />
            </div>
          </div>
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
