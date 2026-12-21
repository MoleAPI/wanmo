"use client";

import { useAuthUser } from "@/hooks/auth/auth-hook";
import { identify, trackEvent } from "@/lib/analytics";
import { getCookie, deleteCookie } from "cookies-next/client";
import getQueryClient from "@/lib/react-query/client";
import { subscribeInvalidate } from "@/lib/react-query/cross-tab-invalidate";
import { QueryClientProvider } from "@tanstack/react-query";
import { ReactNode, useEffect } from "react";

function AnalyticsIdentity() {
  const id = useAuthUser()?.id;
  useEffect(() => identify(id), [id]);
  return null;
}

export function QueryProvider(props: { children: ReactNode }) {
  const queryClient = getQueryClient();

  useEffect(() => {
    if (getCookie("oauth_complete") === "1") {
      deleteCookie("oauth_complete", { path: "/" });
      trackEvent("oauth_complete", {});
    }
  }, []);
  useEffect(() => subscribeInvalidate(queryClient), [queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <AnalyticsIdentity />
      {props.children}
    </QueryClientProvider>
  );
}
