import {
  CHECKOUT_POLL_MS,
  CHECKOUT_TIMEOUT_MS,
} from "@/lib/api/payment-checkout";
import { trackEvent, usdRevenue, type AnalyticsEventProps } from "./analytics";
import type { SubscriptionOrder } from "@/openapi";

type Checkout = Pick<
  AnalyticsEventProps<"checkout_start">,
  "tier" | "amount"
> & { trade_no: string };
const key = "subscription-checkout";
const billing = { mode: "subscription", method: "card" } as const;

// No order reference crosses the analytics boundary.
export function rememberSubscription(order?: Checkout) {
  try {
    if (order) sessionStorage.setItem(key, JSON.stringify(order));
    else sessionStorage.removeItem(key);
  } catch {
    // Storage is optional.
  }
}

export function watchSubscription(
  result: string | null,
  orders: () => Promise<SubscriptionOrder[] | null>,
) {
  if ((result !== "success" && result !== "cancel") || !window.wanmoBeforeSend)
    return;
  let order: Checkout;
  let pending: string | null;
  try {
    pending = sessionStorage.getItem(key);
    order = JSON.parse(pending ?? "null");
    if (typeof order?.trade_no !== "string" || !order.trade_no) return;
  } catch {
    return;
  }
  let stopped = false;
  let timer: ReturnType<typeof setTimeout>;
  function stop() {
    stopped = true;
    clearTimeout(timer);
    clearTimeout(deadline);
  }
  function finish(
    outcome: "cancelled" | "paid" | "failed" | "expired" | "timeout",
    row?: SubscriptionOrder,
  ) {
    stop();
    try {
      if (sessionStorage.getItem(key) !== pending) return;
      sessionStorage.removeItem(key);
    } catch {
      return;
    }
    trackEvent("checkout_return", {
      ...billing,
      surface: "billing",
      result: outcome,
    });
    if (outcome === "paid" && row)
      trackEvent("payment_success", {
        ...billing,
        amount: order.amount,
        ...usdRevenue(
          row.money,
          "payment_currency" in row ? row.payment_currency : undefined,
          !!order.amount,
        ),
      });
  }
  const deadline = setTimeout(() => finish("timeout"), CHECKOUT_TIMEOUT_MS);
  async function poll() {
    const rows = await orders().catch(() => null);
    if (stopped) return;
    const row = rows?.find((row) => row.trade_no === order.trade_no);
    if (row?.status === "success" || row?.status === "paid")
      return finish("paid", row);
    if (row?.status === "failed" || row?.status === "expired")
      return finish(row.status);
    if (row?.status === "cancelled" || row?.status === "canceled")
      return finish("cancelled");
    timer = setTimeout(poll, CHECKOUT_POLL_MS);
  }
  if (result === "cancel") finish("cancelled");
  else void poll();
  return stop;
}
