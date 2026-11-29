/** The recommended credit-pack ladder when the gateway configures none. */
export const PAYG_PRESET_AMOUNTS: readonly number[] = [5, 10, 20, 50, 100];

/**
 * Amounts the pay-as-you-go block shows as reference tiers while no payment
 * rail is live: the gateway's `amount_options` when it configures any (sorted,
 * de-duplicated, positive only), else the default ladder.
 */
export function paygReferenceAmounts(
  amountOptions: readonly number[] | null | undefined,
): number[] {
  const clean = [
    ...new Set(
      (amountOptions ?? []).filter((a) => Number.isFinite(a) && a > 0),
    ),
  ].sort((a, b) => a - b);
  return clean.length > 0 ? clean : [...PAYG_PRESET_AMOUNTS];
}

/**
 * "checkout" while at least one rail can actually charge (a priced amount or
 * the custom field), else "reference". Either way the block renders: /pricing
 * always shows pay-as-you-go next to the plans.
 */
export function paygMode(input: {
  liveOptions: number;
  customField: boolean;
}): "checkout" | "reference" {
  return input.liveOptions > 0 || input.customField ? "checkout" : "reference";
}

/** Where the reference block's button goes: sign in first, then billing. */
export function paygReferenceAction(isLoggedIn: boolean): "login" | "billing" {
  return isLoggedIn ? "billing" : "login";
}
