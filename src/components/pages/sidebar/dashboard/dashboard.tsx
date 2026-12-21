"use client";

import { SidebarPageHeader } from "@/components/elements/content/sidebar-page-header";
import { PageContent } from "@/components/layout/sidebar/sidebar-layout";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { useHasActiveSubscription } from "@/hooks/billing/billing-hook";
import { useBurnRate } from "@/hooks/billing/use-burn-rate";
import {
  useUsageLogsQuery,
  useUsageLogsStatQuery,
} from "@/hooks/ops/logs-hook";
import { Link } from "@/i18n/navigation";
import { balanceSurface, onVisible, trackEvent } from "@/lib/analytics";
import { renderQuota } from "@/lib/config/constants";
import { dayjs } from "@/lib/utils/format/date";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { balanceState } from "../billing/credit";
import { UsageRow } from "../logs/common/usage-row";
import { Starter } from "./starter";

export function Dashboard() {
  const t = useTranslations();
  const locale = useLocale();
  const user = useAuthQuery().data;
  const hasPlan = useHasActiveSubscription();
  const [setupFor, setSetupFor] = useState<number>();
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

  if (!user?.id) return null;
  const showStarter = setupFor === user.id;
  const active = user.request_count > 0;
  return (
    <PageContent>
      <div className="mx-auto w-full max-w-4xl min-w-0 space-y-5">
        <div className="flex items-end justify-between gap-3">
          <SidebarPageHeader
            eyebrow={t("SIDEBAR.DASHBOARD")}
            title={t(active ? "DASHBOARD.PANEL.USAGE_GLANCE" : "STARTER.FIRST")}
          />
          <time
            className="text-muted-foreground hidden text-sm sm:block"
            suppressHydrationWarning
          >
            {new Intl.DateTimeFormat(locale).format(new Date())}
          </time>
        </div>
        <section className="bg-card border">
          <Balance
            quota={user.quota}
            trial={user.has_paid === false}
            hasPlan={hasPlan}
            active={active}
          />
          <div className="flex flex-wrap items-center gap-2 border-t p-4">
            {!active && !showStarter && (
              <p className="text-muted-foreground mb-2 w-full text-sm">
                {t("CHAT.EMPTY_DESCRIPTION")}
              </p>
            )}
            <Button
              nativeButton={false}
              render={<Link href="/chat" />}
              variant={showStarter ? "outline" : "default"}
              className="h-11 grow sm:grow-0"
            >
              <Icon name="message-circle" />
              {t("HOME.CTA.CHAT")}
            </Button>
            <Button
              variant="outline"
              className="h-11 grow sm:grow-0"
              aria-expanded={showStarter}
              onClick={() => setSetupFor(showStarter ? undefined : user.id)}
            >
              <Icon name="terminal" />
              {t("CONSOLE.CONNECT")}
            </Button>
            <Button
              nativeButton={false}
              render={<Link href="/token" />}
              variant="ghost"
              className="h-11 grow sm:ms-auto sm:grow-0"
            >
              <Icon name="key" />
              {t("SIDEBAR.TOKENS")}
            </Button>
          </div>
        </section>
        {showStarter && (
          <Starter
            key={user.id}
            id={user.id}
            onDismiss={() => setSetupFor(undefined)}
          />
        )}
        {active ? (
          <RecentRequests />
        ) : (
          <div className="flex flex-wrap gap-x-6 text-sm">
            <Link className="text-primary py-3 underline" href="/models">
              {t("ENTERPRISE.GLANCE.CTA")}
            </Link>
            <Link
              className="text-primary py-3 underline"
              href="/docs/integrations"
            >
              {t("HOME.INTEGRATION.VIEW_GUIDE")}
            </Link>
            <Link className="text-primary py-3 underline" href="/logs">
              {t("SIDEBAR.LOGS")}
            </Link>
          </div>
        )}
      </div>
    </PageContent>
  );
}

