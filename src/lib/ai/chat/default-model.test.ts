import { expect, test } from "bun:test";
import { pickDefaultChatModel } from "./default-model";
import type { PricingCatalogModel } from "@/openapi";
const model = (model_name: string, extra = {}) =>
  ({
    model_name,
    type: "text",
    online: true,
    chat: true,
    is_free: false,
    input_price: 1,
    output_price: 2,
    ...extra,
  }) as PricingCatalogModel;
test("first visit skips training warnings in both catalog fields", () => {
  const warning = model("gemini-2.5-flash-lite", {
    public_price: {
      tier: "default",
      ratio: 1,
      unit: "usd_per_million_tokens",
      rates: { input: 1, output: 2 },
      training_policy: "may_train",
    },
  });
  const retained = model("retained", {
    own_purpose: { trains_or_retains: true },
  });
  const safe = model("primary", { chat: false });
  expect(pickDefaultChatModel([warning, retained, safe])?.model_name).toBe(
    "primary",
  );
  expect(pickDefaultChatModel([warning, retained])).toBeNull();
  expect(
    pickDefaultChatModel([
      model("offline", { online: false }),
      model("image", { type: "image" }),
      safe,
    ]),
  ).toBe(safe);
});
