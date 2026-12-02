"use client";

import { AgentRunningBadge } from "./agent-running-badge";
import { BrandLockup } from "@/components/elements/brand/brand";
import { LoginLink } from "@/components/elements/brand/login-link";
import { NotifyBell } from "@/components/elements/notify/notify-bell";
import { Icon } from "@/components/ui/icon";
import { LanguageToggle } from "@/components/toggle/language-toggle";
import { ThemeToggle } from "@/components/toggle/theme-toggle";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { useHydrated } from "@/hooks/ui/use-hydrated";
import { Link, usePathname } from "@/i18n/navigation";
import { APP_VALUES, type TranslationKey } from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { Fragment, useRef } from "react";
import { MobileNav } from "./mobile-nav";
import { PrefetchLink } from "./prefetch-link";
import { barNavigation, isActiveLink, type NavigationItem } from "./navigation";

// Button padding separates labels; gaps keep adjacent surfaces apart.
function BarGap(props: { edge?: boolean }) {
  return (
    <span
      aria-hidden
      data-nav-gap={props.edge ? "edge" : "item"}
      className={cn("min-w-0.5 shrink", props.edge ? "w-2" : "w-1")}
    />
  );
}

// Full-height feedback stays aligned with the fixed header.
const SUBMENU_TRIGGER =
  "h-full flex items-center rounded-none bg-transparent px-2.5 xl:px-3 py-0 text-xs font-medium tracking-[0.02em] whitespace-nowrap text-(--wm-text-secondary) uppercase transition-colors duration-150 hover:bg-accent hover:text-primary active:bg-accent active:text-primary focus-visible:bg-accent data-[active=true]:bg-accent data-[active=true]:text-primary data-[active=true]:font-semibold data-open:bg-accent data-open:text-primary data-open:font-semibold data-open:hover:bg-accent data-open:focus:bg-accent data-popup-open:bg-accent data-popup-open:text-primary data-popup-open:font-semibold data-popup-open:hover:bg-accent motion-reduce:transform-none motion-reduce:transition-colors [&>svg]:transition-transform [&>svg]:duration-150 data-open:[&>svg]:rotate-180 data-popup-open:[&>svg]:rotate-180 motion-reduce:[&>svg]:transition-none";