function Balance({
  quota,
  trial,
  active,
  hasPlan,
}: {
  quota: number;
  trial: boolean;
  active: boolean;
  hasPlan: boolean;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const burn = useBurnRate(quota);
  const state = balanceState(
    quota,
    trial,
    burn.available ? burn.daysRemaining : undefined,
  );
  const surface = hasPlan ? undefined : balanceSurface(state);
  return (
    <div className="grid grid-cols-2 items-center gap-4 p-4 sm:flex sm:gap-8 sm:p-5">
      <div className="col-span-2 min-w-0 sm:flex-1">
        <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-sm">
          {t("BILLING.CURRENT_BALANCE")}
          {hasPlan ? (
            <Link
              href={{ pathname: "/billing", hash: "subscription" }}
              className="text-primary underline"
            >
              {t("BILLING.SUBSCRIPTION.CURRENT_PLAN")}
            </Link>
          ) : (
            state && (
              <span
                ref={surface && onVisible("paywall_view", { surface })}
                className="bg-muted text-foreground px-2 py-0.5 text-xs"
              >
                {t(`CONSOLE.${state}`)}
              </span>
            )
          )}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-4">
          <strong dir="ltr" className="text-3xl tracking-tight tabular-nums">
            {renderQuota(quota, 6)}
          </strong>
          <Link
            onClick={() => {
              if (surface) trackEvent("paywall_click", { surface });
            }}
            className="text-primary py-2 text-sm underline"
            href="/billing"
          >
            {t("DASHBOARD.PANEL.TOP_UP")}
          </Link>
        </div>
        {active && !hasPlan && burn.available && burn.daysRemaining > 0 && (
          <p className="text-muted-foreground text-xs">
            ≈{" "}
            {new Intl.NumberFormat(locale, {
              style: "unit",
              unit: "day",
              unitDisplay: "long",
            }).format(burn.daysRemaining)}
          </p>
        )}
      </div>
      {active && <Today />}
    </div>
  );
}

function Today() {
  const t = useTranslations();
  const now = dayjs();
  const today = {
    start_timestamp: now.startOf("day").unix(),
    end_timestamp: now.endOf("day").unix(),
  };
  const spend = useUsageLogsStatQuery(today, true);
  const count = useUsageLogsQuery(
    { ...today, type: 2, p: 1, page_size: 1 },
    true,
  );
  return (
    <>
      <div className="sm:border-s sm:ps-6">
        <p className="text-muted-foreground text-sm">{t("STARTER.SPENT")}</p>
        <p className="mt-1 text-lg font-semibold tabular-nums">
          {spend.data
            ? renderQuota(spend.data.quota, 6)
            : spend.isError
              ? "—"
              : "…"}
        </p>
      </div>
      <div className="sm:border-s sm:ps-6">
        <p className="text-muted-foreground text-sm">
          {t("RANKINGS.PERIODS.TODAY")} · {t("BILLING.REQUESTS")}
        </p>
        <p className="mt-1 text-lg font-semibold tabular-nums">
          {count.data?.total ?? (count.isError ? "—" : "…")}
        </p>
      </div>
      {(spend.isError || count.isError) && (
        <Button
          variant="outline"
          onClick={() => {
            void spend.refetch();
            void count.refetch();
          }}
        >
          {t("MAIN.ACTIONS.TRY_AGAIN")}
        </Button>
      )}
    </>
  );
}

function RecentRequests() {
  const t = useTranslations();
  const recent = useUsageLogsQuery({ p: 1, page_size: 20 }, true);
  const rows = recent.data?.items
    ?.filter((row) => row?.type === 2 || row?.type === 5)
    .slice(0, 5);
  return (
    <section className="bg-card border px-2">
      <div className="flex items-center justify-between gap-2 px-2 py-2">
        <h2 className="font-semibold">{t("CONSOLE.USAGE")}</h2>
        <Button
          nativeButton={false}
          render={<Link href="/logs" />}
          variant="link"
          className="h-11"
        >
          {t("SIDEBAR.LOGS")}
          <Icon name="arrow-right" />
        </Button>
      </div>
      {recent.isError && (
        <Button
          className="mb-3"
          variant="outline"
          onClick={() => recent.refetch()}
        >
          {t("MAIN.ACTIONS.TRY_AGAIN")}
        </Button>
      )}
      {recent.isPending && (
        <div role="status" className="bg-muted mb-3 h-12 animate-pulse" />
      )}
      {recent.isSuccess && !rows?.length && (
        <p className="text-muted-foreground p-2 text-sm">
          {t("DASHBOARD.NO_DATA")}
        </p>
      )}
      {rows?.map((row) => row && <UsageRow key={row.id} row={row} />)}
    </section>
  );
}
