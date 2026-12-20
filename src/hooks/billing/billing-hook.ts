"use client";

import { useApiMutation, useElysiaQuery } from "@/lib/react-query/hooks";

import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { isPaymentAmount } from "@/lib/api/payment-checkout";
import { invalidateAndBroadcast } from "@/lib/react-query/cross-tab-invalidate";
import { queryKeys } from "@/lib/react-query/keys";
import { rpc } from "@/lib/rpc";
import type { EdenArgs, EdenQuery } from "@/lib/types/eden";
import { handleElysia, isRecord, safeJsonParse } from "@/lib/utils/base";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { toast } from "sonner";

type Billing = typeof rpc.api.billing.core;
const core = rpc.api.billing.core;

const topUpQuotes = {
  stripe: core["stripe-amount"],
  nowpayments: core["nowpayments-amount"],
  lantu: core["lantu-amount"],
  epay: core["epay-amount"],
};

export type TopUpQuote = {
  amount: number;
  currency: string;
  needInvoice?: boolean;
} & (
  | { provider: "stripe" | "nowpayments" | "lantu" }
  | { provider: "epay"; paymentMethod: string }
);

export function useTopUpQuote(quote: TopUpQuote | null) {
  return useQuery({
    queryKey: ["topup-quote", quote],
    enabled: !!quote,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      if (!quote) throw new Error("ERRORS.UNEXPECTED_RESPONSE");
      const data = handleElysia(
        await topUpQuotes[quote.provider].post({
          amount: quote.amount,
          ...(quote.provider === "epay" || quote.provider === "lantu"
            ? { need_invoice: quote.needInvoice }
            : {}),
        }),
      );
      if (!isPaymentAmount(data)) throw new Error("ERRORS.UNEXPECTED_RESPONSE");
      return data;
    },
  });
}

class LantuStatusError extends Error {}

export function useLantuOrderStatus(tradeNo: string) {
  const { refetch: refreshBalance } = useAuthQuery();
  const qc = useQueryClient();
  const result = useQuery({
    queryKey: ["lantu-status", tradeNo],
    queryFn: async () => {
      const response = await core["lantu-status"].get({
        query: { trade_no: tradeNo },
      });
      if (response.status === 200 && !response.data?.success)
        throw new LantuStatusError(
          response.data?.message || "ERRORS.UNEXPECTED_RESPONSE",
        );
      const order = handleElysia(response);
      if (order?.trade_no !== tradeNo || typeof order.status !== "string")
        throw new LantuStatusError("ERRORS.UNEXPECTED_RESPONSE");
      return order.status;
    },
    refetchInterval: ({ state: { data, error } }) => {
      if (data !== undefined && data !== "pending") return false;
      const status = isRecord(error) ? error.status : undefined;
      const rejected =
        typeof status === "number" &&
        status >= 400 &&
        status < 500 &&
        status !== 429;
      return error instanceof LantuStatusError || rejected ? false : 5000;
    },
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  useEffect(() => {
    if (result.data !== "success") return;
    void refreshBalance();
    invalidateAndBroadcast(qc, [queryKeys.topUpHistory()]);
  }, [qc, refreshBalance, result.data]);

  return result;
}

export function useTopUpInfoQuery() {
  return useElysiaQuery(
    queryKeys.topUpInfo(),
    () => rpc.api.billing.core["topup-info"].get(),
    {
      staleTime: "static",
      select: (data) => {
        const products = safeJsonParse<unknown>(data.creem_products, []);
        return {
          ...data,
          creemProducts: Array.isArray(products)
            ? products.filter(
                (p): p is { productId: string; price: number } =>
                  typeof p?.productId === "string" &&
                  !!p.productId.trim() &&
                  Number.isFinite(p.price) &&
                  p.price >= 1 &&
                  p.price <= 10000,
              )
            : [],
        };
      },
    },
  );
}

export function useBillingPlansQuery() {
  // staleTime "static": server-dehydrated dataset that must not refetch on
  // mount. Static queries are skipped by invalidate/refetchQueries; use
  // queryClient.fetchQuery to force-update.
  return useElysiaQuery(
    queryKeys.billingPlans(),
    () => rpc.api.billing.core["subscription-plans"].get(),
    { staleTime: "static" },
  );
}

export function useSubscriptionSelfQuery() {
  const isLoggedIn = !!useAuthQuery().data;
  return useElysiaQuery(
    queryKeys.subscriptionSelf(),
    () => rpc.api.billing.core["subscription-self"].get(),
    { enabled: isLoggedIn },
  );
}

export function useHasActiveSubscription() {
  return (
    useSubscriptionSelfQuery().data?.subscriptions?.some(
      (item) => item.subscription?.status === "active",
    ) ?? false
  );
}

export function useUpdateBillingPreferenceMutation() {
  return useApiMutation({
    mutationFn: async (
      args: EdenArgs<Billing["subscription-preference"], "put">,
    ) =>
      handleElysia(
        await rpc.api.billing.core["subscription-preference"].put(args.body),
      ),
    invalidates: [queryKeys.subscriptionSelf()],
    successKey: "COMMON.SAVED",
  });
}

export function useBillingPortalMutation() {
  const t = useTranslations();
  return useApiMutation({
    mutationFn: async (query?: EdenQuery<typeof rpc.api.billing.core.portal>) =>
      handleElysia(await rpc.api.billing.core.portal.get({ query })),
    onSuccess: (data) => {
      if (data?.portal_url) window.location.assign(data.portal_url);
      else toast.error(t("BILLING.PORTAL.ERROR"));
    },
  });
}

export function useTopUpHistoryQuery(
  query?: EdenQuery<typeof rpc.api.billing.core.transactions.topups>,
  enabled = true,
) {
  const isLoggedIn = !!useAuthQuery().data;
  return useElysiaQuery(
    queryKeys.topUpHistory(query),
    () => rpc.api.billing.core.transactions.topups.get({ query }),
    { enabled: isLoggedIn && enabled },
  );
}

export function useSubscriptionOrdersQuery(
  query?: EdenQuery<typeof rpc.api.billing.core.transactions.orders>,
) {
  const isLoggedIn = !!useAuthQuery().data;
  return useElysiaQuery(
    queryKeys.subscriptionOrders(query),
    () => rpc.api.billing.core.transactions.orders.get({ query }),
    { enabled: isLoggedIn },
  );
}

// Redeeming a gift card credits the caller's balance upstream, so both the
// cached balance and the top-up history are stale afterwards.
export function useRedeemMutation() {
  return useApiMutation({
    mutationFn: async (args: EdenArgs<Billing["redeem"], "post">) =>
      handleElysia(await rpc.api.billing.core.redeem.post(args.body)),
    invalidates: [queryKeys.auth(), queryKeys.topUpHistory()],
  });
}
