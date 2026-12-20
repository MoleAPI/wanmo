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
  const id = user?.id;
  const key = "starter:closed:" + id;
  const [choice, setChoice] = useState<{ id: number; closed: boolean }>();
  useEffect(() => {
    if (!id) return;
    let closed = false;
    try {
      // Older versions also wrote "1" for inferred browser activity.
      closed = localStorage.getItem(key) === "manual";
    } catch {
      /* private storage */
    }
    queueMicrotask(() => setChoice({ id, closed }));
  }, [id, key]);

  function closeStarter() {
    if (!id) return;
    setChoice({ id, closed: true });
    try {
      localStorage.setItem(key, "manual");
    } catch {
      /* private storage */
    }
  }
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
  if (!user?.id) return null;
  const showStarter = user.quota > 0 && !choice?.closed;
  const showOverview = !showStarter || user.request_count > 0;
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
        {choice?.id !== user.id ? (
          <div className="bg-muted h-36 animate-pulse rounded-xl" />
        ) : (
          <>
            {!showOverview && (
              <p>
                {t("BILLING.CURRENT_BALANCE")} · {renderQuota(user.quota, 6)}
              </p>
            )}
            {showStarter && (
              <Starter key={user.id} id={user.id} onDismiss={closeStarter} />
            )}
            {showOverview && <Overview quota={user.quota} />}
          </>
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
