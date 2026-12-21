"use client";
import {
  CHECKOUT_POLL_MS,
  CHECKOUT_TIMEOUT_MS,
} from "@/lib/api/payment-checkout";
import { watchSubscription } from "@/lib/subscription-analytics";
import { rpc } from "@/lib/rpc";
import { handleElysia } from "@/lib/utils/base";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { useBurnRate } from "@/hooks/billing/use-burn-rate";
import {
  useHasActiveSubscription,
  useTopUpHistoryQuery,
} from "@/hooks/billing/billing-hook";
import { renderQuota } from "@/lib/config/constants";
import {
  balanceSurface,
  onVisible,
  trackEvent,
  usdRevenue,
} from "@/lib/analytics";
import { Link, usePathname } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { balanceState, checkoutOrder, isTrialBalance } from "./credit";

export function EmptyBalanceBanner() {
  const t = useTranslations();
  const { data: user } = useAuthQuery();
  const params = useSearchParams();
  const pathname = usePathname();
  const hasPlan = useHasActiveSubscription();
  if (
    hasPlan ||
    pathname === "/billing" ||
    pathname === "/dashboard" ||
    user?.quota == null ||
    user.quota > 0 ||
    params.get("topup") === "success"
  )
    return null;
  return (
    <aside
      ref={onVisible("paywall_view", { surface: "empty_balance" })}
      role="status"
      className="bg-muted flex flex-wrap items-center gap-3 px-4 py-2 text-sm"
    >
      <span className="grow">{t("CONSOLE.EMPTY")}</span>
      <Link
        onClick={() =>
          trackEvent("paywall_click", { surface: "empty_balance" })
        }
        href="/billing"
        className="bg-primary text-primary-foreground px-3 py-2"
      >
        {t("DASHBOARD.PANEL.TOP_UP")}
      </Link>
      <Link
        href={{ pathname: "/billing", hash: "invite" }}
        className="underline"
      >
        {t("CONSOLE.REFER")}
      </Link>
    </aside>
  );
}

export function AccountStats({ onHistory }: { onHistory: () => void }) {
  const t = useTranslations();
  const { data: user, refetch: refresh } = useAuthQuery();
  const burn = useBurnRate(user?.quota);
  const hasPlan = useHasActiveSubscription();
  const params = useSearchParams();
  const subscription = params.get("subscription");
  useEffect(() => {
    if (!user?.id) return;
    return watchSubscription(
      subscription,
      async () =>
        handleElysia(
          await rpc.api.billing.core.transactions.orders.get({
            query: { p: 1, page_size: 100 },
          }),
        ).items,
    );
  }, [subscription, user?.id]);
  const returning = params.get("topup") === "success";
  const { data, refetch } = useTopUpHistoryQuery(
    { p: 1, page_size: 100 },
    returning || typeof user?.has_paid !== "boolean",
  );
  const key = "topup:" + user?.id + ":" + params.get("checkout");
  const [result, setResult] = useState<{
    key: string;
    paid: boolean;
    order?: string;
  }>();
  useEffect(() => {
    if (!returning || !user?.id) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    let checkout: Parameters<typeof checkoutOrder>[1];
    try {
      checkout = JSON.parse(localStorage.getItem(key) ?? "null");
    } catch {
      /* unavailable */
    }
    function finish(paid: boolean, order?: string) {
      stopped = true;
      clearTimeout(timer);
      setResult({ key, paid, order });
      const url = new URL(window.location.href);
      url.searchParams.delete("topup");
      url.searchParams.delete("checkout");
      window.history.replaceState(null, "", url);
      // Guest claims already reported the paid return before redirecting here.
      if (!paid || checkout?.amount != null)
        trackEvent("checkout_return", {
          mode: "credit_pack",
          surface: "billing",
          result: paid ? "paid" : "timeout",
        });
      try {
        localStorage.removeItem(key);
      } catch {
        /* unavailable */
      }
    }
    let order =
      typeof checkout?.order === "string" ? checkout.order : undefined;
    const deadline = setTimeout(
      () => finish(false, order),
      CHECKOUT_TIMEOUT_MS,
    );
    async function poll() {
      const history = await refetch();
      if (stopped) return;
      const row = checkoutOrder(history.data?.items ?? [], checkout);
      if (row) {
        order = row.trade_no;
        if (checkout) checkout.order = order;
        if (["paid", "success"].includes(row.status)) {
          await refresh();
          if (stopped) return;
          clearTimeout(deadline);
          const stripe =
            row.payment_method === "stripe" ||
            row.payment_provider === "stripe";
          trackEvent("payment_success", {
            mode: "credit_pack",
            method: stripe ? "card" : undefined,
            amount: checkout?.amount ?? row.money,
            ...usdRevenue(
              row.paid_amount,
              "payment_currency" in row ? row.payment_currency : undefined,
              stripe,
            ),
          });
          finish(true, order);
          return;
        }
      }
      timer = setTimeout(poll, CHECKOUT_POLL_MS);
    }
    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
      clearTimeout(deadline);
    };
  }, [returning, user?.id, key, refetch, refresh]);
  const trial = isTrialBalance(user?.has_paid, data);
  const state =
    user &&
    balanceState(
      user.quota,
      trial,
      burn.available ? burn.daysRemaining : undefined,
    );
  const label =
    returning && result?.key !== key
      ? "PENDING"
      : result
        ? result.paid
          ? "PAID"
          : "DELAYED"
        : hasPlan
          ? undefined
          : state;
  const surface = balanceSurface(label);
  return (
    <section className="flex flex-wrap items-center justify-between gap-3 border p-4">
      <div>
        <p className="text-muted-foreground text-sm">
          {t("BILLING.CURRENT_BALANCE")}
        </p>
        {user ? (
          <strong className="text-3xl tracking-tight tabular-nums">
            {renderQuota(user.quota, 6)}
          </strong>
        ) : (
          <Skeleton className="h-9 w-32" />
        )}
      </div>
      {label && (
        <div
          ref={surface && onVisible("paywall_view", { surface })}
          role="status"
          className={
            label === "PAID"
              ? "text-emerald-600"
              : label === "LOW"
                ? "text-amber-600"
                : "text-primary"
          }
        >
          {t(`CONSOLE.${label}`)}
          {label === "DELAYED" && (
            <code className="block break-all select-all">{result?.order}</code>
          )}
          {(label === "PENDING" || label === "DELAYED") && (
            <button
              type="button"
              className="block min-h-11 cursor-pointer underline"
              onClick={onHistory}
            >
              {t("BILLING.TABS.TOPUP_TRANSACTIONS")}
            </button>
          )}
          {label === "PAID" && (
            <Link href="/dashboard" className="block underline">
              {t(
                user?.request_count === 0
                  ? "STARTER.FIRST"
                  : "SIDEBAR.DASHBOARD",
              )}
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