export function Navbar(props: { authSlot?: React.ReactNode }) {
  const t = useTranslations();
  const pathname = usePathname();
  const authQuery = useAuthQuery();
  const hydrated = useHydrated();
  const navRowRef = useRef<HTMLDivElement>(null);

  // Gate on hydrated or the first client render mismatches the logged-out shell.
  const navItems = barNavigation(hydrated && !!authQuery.data);
  const docsItem = navItems.find((item) => item.name === "NAV.DOCS");
  // Rendered in navigation() order; only Docs (its own mega menu) sits last.
  const barItems = navItems.filter((item) => item.name !== "NAV.DOCS");

  const docsSubmenuGroups: {
    group: TranslationKey;
    items: NavigationItem[];
  }[] = [];
  for (const link of docsItem?.submenu ?? []) {
    const key = link.group ?? docsItem!.name;
    let bucket = docsSubmenuGroups.find((g) => g.group === key);
    if (!bucket) {
      bucket = { group: key, items: [] };
      docsSubmenuGroups.push(bucket);
    }
    bucket.items.push(link);
  }

  return (
    <nav className="navbar-scroll border-border/70 bg-header/75 fixed top-0 right-0 left-0 z-50 border-b backdrop-blur-md">
      <div
        ref={navRowRef}
        className="mx-auto flex h-14 max-w-[1280px] items-center justify-between px-4 font-mono sm:px-6 lg:px-8"
      >
        <div className="flex shrink-0 items-center gap-2">
          <MobileNav />
          <Link href="/" prefetch={false} className="flex items-center">
            {/* Spec v2.4 §9: mark and WAN/MO wordmark at one visual height on
                one centre line; an 18px box on phones keeps the old footprint (the
                bar is full there), 28px from sm. */}
            <BrandLockup
              size="var(--wanmo-mark)"
              className="[--wanmo-mark:18px] sm:[--wanmo-mark:28px]"
            />
          </Link>
        </div>

        <div data-nav-bar className="hidden h-14 min-w-0 items-stretch lg:flex">
          <BarGap edge />
          {barItems.map((item, index) => (
            <Fragment key={item.name}>
              {index > 0 && <BarGap />}
              {item.submenu ? (
                <NavigationMenu className="h-full flex-none items-stretch">
                  <NavigationMenuList className="h-full items-stretch">
                    <NavigationMenuItem className="flex h-full items-center">
                      <NavigationMenuTrigger
                        nativeButton={false}
                        className={SUBMENU_TRIGGER}
                        data-active={isActiveLink(
                          pathname,
                          item.href,
                          item.exact,
                        )}
                        render={<Link href={item.href}>{t(item.name)}</Link>}
                      />
                      <NavigationMenuContent>
                        <ul className="grid w-max min-w-40 gap-0.5 p-1">
                          {(item.submenu ?? []).map((sub) => (
                            <li key={sub.name}>
                              <NavigationMenuLink
                                render={
                                  <PrefetchLink
                                    href={sub.href}
                                    className="hover:bg-accent focus:bg-accent grid grid-cols-[auto_1fr] items-center gap-x-2.5 rounded-sm px-2.5 py-1.5 transition-colors"
                                  >
                                    {sub.iconName ? (
                                      <Icon
                                        name={sub.iconName}
                                        className="text-muted-foreground size-4"
                                      />
                                    ) : null}
                                    <span className="text-foreground text-[13px] font-medium">
                                      {t(sub.name)}
                                    </span>
                                  </PrefetchLink>
                                }
                              />
                            </li>
                          ))}
                        </ul>
                      </NavigationMenuContent>
                    </NavigationMenuItem>
                  </NavigationMenuList>
                </NavigationMenu>
              ) : (
                <PrefetchLink
                  href={item.href}
                  className={cn(
                    "hover:bg-accent hover:text-primary active:bg-accent active:text-primary flex h-full shrink-0 items-center rounded-none px-2.5 text-xs font-medium tracking-[0.02em] whitespace-nowrap uppercase transition-colors duration-150 motion-reduce:transform-none xl:px-3",
                    isActiveLink(pathname, item.href, item.exact)
                      ? "bg-accent text-primary font-semibold"
                      : "text-(--wm-text-secondary)",
                  )}
                >
                  {t(item.name)}
                </PrefetchLink>
              )}
            </Fragment>
          ))}

          {docsItem && <BarGap />}
          {docsItem && (
            <NavigationMenu
              className="h-full flex-none items-stretch"
              anchor={navRowRef}
              align="center"
              collisionAvoidance={{ side: "none", align: "shift" }}
            >
              <NavigationMenuList className="h-full items-stretch">
                <NavigationMenuItem className="flex h-full items-center">
                  <NavigationMenuTrigger
                    nativeButton={false}
                    className={SUBMENU_TRIGGER}
                    data-active={isActiveLink(
                      pathname,
                      docsItem.href,
                      docsItem.exact,
                    )}
                    render={
                      <Link href={docsItem.href}>{t(docsItem.name)}</Link>
                    }
                  />
                  <NavigationMenuContent>
                    <div className="grid w-[min(92vw,1080px)] grid-cols-2 gap-2 p-1 md:grid-cols-3 lg:grid-cols-4">
                      {docsSubmenuGroups.map((grp) => (
                        <Fragment key={grp.group}>
                          <span
                            className="text-muted-foreground col-span-full px-1 pt-2 pb-1 font-mono text-xs tracking-[0.15em] uppercase first:pt-0"
                            aria-hidden="true"
                          >
                            {t(grp.group)}
                          </span>
                          {grp.items.map((link) => (
                            <NavigationMenuLink
                              key={link.name}
                              render={
                                <PrefetchLink
                                  href={link.href}
                                  className="border-border/70 bg-card/60 hover:border-primary/40 hover:bg-accent grid grid-cols-[auto_1fr] items-center gap-x-2.5 gap-y-0.5 rounded-sm border px-3 py-2 transition-colors"
                                >
                                  <span className="row-span-2 flex size-5 shrink-0 items-center justify-center self-center">
                                    {link.iconName && (
                                      <Icon
                                        name={link.iconName}
                                        className="size-4"
                                      />
                                    )}
                                  </span>
                                  <span className="text-foreground truncate text-[13px] font-semibold">
                                    {t(link.name, APP_VALUES)}
                                  </span>
                                  {link.subtitle && (
                                    <span className="text-muted-foreground col-start-2 truncate text-xs leading-snug">
                                      {t(link.subtitle, APP_VALUES)}
                                    </span>
                                  )}
                                </PrefetchLink>
                              }
                            />
                          ))}
                        </Fragment>
                      ))}
                    </div>
                  </NavigationMenuContent>
                </NavigationMenuItem>
              </NavigationMenuList>
            </NavigationMenu>
          )}
          <BarGap edge />
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-2">
          {env.discordUrl && (
            <a
              href={env.discordUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t("NAV.DISCORD")}
              className="hover:text-foreground text-(--wm-text-secondary) transition-colors"
            >
              <Icon name="brand-discord" className="h-5 w-5" />
            </a>
          )}
          <AgentRunningBadge />
          <NotifyBell />
          <LanguageToggle />
          <ThemeToggle />
          {props.authSlot ?? (
            <LoginLink
              aria-label={t("NAV.LOG_IN")}
              className="hover:text-foreground text-xs font-bold tracking-[0.02em] whitespace-nowrap text-(--wm-text-secondary) uppercase transition-colors"
            >
              <Icon name="log-in" className="h-5 w-5 sm:hidden" />
              <span className="hidden sm:inline">{t("NAV.LOG_IN")}</span>
            </LoginLink>
          )}
        </div>
      </div>
    </nav>
  );
}
