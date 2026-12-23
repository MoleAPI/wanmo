"use client";

import {
  useTopUpInfoQuery,
  type TopUpQuote,
} from "@/hooks/billing/billing-hook";
import { useEpaySubscriptionMutation } from "@/hooks/billing/subscription-hook";
import {
  epayMethods,
  lantuClient,
  rememberLantuOrder,
  submitEpayCheckout,
  topUpMinimum,
  validateLantuCheckout,
} from "@/lib/api/payment-checkout";
import { resolvePlanTierKey } from "@/lib/api/subscription";
import {
  creditPackTier,
  quoteMethods,
  trackEvent,
  errorCategory,
  type AnalyticsEventProps,
  type PricingTier,
} from "@/lib/analytics";
import { rememberSubscription } from "@/lib/subscription-analytics";
import { useApiMutation } from "@/lib/react-query/hooks";
import { rpc } from "@/lib/rpc";
import { extractErrorDetail } from "@/lib/utils/client";
import { handleElysia } from "@/lib/utils/base";
import type { LantuCheckout, SubscriptionPlanDTO } from "@/openapi";
import { paymentMethodAtom, type PaymentMethod } from "@/store/client-store";
import { useAtom } from "jotai";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { localeUrl } from "@/i18n/navigation";
import { toast } from "sonner";
import { useLocale, useTranslations } from "next-intl";
import { isPartnerMethod, supportsPartnerPayments } from "@/lib/api/payg";
import { useEffect, useState } from "react";

type SubscribeOptions = {
  hosted?: boolean;
  onUnauthorized?: () => void;
  /** The tier the caller already resolved (index fallback); else the row's tier_key. */
  tier?: PricingTier;
};

type Checkout = AnalyticsEventProps<"checkout_start">;
function trackCheckout(details: Checkout) {
  trackEvent("checkout_start", {
    ...details,
    surface: window.location.pathname.endsWith("/pricing")
      ? "pricing"
      : "billing",
  });
}
function createError(
  mode: Checkout["mode"],
  method: PaymentMethod,
  error: unknown,
) {
  trackEvent("checkout_error", {
    mode,
    stage: "create",
    method,
    category: errorCategory(extractErrorDetail(error)),
  });
}

function packTier(amount: number, custom?: boolean) {
  return (!custom && creditPackTier(amount)) || "custom";
}

const core = rpc.api.billing.core;

function checkoutKey() {
  return rpc.api.billing.guest.config
    .post({})
    .then((r) => r.data?.key)
    .catch(() => undefined);
}

// Same tab on purpose: this runs after the mutation resolves, outside the
// click gesture, and mobile browsers silently block window.open there. The
// checkout was created and nothing opened; one user reached 67 pending orders.
function openPayLink(url: string | undefined) {
  if (url) window.location.assign(url);
}

function useCheckoutMutation(mode: Checkout["mode"]) {
  return useApiMutation({
    mutationFn: ({
      start,
      ...details
    }: Omit<Checkout, "mode" | "method"> & {
      method: PaymentMethod;
      start: () => Promise<string | undefined>;
    }) => {
      trackCheckout({ mode, ...details });
      return start().catch((error) => {
        createError(mode, details.method, error);
        throw error;
      });
    },
    onSuccess: openPayLink,
  });
}

