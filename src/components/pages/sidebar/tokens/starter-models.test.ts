import { expect, spyOn, test } from "bun:test";
import type { PricingCatalogModel } from "@/openapi";
import { starterModels, testStarterModels } from "./starter-models";

function model(name: string, price: number): PricingCatalogModel {
  return {
    model_name: name,
    type: "text",
    chat: true,
    online: true,
    release_ts: 0,
    vendor: "Example",
    vendor_id: 1,
    tags: [],
    supported_endpoint_types: ["openai"],
    is_free: false,
    is_fixed_price: false,
    fixed_price: 0,
    input_price: price,
    output_price: price,
  };
}

test("starter intersects key access with chat capability and prefers the selected tool", () => {
  const gpt = { ...model("gpt-small", 0.099), chat: false };
  const rows = [
    model("excluded", 0),
    { ...model("future", 0), release_ts: 2 },
    { ...model("offline", 0), online: false },
    { ...model("image", 0), type: "image" },
    {
      ...model("rank", 0),
      chat: false,
      supported_endpoint_types: ["jina-rerank", "openai"],
    },
    { ...model("other", 0), chat: false, supported_endpoint_types: [] },
    { ...model("gemini-lite", 0.1), output_price: 0.4 },
    { ...gpt, output_price: 0.397 },
    { ...gpt, model_name: "gpt-large", input_price: 1 },
  ];
  const allowedModels = rows.slice(1).map((m) => m.model_name);
  const names = (family?: string, working?: string) =>
    starterModels(rows, { allowedModels, now: 1, family, working }).map(
      (m) => m.model_name,
    );
  expect(names()).toEqual(["gpt-small", "gemini-lite", "gpt-large"]);
  expect(names("claude-")).toEqual(names());
  expect(names("gpt-")).toEqual(["gpt-small", "gpt-large", "gemini-lite"]);
  expect(names("gpt-", "gemini-lite")[0]).toBe("gemini-lite");
  rows.push(model("claude-small", 3));
  allowedModels.push("claude-small");
  expect(names("claude-")[0]).toBe("claude-small");
  expect(starterModels(rows, { allowedModels: [] })).toEqual([]);
});

test("starter tries three distinct cheap models at most and keeps a working one", async () => {
  const models = [
    model("high", 4),
    { ...model("mid", 2), chat: false },
    model("low", 1),
    model("low", 1),
    model("third", 3),
  ];
  const candidates = starterModels(models);
  const calls: string[] = [];
  let status = 503;
  const mock = spyOn(globalThis, "fetch").mockImplementation(
    async (_, init) => {
      const { model } = JSON.parse(String(init?.body));
      calls.push(model);
      if (status === 200 && model === "mid")
        return Response.json({ choices: [{ message: { content: "Hello" } }] });
      return Response.json(
        { error: { code: "upstream_unavailable", message: "Unavailable" } },
        { status: status === 200 ? 503 : status },
      );
    },
  );
  try {
    const key = crypto.randomUUID();
    expect(await testStarterModels(candidates, key)).toMatchObject({
      error: { status: 503 },
    });
    expect(calls.splice(0)).toEqual(["low", "mid", "third"]);
    status = 200;
    const result = await testStarterModels(candidates, key);
    expect(calls.splice(0)).toEqual(["low", "mid"]);
    expect(result.model).toBe("mid");
    expect(starterModels(models, { working: result.model })[0].model_name).toBe(
      "mid",
    );
    for (status of [401, 402, 429]) {
      expect(await testStarterModels(candidates, key)).toMatchObject({
        error: { status },
      });
      expect(calls.splice(0)).toEqual(["low"]);
    }
  } finally {
    mock.mockRestore();
  }
});
