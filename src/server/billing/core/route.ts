import {
  billingPortalQuery,
  creemPayBody,
  deloPayPayBody,
  digistorePayBody,
  epayPayBody,
  freemiusPayBody,
  lantuPayBody,
  lantuStatusQuery,
  nowPaymentsPayBody,
  redeemBody,
  stripePayBody,
  subscriptionEpayPayBody,
  subscriptionPayBody,
  subscriptionStripePayBody,
  subscriptionPreferenceBody,
  topUpQuoteBody,
  partnerQuoteBody,
  transactionsQuery,
} from "@/lib/api/typebox/billing";
import { unwrap } from "@/lib/utils/base";
import {
  getBillingPortal,
  getLanTuOrderStatus,
  getSubscriptionPlans,
  getSubscriptionSelf,
  getTopUpInfo,
  getUserSubscriptionOrders,
  getUserTopUps,
  requestAmount,
  requestCreemPay,
  requestDeloPayPay,
  requestDigistorePay,
  requestEpay,
  requestFreemiusPay,
  requestLanTuAmount,
  requestLanTuPay,
  requestNowPaymentsAmount,
  requestNowPaymentsPay,
  requestStripeAmount,
  requestStripePay,
  subscriptionRequestCreemPay,
  subscriptionRequestDeloPayPay,
  subscriptionRequestDigistorePay,
  subscriptionRequestEpay,
  subscriptionRequestFreemiusPay,
  subscriptionRequestNowPaymentsPay,
  subscriptionRequestStripePay,
  topUp,
  updateSubscriptionPreference,
  type LantuResult,
} from "@/openapi";
import { Elysia } from "elysia";
import { deriveUpstream } from "@/server/constants";

const CHECKOUT = {
  stripe: "Stripe checkout session",
  creem: "Creem checkout session",
  nowpayments: "NowPayments crypto checkout",
  delopay: "DeloPay PayPal checkout",
  freemius: "Freemius PayPal checkout",
  digistore: "Digistore24 checkout",
};

function lantuResponse<T>(result: LantuResult<T>) {
  const success =
    result.success !== false &&
    result.message === "success" &&
    result.data != null;
  return { success, message: result.message, data: result.data };
}

const payDetail = (
  method: keyof typeof CHECKOUT,
  kind: "topup" | "subscription",
): { summary: string } & Record<string, unknown> => {
  const checkout = CHECKOUT[method];
  const via = `via ${checkout.replace(" session", "")} URL`;
  return {
    summary: `Start a ${checkout} for a ${kind === "topup" ? "balance top-up" : "subscription plan"}`,
    "x-payment-info": {
      intent: "session",
      method,
      amount: null,
      currency: "USD",
      description:
        kind === "topup"
          ? `Top-up balance ${via}`
          : `Subscribe to a plan ${via}`,
    },
  };
};

