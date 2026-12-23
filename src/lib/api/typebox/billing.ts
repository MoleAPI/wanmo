import { t } from "elysia";

export const subscriptionPreferenceBody = t.Object({
  billing_preference: t.String(),
});

// Redeeming a gift card or redemption code. Upstream deliberately returns one
// generic failure for every reason, so a caller cannot probe a code's state.
export const redeemBody = t.Object({
  key: t.String({ minLength: 1 }),
});

export const stripePayBody = t.Object({
  embedded: t.Optional(t.Boolean()),
  amount: t.Integer({ minimum: 1, maximum: 10000 }),
  payment_method: t.String(),
  success_url: t.Optional(t.String()),
  cancel_url: t.Optional(t.String()),
});

const topUpAmount = t.Integer({ minimum: 1, maximum: 10000 });
const paymentMethod = t.String({ minLength: 1 });

export const topUpQuoteBody = t.Object({ amount: topUpAmount });

export const partnerQuoteBody = t.Object({
  amount: topUpAmount,
  need_invoice: t.Optional(t.Boolean()),
});

export const lantuPayBody = t.Object({
  need_invoice: t.Optional(t.Boolean()),
  amount: topUpAmount,
  client: t.Union([t.Literal("native"), t.Literal("h5")]),
});

export const lantuStatusQuery = t.Object({
  trade_no: t.String({ minLength: 1, maxLength: 255 }),
});

export const epayPayBody = t.Object({
  need_invoice: t.Optional(t.Boolean()),
  amount: topUpAmount,
  payment_method: paymentMethod,
});

export const subscriptionEpayPayBody = t.Object({
  plan_id: t.Integer({ minimum: 1, maximum: Number.MAX_SAFE_INTEGER }),
  payment_method: paymentMethod,
});

export const creemPayBody = t.Object({
  product_id: t.String(),
  payment_method: t.String(),
  // Pay-what-you-want. Omitted for a preset tile, which charges the product's
  // own price; when present, upstream overrides it via Creem's custom_price.
  amount: t.Optional(t.Number()),
});

export const nowPaymentsPayBody = t.Object({
  amount: t.Number(),
  payment_method: t.String(),
  success_url: t.Optional(t.String()),
  cancel_url: t.Optional(t.String()),
});

export const deloPayPayBody = t.Object({
  amount: t.Number(),
  payment_method: t.String(),
});

export const freemiusPayBody = t.Object({
  amount: t.Number(),
  payment_method: t.String(),
});

export const digistorePayBody = t.Object({
  amount: t.Number(),
  payment_method: t.String(),
});

export const subscriptionPayBody = t.Object({
  plan_id: t.Number(),
});

export const subscriptionStripePayBody = t.Object({
  embedded: t.Optional(t.Boolean()),
  ...subscriptionPayBody.properties,
  success_url: stripePayBody.properties.success_url,
  cancel_url: stripePayBody.properties.cancel_url,
});

export const transactionsQuery = t.Object({
  p: t.Optional(t.Number()),
  page_size: t.Optional(t.Number()),
});

export const billingPortalQuery = t.Object({
  provider: t.Optional(
    t.Union([t.Literal("stripe"), t.Literal("creem")], {
      error: "Unsupported payment provider",
    }),
  ),
});
