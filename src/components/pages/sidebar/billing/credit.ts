import type { TopUp } from "@/openapi";

export function checkoutOrder(
  rows: TopUp[],
  checkout?: { order?: string; started: number; amount: number },
) {
  if (!checkout) return;
  if (checkout.order)
    return rows.find((row) => row.trade_no === checkout.order);
  // Older gateways only return a checkout URL. Never guess between two orders.
  const matches = rows.filter(
    (row) =>
      row.payment_method === "stripe" &&
      row.create_time >= checkout.started &&
      row.create_time <= checkout.started + 120 &&
      row.money === checkout.amount,
  );
  return matches.length === 1 ? matches[0] : undefined;
}
export function isTrialBalance(
  hasPaid: boolean | undefined,
  history?: { total: number; items: Pick<TopUp, "status">[] | null },
) {
  if (typeof hasPaid === "boolean") return !hasPaid;
  return (
    !!history &&
    history.total === (history.items?.length ?? 0) &&
    !history.items?.some((row) => ["paid", "success"].includes(row.status))
  );
}

export function balanceState(quota: number, trial: boolean, days?: number) {
  const LOW_BALANCE_DAYS = 7;
  return quota <= 0
    ? "EMPTY"
    : trial
      ? "TRIAL"
      : days != null && days < LOW_BALANCE_DAYS
        ? "LOW"
        : undefined;
}