export const billingRoute = new Elysia({ prefix: "/core" })
  .derive(deriveUpstream)
  .get("/topup-info", async ({ upstream }) =>
    unwrap(await getTopUpInfo(upstream)),
  )
  .get("/subscription-plans", async ({ upstream }) =>
    unwrap(await getSubscriptionPlans(upstream)),
  )
  .get("/subscription-self", async ({ upstream }) =>
    unwrap(await getSubscriptionSelf(upstream)),
  )
  .get(
    "/portal",
    async ({ query, upstream }) =>
      unwrap(await getBillingPortal(query, upstream)),
    { query: billingPortalQuery },
  )
  .get(
    "/transactions/topups",
    async ({ query, upstream }) => unwrap(await getUserTopUps(query, upstream)),
    { query: transactionsQuery },
  )
  .get(
    "/transactions/orders",
    async ({ query, upstream }) =>
      unwrap(await getUserSubscriptionOrders(query, upstream)),
    { query: transactionsQuery },
  )
  .put(
    "/subscription-preference",
    async ({ body, upstream }) =>
      unwrap(await updateSubscriptionPreference(body, upstream)),
    { body: subscriptionPreferenceBody },
  )
  .post(
    "/redeem",
    async ({ body, upstream }) => unwrap(await topUp(body, upstream)),
    { body: redeemBody },
  )
  .post(
    "/lantu-amount",
    async ({ body, upstream }) =>
      unwrap(await requestLanTuAmount(body, upstream)),
    { body: partnerQuoteBody },
  )
  .post(
    "/lantu-pay",
    async ({ body, upstream }) =>
      lantuResponse(unwrap(await requestLanTuPay(body, upstream))),
    { body: lantuPayBody },
  )
  .get(
    "/lantu-status",
    async ({ query, upstream, set }) => {
      set.headers["cache-control"] = "no-store";
      return lantuResponse(unwrap(await getLanTuOrderStatus(query, upstream)));
    },
    { query: lantuStatusQuery },
  )
  .post(
    "/epay-amount",
    async ({ body, upstream }) => unwrap(await requestAmount(body, upstream)),
    { body: partnerQuoteBody },
  )
  .post(
    "/epay-pay",
    async ({ body, upstream }) => unwrap(await requestEpay(body, upstream)),
    { body: epayPayBody },
  )
  .post(
    "/subscription/epay-pay",
    async ({ body, upstream }) =>
      unwrap(await subscriptionRequestEpay(body, upstream)),
    { body: subscriptionEpayPayBody },
  )
  .post(
    "/stripe-amount",
    async ({ body, upstream }) =>
      unwrap(
        await requestStripeAmount(
          { ...body, payment_method: "stripe" },
          upstream,
        ),
      ),
    { body: topUpQuoteBody },
  )
  .post(
    "/nowpayments-amount",
    async ({ body, upstream }) =>
      unwrap(
        await requestNowPaymentsAmount(
          { ...body, payment_method: "nowpayments" },
          upstream,
        ),
      ),
    { body: topUpQuoteBody },
  )
  .post(
    "/stripe-pay",
    async ({ body, upstream, set }) => {
      set.headers["cache-control"] = "no-store";
      return unwrap(await requestStripePay(body, upstream));
    },
    {
      body: stripePayBody,
      detail: payDetail("stripe", "topup"),
    },
  )
  .post(
    "/creem-pay",
    async ({ body, upstream }) => {
      // Zero mirrors an omitted amount: upstream only treats amount > 0 as a
      // pay-what-you-want override.
      return unwrap(
        await requestCreemPay({ ...body, amount: body.amount ?? 0 }, upstream),
      );
    },
    {
      body: creemPayBody,
      detail: payDetail("creem", "topup"),
    },
  )
  .post(
    "/nowpayments-pay",
    async ({ body, upstream }) =>
      unwrap(await requestNowPaymentsPay(body, upstream)),
    {
      body: nowPaymentsPayBody,
      detail: payDetail("nowpayments", "topup"),
    },
  )
  .post(
    "/delopay-pay",
    async ({ body, upstream }) =>
      unwrap(await requestDeloPayPay(body, upstream)),
    {
      body: deloPayPayBody,
      detail: payDetail("delopay", "topup"),
    },
  )
  .post(
    "/freemius-pay",
    async ({ body, upstream }) =>
      unwrap(await requestFreemiusPay(body, upstream)),
    {
      body: freemiusPayBody,
      detail: payDetail("freemius", "topup"),
    },
  )
  .post(
    "/digistore-pay",
    async ({ body, upstream }) =>
      unwrap(await requestDigistorePay(body, upstream)),
    {
      body: digistorePayBody,
      detail: payDetail("digistore", "topup"),
    },
  )
  .post(
    "/subscription/stripe-pay",
    async ({ body, upstream, set }) => {
      set.headers["cache-control"] = "no-store";
      return unwrap(await subscriptionRequestStripePay(body, upstream));
    },
    {
      body: subscriptionStripePayBody,
      detail: payDetail("stripe", "subscription"),
    },
  )
  .post(
    "/subscription/creem-pay",
    async ({ body, upstream }) =>
      unwrap(await subscriptionRequestCreemPay(body, upstream)),
    {
      body: subscriptionPayBody,
      detail: payDetail("creem", "subscription"),
    },
  )
  .post(
    "/subscription/nowpayments-pay",
    async ({ body, upstream }) =>
      unwrap(await subscriptionRequestNowPaymentsPay(body, upstream)),
    {
      body: subscriptionPayBody,
      detail: payDetail("nowpayments", "subscription"),
    },
  )
  .post(
    "/subscription/delopay-pay",
    async ({ body, upstream }) =>
      unwrap(await subscriptionRequestDeloPayPay(body, upstream)),
    {
      body: subscriptionPayBody,
      detail: payDetail("delopay", "subscription"),
    },
  )
  .post(
    "/subscription/freemius-pay",
    async ({ body, upstream }) =>
      unwrap(await subscriptionRequestFreemiusPay(body, upstream)),
    {
      body: subscriptionPayBody,
      detail: payDetail("freemius", "subscription"),
    },
  )
  .post(
    "/subscription/digistore-pay",
    async ({ body, upstream }) =>
      unwrap(await subscriptionRequestDigistorePay(body, upstream)),
    {
      body: subscriptionPayBody,
      detail: payDetail("digistore", "subscription"),
    },
  );
