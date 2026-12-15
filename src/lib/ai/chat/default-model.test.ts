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
  expect(
    pickDefaultChatModel([warning, retained, safe], warning.model_name),
  ).toBe(safe);
  expect(
    pickDefaultChatModel([
      model("offline", { online: false }),
      model("image", { type: "image" }),
      safe,
    ]),
  ).toBe(safe);
});

test("all warned candidates fall back to the online text server default", () => {
  const first = model("first", { own_purpose: { trains_or_retains: true } });
  const server = model("server", { own_purpose: { trains_or_retains: true } });
  expect(pickDefaultChatModel([first, server], "server")).toBe(server);
});

test("missing, offline or non-text server defaults fall back to catalog order", () => {
  const first = model("first", { own_purpose: { trains_or_retains: true } });
  const offline = model("offline", { online: false });
  const image = model("image", { type: "image" });
  const models = [offline, image, first];
  for (const server of [undefined, "missing", "offline", "image"])
    expect(pickDefaultChatModel(models, server)).toBe(first);
});

test("no online text model is the only empty-result case", () => {
  const models = [
    model("offline", { online: false }),
    model("image", { type: "image" }),
  ];
  expect(pickDefaultChatModel(models, "offline")).toBeNull();
  expect(pickDefaultChatModel(models, "image")).toBeNull();
  expect(pickDefaultChatModel()).toBeNull();
});