export function useBillingActions() {
  const locale = useLocale();
  const t = useTranslations();
  const user = useAuthQuery().data;
  useEffect(() => {
    const url = new URL(window.location.href);
    const result = url.searchParams.get("topup");
    if (
      !result ||
      ![
        "success",
        "cancel",
        "cancelled",
        "canceled",
        "fail",
        "failed",
        "failure",
        "error",
      ].includes(result)
    )
      return;
    if (result === "success") return;
    trackEvent("checkout_return", {
      mode: "credit_pack",
      surface: "billing",
      result: result.startsWith("cancel") ? "cancelled" : "failed",
    });
    url.searchParams.delete("topup");
    window.history.replaceState(window.history.state, "", url);
    if (result.startsWith("cancel")) toast.info(t("STARTER.CANCELLED"));
    else toast.error(t("STARTER.FAILED"));
  }, [t]);
  const topUpInfoQuery = useTopUpInfoQuery();
  const [stripeCheckout, setStripeCheckout] = useState<{
    key: string;
    secret: string;
    title: string;
    hosted: () => void;
  }>();
  const subMutation = useCheckoutMutation("subscription");
  const epaySubMutation = useEpaySubscriptionMutation();
  const topUpMutation = useCheckoutMutation("credit_pack");
  const [topUpQuote, setTopUpQuote] = useState<TopUpQuote | null>(null);
  const [lantuCheckout, setLantuCheckout] = useState<LantuCheckout | null>(
    null,
  );
  const [paymentMethod, setPaymentMethod] = useAtom(paymentMethodAtom);

  const topUpInfo = topUpInfoQuery.data;
  const enableStripe = topUpInfo?.enable_stripe_topup ?? false;
  const enableCreem = topUpInfo?.enable_creem_topup ?? false;
  const enableNowPayments = topUpInfo?.enable_nowpayments_topup ?? false;
  const enableCard =
    enableStripe || (enableCreem && !!topUpInfo?.creemProducts?.length);
  const enableCrypto = enableNowPayments;
  // PayPal runs through Freemius, which sells fixed priced amounts only.
  const enablePayPal = topUpInfo?.enable_freemius_topup ?? false;
  const payPalAmounts = topUpInfo?.freemius_amounts ?? [];
  const payPalSubscriptionPlans = topUpInfo?.freemius_subscription_plans ?? [];
  // Digistore24 sells one fixed priced product per amount and per plan, VAT on top.
  const enableDigistore = topUpInfo?.enable_digistore_topup ?? false;
  const digistoreAmounts = topUpInfo?.digistore_amounts ?? [];
  const digistoreSubscriptionPlans =
    topUpInfo?.digistore_subscription_plans ?? [];
  const localMethods = epayMethods(topUpInfo);
  const enableLantu = topUpInfo?.enable_lantu_topup ?? false;
  const lantuMethod = topUpInfo?.pay_methods?.find(
    (method) => method.type === "lantu",
  );
  const stripeMethod = topUpInfo?.pay_methods?.find(
    (method) => method.type === "stripe",
  );
  const nowPaymentsMethod = topUpInfo?.pay_methods?.find(
    (method) => method.type === "nowpayments",
  );
  const lantuMin = topUpMinimum(
    topUpInfo?.lantu_min_topup,
    lantuMethod?.min_topup,
  );
  const stripeMin = topUpMinimum(
    topUpInfo?.stripe_min_topup,
    stripeMethod?.min_topup,
  );
  const nowPaymentsMin = topUpMinimum(
    topUpInfo?.nowpayments_min_topup,
    nowPaymentsMethod?.min_topup,
  );
  const creemFeeFixed = topUpInfo?.creem_fee_fixed ?? 0;
  const creemFeePercent = topUpInfo?.creem_fee_percent ?? 0;
  const creemFeeThreshold = topUpInfo?.creem_fee_threshold ?? 0;

  const enableAlipay = localMethods.some((method) => method.type === "alipay");
  const enableWechat = enableLantu;
  const alipayMin = topUpMinimum(
    topUpInfo?.min_topup,
    localMethods.find((method) => method.type === "alipay")?.min_topup,
  );
  const wechatMin = lantuMin;
  const amountBonus = topUpInfo?.amount_bonus;
  const partnerInvoiceFeePercent =
    topUpInfo?.partner_invoice_fee_percent ?? 0.05;
  const partnerInvoiceWaiveMinUsd =
    topUpInfo?.partner_invoice_waive_min_usd ?? 1000;
  const availableMethods: PaymentMethod[] = [];
  if (enableCard) availableMethods.push("card");
  if (enablePayPal) availableMethods.push("paypal");
  if (enableCrypto) availableMethods.push("crypto");
  if (enableDigistore) availableMethods.push("digistore");

  if (supportsPartnerPayments(locale)) {
    if (enableAlipay) availableMethods.push("alipay");
    if (enableWechat) availableMethods.push("wechat");
  }

  // The stored choice can outlive its provider being switched off upstream, so
  // fall back to the first one still offered.
  const firstAvailable = availableMethods[0] ?? "card";
  const methodOffered =
    availableMethods.includes(paymentMethod) &&
    (!isPartnerMethod(paymentMethod) || supportsPartnerPayments(locale));
  useEffect(() => {
    if (!topUpInfo || methodOffered || !firstAvailable) return;
    setPaymentMethod(firstAvailable);
  }, [topUpInfo, methodOffered, firstAvailable, setPaymentMethod]);

  function chargedWithFee(
    credited: number,
    fixed: number,
    percent: number,
    threshold: number,
  ): number {
    if (credited <= 0) return credited;
    if (threshold > 0 && credited > threshold) return credited;
    const billed = credited * (1 + percent) + fixed;
    // Discard floating-point noise at whole cents before rounding up.
    const cents = billed * 100;
    return Math.max(
      credited,
      Math.ceil(cents - cents * Number.EPSILON * 2) / 100,
    );
  }

  function creemChargedAmount(amount: number): number {
    return chargedWithFee(
      amount,
      creemFeeFixed,
      creemFeePercent,
      creemFeeThreshold,
    );
  }

  function subscriptionGateway(plan: SubscriptionPlanDTO) {
    if (
      paymentMethod === "paypal" &&
      enablePayPal &&
      payPalSubscriptionPlans.includes(plan.plan.id)
    )
      return "freemius-pay";
    if (
      paymentMethod === "digistore" &&
      enableDigistore &&
      digistoreSubscriptionPlans.includes(plan.plan.id)
    )
      return "digistore-pay";
    if (
      enableNowPayments &&
      (paymentMethod === "crypto" || (!enableStripe && !enableCreem))
    )
      return "nowpayments-pay";
    if (enableStripe) return "stripe-pay";
    if (enableCreem) return "creem-pay";
  }

  function subscribe(plan: SubscriptionPlanDTO, opts?: SubscribeOptions) {
    const gateway = subscriptionGateway(plan);
    if (!gateway) return opts?.onUnauthorized?.();
    const tier = opts?.tier ?? resolvePlanTierKey(plan, -1) ?? "other";
    const body = { plan_id: plan.plan.id };
    const amount =
      plan.plan.currency?.toUpperCase() === "USD"
        ? plan.plan.price_amount
        : undefined;
    subMutation.mutate({
      tier,
      amount,
      provider: gateway.replace(/-pay$/, "") as Checkout["provider"],
      method:
        gateway === "nowpayments-pay"
          ? "crypto"
          : gateway === "freemius-pay"
            ? "paypal"
            : gateway === "digistore-pay"
              ? "digistore"
              : "card",
      start: async () => {
        if (gateway === "stripe-pay") {
          const key = opts?.hosted ? undefined : await checkoutKey();
          const url = new URL(
            localeUrl(locale, "/billing"),
            window.location.origin,
          );
          url.searchParams.set("subscription", "success");
          const success_url = url.toString();
          url.searchParams.set("subscription", "cancel");
          const checkout = handleElysia(
            await core.subscription[gateway].post({
              ...body,
              ...(key ? { embedded: true } : {}),
              success_url,
              cancel_url: url.toString(),
            }),
          );
          const trade_no =
            "trade_no" in checkout && typeof checkout.trade_no === "string"
              ? checkout.trade_no
              : undefined;
          rememberSubscription(
            trade_no ? { trade_no, tier, amount } : undefined,
          );
          if (key && checkout.client_secret) {
            setStripeCheckout({
              key,
              secret: checkout.client_secret,
              title: plan.plan.title,
              hosted: () => subscribe(plan, { ...opts, hosted: true }),
            });
            return;
          }
          if (!checkout.pay_link) throw new Error("Missing checkout link");
          return checkout.pay_link;
        }
        if (gateway === "creem-pay")
          return handleElysia(await core.subscription[gateway].post(body))
            .checkout_url;
        return handleElysia(await core.subscription[gateway].post(body))
          .pay_link;
      },
    });
  }

  async function startStripe(amount: number, hosted = false) {
    const key = hosted ? undefined : await checkoutKey();
    const returnUrl = new URL(
      localeUrl(locale, "/billing"),
      window.location.origin,
    );
    returnUrl.hash = "";
    returnUrl.searchParams.set("topup", "cancel");
    const cancel_url = returnUrl.toString();
    returnUrl.searchParams.set("topup", "success");
    const ref = crypto.randomUUID();
    returnUrl.searchParams.set("checkout", ref);
    const started = Math.floor(Date.now() / 1000);
    const success_url = returnUrl.toString();
    const result = handleElysia(
      await core["stripe-pay"].post({
        amount,
        payment_method: "stripe",
        ...(key ? { embedded: true } : {}),
        success_url,
        cancel_url,
      }),
    );
    try {
      const order =
        "trade_no" in result && typeof result.trade_no === "string"
          ? result.trade_no
          : undefined;
      localStorage.setItem(
        "topup:" + user?.id + ":" + ref,
        JSON.stringify({ order, started, amount }),
      );
    } catch {
      /* Storage is optional. */
    }
    if (key && result.client_secret) {
      setStripeCheckout({
        key,
        secret: result.client_secret,
        title: "$" + amount,
        hosted: () =>
          topUpMutation.mutate({
            tier: packTier(amount),
            provider: "stripe",
            amount,
            method: "card",
            start: () => startStripe(amount, true),
          }),
      });
      return;
    }
    if (!result.pay_link) throw new Error("Missing checkout link");
    return result.pay_link;
  }

  function confirmTopUp() {
    if (!topUpQuote || topUpMutation.isPending) return;
    const { amount, provider } = topUpQuote;
    setTopUpQuote(null);
    topUpMutation.mutate({
      tier: packTier(amount),
      provider,
      amount,
      method: quoteMethods[provider],
      invoice: topUpQuote.needInvoice,
      start: async () => {
        if (provider === "stripe") return startStripe(amount);
        if (provider === "nowpayments")
          return handleElysia(
            await core["nowpayments-pay"].post({
              amount,
              payment_method: "nowpayments",
            }),
          ).pay_link;
        if (topUpQuote.provider === "epay") {
          submitEpayCheckout(
            handleElysia(
              await core["epay-pay"].post({
                amount,
                payment_method: topUpQuote.paymentMethod,
                need_invoice: topUpQuote.needInvoice,
              }),
            ),
          );
          return;
        }
        const client = lantuClient(
          navigator.userAgent,
          navigator.maxTouchPoints,
        );
        const checkout = validateLantuCheckout(
          handleElysia(
            await core["lantu-pay"].post({
              amount,
              client,
              need_invoice: topUpQuote.needInvoice,
            }),
          ),
          client,
        );
        if (client === "h5") {
          rememberLantuOrder(checkout.trade_no);
          return checkout.pay_link;
        }
        setTopUpQuote(null);
        setLantuCheckout(checkout);
      },
    });
  }

  function payCreem(productId: string, amount?: number, custom?: boolean) {
    topUpMutation.mutate({
      amount,
      provider: "creem",
      method: "card",
      tier: packTier(amount ?? 0, custom),
      start: async () =>
        handleElysia(
          await core["creem-pay"].post({
            product_id: productId,
            payment_method: "creem",
            ...(custom && amount ? { amount } : {}),
          }),
        ).checkout_url,
    });
  }

  function payPayPal(amount: number) {
    topUpMutation.mutate({
      amount,
      provider: "freemius",
      method: "paypal",
      tier: packTier(amount),
      start: async () =>
        handleElysia(
          await core["freemius-pay"].post({
            amount,
            payment_method: "freemius",
          }),
        ).pay_link,
    });
  }

  function payDigistore(amount: number) {
    topUpMutation.mutate({
      amount,
      provider: "digistore",
      method: "digistore",
      tier: packTier(amount),
      start: async () =>
        handleElysia(
          await core["digistore-pay"].post({
            amount,
            payment_method: "digistore",
          }),
        ).pay_link,
    });
  }

  return {
    stripeCheckout,
    closeStripeCheckout: () => setStripeCheckout(undefined),
    topUpInfo,
    topUpPending: topUpInfoQuery.isPending,
    enableStripe,
    enableCreem,
    enableNowPayments,
    enablePayPal,
    payPalAmounts,
    enableDigistore,
    enableLantu,
    enableAlipay,
    enableWechat,
    alipayMin,
    wechatMin,
    amountBonus,
    partnerInvoiceFeePercent,
    partnerInvoiceWaiveMinUsd,
    lantuMin,
    stripeMin,
    nowPaymentsMin,
    epayMethods: localMethods,
    digistoreAmounts,
    enableCard,
    availableMethods,
    paymentMethod,
    setPaymentMethod,
    isSubMutating: subMutation.isPending || epaySubMutation.isPending,
    isTopUpMutating: topUpMutation.isPending,
    subscribe,
    canSubscribe: (plan: SubscriptionPlanDTO) => !!subscriptionGateway(plan),
    subscribeEpay: (planId: number, method: string) => {
      const selected =
        method === "alipay"
          ? "alipay"
          : method === "wechat" || method === "wxpay"
            ? "wechat"
            : undefined;
      trackCheckout({
        mode: "subscription",
        tier: "other",
        provider: "epay",
        method: selected,
      });
      epaySubMutation.mutate(
        { plan_id: planId, payment_method: method },
        {
          onError: (error) => {
            if (selected) createError("subscription", selected, error);
          },
        },
      );
    },
    topUpQuote,
    closeTopUpQuote: () => setTopUpQuote(null),
    lantuCheckout,
    closeLantuCheckout: () => setLantuCheckout(null),
    confirmTopUp,
    payStripe: (amount: number) =>
      setTopUpQuote({ amount, provider: "stripe", currency: "USD" }),
    payNowPayments: (amount: number) =>
      setTopUpQuote({
        amount,
        provider: "nowpayments",
        currency: nowPaymentsMethod?.price_currency || "USD",
      }),
    payLantu: (amount: number, needInvoice?: boolean) =>
      setTopUpQuote({
        amount,
        needInvoice,
        provider: "lantu",
        currency: "CNY",
      }),
    payEpay: (
      amount: number,
      method: string,
      currency: string,
      needInvoice?: boolean,
    ) =>
      setTopUpQuote({
        amount,
        provider: "epay",
        needInvoice,
        paymentMethod: method,
        currency,
      }),
    payCreem,
    payPayPal,
    payDigistore,
    creemChargedAmount,
  };
}
