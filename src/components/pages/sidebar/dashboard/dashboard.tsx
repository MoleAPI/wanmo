"use client";

import { SidebarPageHeader } from "@/components/elements/content/sidebar-page-header";
import { PageContent } from "@/components/layout/sidebar/sidebar-layout";
import type { TimeRange } from "@/store/dashboard-store";
import { dashboardStoreAtom } from "@/store/dashboard-store";
import { dayjs } from "@/lib/utils/format/date";
import { useSetAtom } from "jotai";
import { useLocale, useTranslations } from "next-intl";
import {
  useUsageLogsQuery,
  useUsageLogsStatQuery,
} from "@/hooks/ops/logs-hook";
import { parseOther } from "../logs/common/log-helpers";
import { env } from "@/lib/config/env";
import { Starter } from "./starter";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { trackEvent } from "@/lib/analytics";
import { useEffect, useRef, useState } from "react";

import { renderQuota } from "@/lib/config/constants";
import { useBurnRate } from "@/hooks/billing/use-burn-rate";
import { UsageRow } from "../logs/common/usage-row";

type DashboardProps = {
  serverTimestamps: TimeRange;
};

export function Dashboard(props: DashboardProps) {
  const setDashboardStore = useSetAtom(dashboardStoreAtom);
  const hydrated = useRef<boolean | null>(null);
  if (hydrated.current == null) {
    hydrated.current = true;
    setDashboardStore(props.serverTimestamps);
  }
  const t = useTranslations();
  const user = useAuthQuery().data;
  const [closed, setClosed] = useState<number>();
  const knownExternal =
    typeof user?.has_external_request === "boolean"
      ? user.has_external_request
      : undefined;
  const checkHistory =
    !!user?.id &&
    knownExternal == null &&
    user.request_count !== 0 &&
    closed !== user.id;
  const logs = useUsageLogsQuery(
    { type: 2, p: 1, page_size: 100 },
    true,
    checkHistory,
  );
  const external =
    knownExternal ??
    (checkHistory &&
      logs.data?.items?.some((row) => {
        const other = parseOther(row?.other);
        const url = other?.client_origin || other?.client_referer;
        if (url && URL.canParse(url))
          return new URL(url).origin !== env.siteOrigin;
        return /curl|claude-code|codex|cursor|openai|python-requests|httpx|anthropic/i.test(
          other?.client_user_agent ?? "",
        );
      }));
  const key = "starter:closed:" + user?.id;
  function closeStarter() {
    setClosed(user?.id);
    try {
      localStorage.setItem(key, "1");
    } catch {
      /* private storage */
    }
  }
  useEffect(() => {
    if (!user?.id) return;
    try {
      if (localStorage.getItem(key)) queueMicrotask(() => setClosed(user.id));
    } catch {
      /* private storage */
    }
  }, [key, user?.id]);
  useEffect(() => {
    if (!user?.id || user.request_count == null) return;
    const flag = "first-request:" + user.id;
    try {
      if (user.request_count === 0 && !localStorage.getItem(flag))
        localStorage.setItem(flag, "waiting");
      if (user.request_count > 0 && localStorage.getItem(flag) === "waiting") {
        localStorage.setItem(flag, "sent");
        trackEvent("first_request_success", {});
      }
    } catch {
      /* Storage can be disabled. */
    }
  }, [user?.id, user?.request_count]);

  const locale = useLocale();
  if (!user?.id || user.quota <= 0) return null;
  return (
    <PageContent>
      <div className="mx-auto w-full max-w-3xl min-w-0 space-y-4">
        <div className="flex items-center justify-between">
          <SidebarPageHeader
            eyebrow={t("SIDEBAR.DASHBOARD")}
            title={t("CONSOLE.HOME")}
          />
          <time
            className="text-muted-foreground text-sm"
            suppressHydrationWarning
          >
            {new Intl.DateTimeFormat(locale).format(new Date())}
          </time>
        </div>
        {external || closed === user.id ? (
          <Overview quota={user.quota} />
        ) : !checkHistory || !logs.isPending ? (
          <>
            <p>
              {t("BILLING.CURRENT_BALANCE")} · {renderQuota(user.quota, 6)}
            </p>
            <Starter key={user.id} id={user.id} onDismiss={closeStarter} />
          </>
        ) : (
          <div className="bg-muted h-36 animate-pulse rounded-xl" />
        )}
      </div>
    </PageContent>
  );
}
function Overview({ quota }: { quota: number }) {
  const t = useTranslations();
  const locale = useLocale();
  const burn = useBurnRate(quota);
  const now = dayjs();
  const today = {
    start_timestamp: now.startOf("day").unix(),
    end_timestamp: now.endOf("day").unix(),
  };
  const spend = useUsageLogsStatQuery(today, true);
  const count = useUsageLogsQuery(
    { ...today, type: 2, p: 1, page_size: 5 },
    true,
  );
  const recent = useUsageLogsQuery({ p: 1, page_size: 20 }, true);
  return (
    <section className="rounded-xl border">
      <dl className="grid gap-4 p-5 sm:grid-cols-3">
        <div>
          <dt>{t("BILLING.CURRENT_BALANCE")}</dt>
          <dd className="text-xl font-semibold">{renderQuota(quota, 6)}</dd>
          {burn.available && burn.daysRemaining > 0 && (
            <dd className="text-muted-foreground text-xs">
              ≈{" "}
              {new Intl.NumberFormat(locale, {
                style: "unit",
                unit: "day",
                unitDisplay: "long",
              }).format(burn.daysRemaining)}
            </dd>
          )}
        </div>
        <div>
          <dt>{t("STARTER.SPENT")}</dt>
          <dd className="text-xl font-semibold">
            {spend.data ? renderQuota(spend.data.quota, 6) : "…"}
          </dd>
        </div>
        <div>
          <dt>{t("BILLING.REQUESTS")}</dt>
          <dd className="text-xl font-semibold">{count.data?.total ?? "…"}</dd>
        </div>
      </dl>
      {recent.data?.items
        ?.filter((row) => row?.type === 2 || row?.type === 5)
        .slice(0, 5)
        .map((row) => row && <UsageRow key={row.id} row={row} />)}
    </section>
  );
}
