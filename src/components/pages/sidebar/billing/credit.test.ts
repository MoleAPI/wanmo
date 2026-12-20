import { test, expect } from "bun:test";
import type { TopUp } from "@/openapi";
import { checkoutOrder, balanceState, isTrialBalance } from "./credit";
test("only confirm a matching checkout", () => {
  const row = {
    trade_no: "new",
    create_time: 111,
    money: 2,
    payment_method: "stripe",
    status: "pending",
  } as TopUp;
  const old = { ...row, trade_no: "old", create_time: 90, status: "success" };
  const hint = { started: 100, amount: 2 };
  expect(checkoutOrder([old], hint)).toBeUndefined();
  expect(checkoutOrder([old, row], hint)).toBe(row);
  expect(
    checkoutOrder([row, { ...old, create_time: 110 }], hint),
  ).toBeUndefined();
  expect(checkoutOrder([row, old], { ...hint, order: "new" })).toBe(row);
  expect(checkoutOrder([row], { ...hint, order: "different" })).toBeUndefined();
  expect(checkoutOrder([old])).toBeUndefined();
});
test("positive trial credit is not a low balance", () => {
  expect(balanceState(1, true, 0)).toBe("TRIAL");
  expect(balanceState(0, true)).toBe("EMPTY");
  expect(balanceState(1, false)).toBeUndefined();
  expect(balanceState(100, false, 3)).toBe("LOW");
});

test("account payment flag takes priority over incomplete or stale history", () => {
  const paid = { total: 1, items: [{ status: "success" }] };
  const none = { total: 0, items: [] };
  expect(isTrialBalance(false, paid)).toBe(true);
  expect(isTrialBalance(true, none)).toBe(false);
  expect(isTrialBalance(undefined, paid)).toBe(false);
  expect(isTrialBalance(undefined, none)).toBe(true);
  expect(isTrialBalance(undefined, { total: 2, items: [] })).toBe(false);
  expect(isTrialBalance(undefined)).toBe(false);
});
