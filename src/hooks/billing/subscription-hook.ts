"use client";

import { submitEpayCheckout } from "@/lib/api/payment-checkout";
import { useApiMutation, useElysiaQuery } from "@/lib/react-query/hooks";

import { queryKeys } from "@/lib/react-query/keys";
import { rpc } from "@/lib/rpc";
import { handleElysia } from "@/lib/utils/base";

export function useSubscriptionPlansQuery() {
  return useElysiaQuery(
    queryKeys.subscriptionPlans(),
    () => rpc.api.models.pricing.subscriptions.get(),
    { enabled: false },
  );
}

export function useEpaySubscriptionMutation() {
  return useApiMutation({
    mutationFn: async (body: { plan_id: number; payment_method: string }) =>
      submitEpayCheckout(
        handleElysia(
          await rpc.api.billing.core.subscription["epay-pay"].post(body),
        ),
      ),
  });
}
