import { expect, test } from "bun:test";
import { errorAction } from "./actionable-error";
import { matchesTopUp } from "./payment-checkout";
test("gateway codes work even on a successful HTTP envelope", () => {
  for (const [code, href] of Object.entries({
    registration_ip_limit: "/login",
    token_expired: "/token",
    registration_closed: "/register",
    model_price_error: "/models",
    AUTH_TOKEN_EXPIRED: "/login",
    insufficient_user_quota: "/billing",
    token_quota_exhausted: "/token",
    pre_consume_token_quota_failed: "/token",
    user_rpm_exceeded: "/status",
    upstream_unavailable: "/models",
  }))
    expect(errorAction({ message: "", code, status: 200 })?.href).toBe(href);
  for (const [status, href] of [
    [401, "/login"],
    [429, "/status"],
    [503, "/models"],
  ] as const)
    expect(errorAction({ message: "", status })?.href).toBe(href);
  expect(errorAction({ message: "request id: 401" })).toBeUndefined();
});
test("only an unchanged USD price skips confirmation", () => {
  const quote = { currency: "USD", amount: 20 };
  expect(matchesTopUp(quote, "20.00")).toBe(true);
  expect(matchesTopUp(quote, "21")).toBe(false);
  expect(matchesTopUp({ ...quote, currency: "EUR" }, "20")).toBe(false);
  expect(matchesTopUp({ ...quote, needInvoice: true }, "20")).toBe(false);
  expect(matchesTopUp(quote, null)).toBe(false);
});
