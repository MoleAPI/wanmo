import { expect, test } from "bun:test";
import { bonusParts } from "./bonus";
test("bonus rows preserve small credits and ignore malformed metadata", () => {
  const content_parts = [
    "New user sign-up bonus {{quota}}",
    "Invitation code bonus {{quota}}",
  ].map((key, i) => ({
    key,
    params: { quota: i ? "＄0.000130" : "＄0.050000" },
  }));
  expect(bonusParts(JSON.stringify({ content_parts }))).toEqual([
    { label: "CONSOLE.SIGNUP", amount: "$0.05" },
    { label: "CONSOLE.REWARD", amount: "$0.00013" },
  ]);
  expect(bonusParts("invalid")).toEqual([]);
});
