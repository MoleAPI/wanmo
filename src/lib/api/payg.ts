/** The recommended credit-pack ladder when the gateway configures none. */
export const PAYG_PRESET_AMOUNTS: readonly number[] = [
  5, 10, 20, 50, 100, 200, 500, 1000, 2000, 3000, 5000, 10000,
];

/**
 * Amounts the pay-as-you-go block shows as reference tiers while no payment
 * rail is live: the gateway's `amount_options` when it configures any (sorted,
 * de-duplicated, positive only), else the default ladder.
 */
export function paygReferenceAmounts(
  amountOptions: readonly number[] | null | undefined,
  min = 1,
): number[] {
  const clean = [
    ...new Set(
      (amountOptions ?? []).filter(
        (a) => Number.isSafeInteger(a) && a >= min && a <= 10000,
      ),
    ),
  ].sort((a, b) => a - b);
  return clean.length > 0 ? clean : PAYG_PRESET_AMOUNTS.filter((a) => a >= min);
}

/**
 * "checkout" while at least one rail can actually charge (a priced amount or
 * the custom field), else "reference". Either way the block renders: /pricing
 * always shows pay-as-you-go next to the plans. In "reference" the tiers are a
 * read-only preview and the button is disabled, never a sign-in or billing
 * link that cannot take a payment.
 */
export function paygMode(input: {
  liveOptions: number;
  customField: boolean;
}): "checkout" | "reference" {
  return input.liveOptions > 0 || input.customField ? "checkout" : "reference";
}

export const isPartnerMethod = (method: string) =>
  method === "alipay" || method === "wechat";
export const supportsPartnerPayments = (locale: string) =>
  locale === "zh-CN" || locale === "zh-TW";

/** Use the highest eligible tier, ignoring malformed gateway entries. */
export function paygBonusRate(
  amount: number,
  tiers?: Record<string, number> | null,
): number {
  let highest = -1;
  let rate = 0;
  if (!Number.isFinite(amount) || amount < 0) return rate;
  for (const [key, value] of Object.entries(tiers ?? {})) {
    const tier = Number(key);
    if (
      !/^\d+(?:\.\d+)?$/.test(key) ||
      !Number.isFinite(tier) ||
      tier < 0 ||
      tier > amount ||
      !Number.isFinite(value) ||
      value <= 0 ||
      tier <= highest
    )
      continue;
    highest = tier;
    rate = value;
  }
  return rate;
}

export function partnerInvoiceEstimate(
  amount: number,
  needInvoice: boolean,
  verified: boolean,
  fee = 0.05,
  waiveMin = 1000,
) {
  const waived = needInvoice && verified && amount >= waiveMin;
  const serviceFee =
    needInvoice && !waived ? Math.round(amount * fee * 100) / 100 : 0;
  return {
    waived,
    serviceFee,
    total: Math.round((amount + serviceFee) * 100) / 100,
  };
}
