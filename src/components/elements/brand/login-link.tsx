"use client";

import { useStatusQuery } from "@/hooks/ops/status-hook";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { trackEvent, type CtaLocation } from "@/lib/analytics";
import { AUTH_REDIRECT_COOKIE } from "@/lib/config/constants";
import { currentPathForRedirect } from "@/lib/utils/client";
import { setCookie } from "cookies-next";
import type { ComponentProps } from "react";

type LoginLinkProps = Omit<ComponentProps<typeof Link>, "href"> & {
  /** Marks this link as a signup CTA in the funnel (cta_register_click). */
  ctaLocation?: CtaLocation;
};

const SIDEBAR_REDIRECT_PREFIXES = ["/chat", "/docs"];

export function LoginLink(props: LoginLinkProps) {
  const pathname = usePathname();
  const { ctaLocation, children, ...linkProps } = props;

  const t = useTranslations();
  const closed = useStatusQuery().data?.register_enabled === false;
  return (
    <Link
      {...linkProps}
      href={ctaLocation ? "/register" : "/login"}
      onClick={(e) => {
        if (ctaLocation)
          trackEvent("cta_register_click", { location: ctaLocation });
        if (SIDEBAR_REDIRECT_PREFIXES.some((p) => pathname.startsWith(p))) {
          setCookie(AUTH_REDIRECT_COOKIE, currentPathForRedirect(), {
            maxAge: 300,
          });
        }
        props.onClick?.(e);
      }}
    >
      {ctaLocation && closed ? t("AUTH.WAITLIST.JOIN") : children}
    </Link>
  );
}
