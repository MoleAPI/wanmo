"use client";

import {
  AUTH_REDIRECT_COOKIE,
  AUTH_REDIRECT_QUERY,
} from "@/lib/config/constants";
import { sameOriginPath } from "@/lib/utils/client";
import { getPathname } from "@/i18n/navigation";
import type { Locale } from "next-intl";
import type { Pathname } from "@/i18n/routing";
import { deleteCookie, getCookie, setCookie } from "cookies-next/client";
import { useQueryState } from "nuqs";
import { useEffect } from "react";

// A single document navigation starts with the new session and no guest cache.
export function finishLogin(
  locale: Locale,
  options?: { reload?: boolean; emailFlow?: string | null },
) {
  const target = sameOriginPath(getCookie(AUTH_REDIRECT_COOKIE));
  try {
    localStorage.setItem(
      "wanmo-session-changed",
      options?.emailFlow || String(Date.now()),
    );
  } catch {
    /* storage disabled */
  }
  deleteCookie(AUTH_REDIRECT_COOKIE);
  // The original chat tab resumes the request. Do not also open a dashboard here.
  if (options?.emailFlow) return;
  if (options?.reload) return window.location.reload();
  const path = getPathname({
    locale,
    href: (target as Pathname) || "/dashboard",
  });
  window.location.replace(window.location.origin + path);
}

export function AuthRedirectCapture() {
  const [redirect, setRedirect] = useQueryState(AUTH_REDIRECT_QUERY);

  useEffect(() => {
    const target = sameOriginPath(redirect);
    if (!target) return;
    setCookie(AUTH_REDIRECT_COOKIE, target, { maxAge: 600 });
    void setRedirect(null);
  }, [redirect, setRedirect]);

  return null;
}
