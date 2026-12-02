"use client";

import {
  CompanyName,
  LOGO_INK_RATIO,
  LogoImage,
} from "@/components/elements/brand/brand";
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
  const markSize = navConfig === "default" ? 28 : 34;
  const pathname = usePathname();
  const studio = navConfig === "chat" && pathname === "/create";

  return (
    <Sidebar collapsible="icon" {...sidebarProps}>
      <SidebarHeader
        className={
          navConfig === "chat" ? "h-12 justify-center border-b py-0" : undefined
        }
      >
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              style={navConfig === "chat" ? { height: 47 } : undefined}
              className="py-0 [&_.wanmo-brand-wordmark_svg]:w-auto"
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
                    className="overflow-visible! group-data-[collapsible=icon]:hidden"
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
        <SidebarContent>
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
