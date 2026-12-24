"use client";

import { ContentBoundary } from "@/components/elements/feedback/content-boundary";
import type { SidebarNavConfig } from "@/components/layout/sidebar/app-sidebar";
import { SkipLink } from "@/components/layout/skip-link";
import { AppSidebar } from "@/components/layout/sidebar/app-sidebar";
import { SidebarHeader } from "@/components/layout/sidebar/sidebar-header";
import { TermsAcceptanceGate } from "@/components/pages/auth/terms-acceptance-gate";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { sidebarOpenAtom } from "@/store/client-store";
import { useAtom } from "jotai";
import { usePathname } from "@/i18n/navigation";
import { useEffect, useRef } from "react";

export function PageContent(props: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex w-full min-w-0 flex-col gap-0 p-4 pb-8 md:p-6 md:pb-10",
        props.className,
      )}
    >
      {props.children}
    </div>
  );
}

import { EmptyBalanceBanner } from "@/components/pages/sidebar/billing/account-stats";
interface SidebarLayoutProps {
  navConfig?: SidebarNavConfig;
  showSearch?: boolean;
  before?: React.ReactNode;
  chatContent?: React.ReactNode;
  children: React.ReactNode;
}

export function SidebarLayout(props: SidebarLayoutProps) {
  const [open, setOpen] = useAtom(sidebarOpenAtom);
  const pathname = usePathname();
  const surface =
    pathname === "/create" || pathname.startsWith("/create/")
      ? "studio"
      : pathname === "/chat" || pathname.startsWith("/chat/")
        ? "chat"
        : null;
  const previous = useRef<typeof surface>(null);
  useEffect(() => {
    if (
      props.navConfig !== "chat" ||
      !surface ||
      !window.matchMedia("(min-width: 768px)").matches ||
      previous.current === surface
    )
      return;
    previous.current = surface;
    setOpen(surface === "chat");
  }, [props.navConfig, surface, setOpen]);
  const isChat = props.navConfig === "chat" || props.navConfig === "generate";

  return (
    <SidebarProvider
      style={
        !props.navConfig || props.navConfig === "default"
          ? ({ "--sidebar-width": "19rem" } as React.CSSProperties)
          : undefined
      }
      open={open}
      onOpenChange={setOpen}
      className={props.navConfig === "docs" ? "docs-theme" : undefined}
      data-theme-scope={
        props.navConfig === "chat"
          ? "chat"
          : props.navConfig === "generate"
            ? "image"
            : undefined
      }
    >
      {props.before}
      <TermsAcceptanceGate />
      <SkipLink />
      <AppSidebar navConfig={props.navConfig} chatContent={props.chatContent} />
      <SidebarInset className={isChat ? "overflow-hidden" : undefined}>
        <SidebarHeader
          showSearch={props.showSearch}
          navConfig={props.navConfig}
        />
        {props.navConfig !== "docs" && <EmptyBalanceBanner />}
        {/* Chat owns its own scroll area, so it stays clamped to the viewport.
            Everywhere else the row must grow to its content: a sticky child
            cannot outlive its parent's box, so clamping it to one screen made
            the docs tab bar scroll away at the first viewport boundary. */}
        <div
          id="main-content"
          tabIndex={-1}
          data-workspace-content={isChat ? "" : undefined}
          className={cn(
            "flex min-w-0",
            isChat ? "min-h-0 flex-1" : "min-h-0 flex-1 md:min-h-fit",
          )}
        >
          <ContentBoundary>{props.children}</ContentBoundary>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
