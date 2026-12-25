import { it, expect } from "bun:test";
import { autoTiers, tierOffer } from "./auto-tiers";
it("requires an explicit route, correct badge and exact price", () => {
  const standard = {
    tier: "discount",
    ratio: 0.8,
    unit: "usd_per_million_tokens",
    rates: { input: 8, output: 16 },
  };
  const model = {
    public_price: standard,
    auto_prices: { "auto-standard": standard, "auto-economy": standard },
  };
  expect(tierOffer(model, "auto-standard")).toMatchObject({ ratio: 0.8 });
  expect(tierOffer(model, "auto-economy")).toBeNull();
  for (const t of autoTiers)
    expect(tierOffer({ public_price: standard }, t)).toBeNull();
  const free = { auto_prices: { "auto-free": { tier: "free", ratio: 0 } } };
  expect(tierOffer({ ...free, model_name: "demo:free" }, "auto-free")).toBe(
    "free",
  );
  expect(tierOffer({ ...free, model_name: "demo" }, "auto-free")).toBeNull();
});
