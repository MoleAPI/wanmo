import { expect, test } from "bun:test";
import {
  appendPromptTerm,
  PromptExpansion,
  selectExpansionModel,
} from "./prompt-tools";
import type { StudioCatalogModel } from "./studio-params";
const input = {
  signedIn: true,
  model: "text-mini",
  prompt: "A red shoe",
  mediaType: "image" as const,
  locale: "en",
};
const signal = () => new AbortController().signal;
const done = async () => Response.json({ text: "Expanded shoe prompt" });
test("terms use the locale separator and never duplicate", () => {
  expect(appendPromptTerm("shoe", "photo", ", ")).toBe("shoe, photo");
  expect(appendPromptTerm("鞋", "摄影", "，")).toBe("鞋，摄影");
  expect(appendPromptTerm("shoe, photo", "photo", ", ")).toBe("shoe, photo");
});
test("expansion restores the exact original once", async () => {
  const expansion = new PromptExpansion();
  expect(await expansion.expand(input, signal(), done)).toEqual({
    state: "done",
    text: "Expanded shoe prompt",
  });
  expect(expansion.undo()).toBe(input.prompt);
  expect(expansion.undo()).toBeNull();
});
test("guests and unavailable models never call the endpoint", async () => {
  const expansion = new PromptExpansion();
  let calls = 0;
  const send = async () => {
    calls++;
    return done();
  };
  expect(
    (await expansion.expand({ ...input, signedIn: false }, signal(), send))
      .state,
  ).toBe("login");
  expect(
    (await expansion.expand({ ...input, model: null }, signal(), send)).state,
  ).toBe("unavailable");
  expect(calls).toBe(0);
});
test("failure is contained and retry works", async () => {
  const expansion = new PromptExpansion();
  expect(
    (
      await expansion.expand(input, signal(), async () => {
        throw Error("Unavailable");
      })
    ).state,
  ).toBe("failed");
  expect(expansion.undo()).toBeNull();
  expect(
    (
      await expansion.expand(input, signal(), async () =>
        Response.json({}, { status: 500 }),
      )
    ).state,
  ).toBe("failed");
  expect((await expansion.expand(input, signal(), done)).state).toBe("done");
});
test("expansion prevents concurrent clicks and caps output", async () => {
  const expansion = new PromptExpansion();
  let release!: (response: Response) => void;
  const first = expansion.expand(
    input,
    signal(),
    () =>
      new Promise((resolve) => {
        release = resolve;
      }),
  );
  expect((await expansion.expand(input, signal(), done)).state).toBe("busy");
  release(Response.json({ text: "x".repeat(5000) }));
  expect(await first).toEqual({ state: "done", text: "x".repeat(4000) });
});
test("model selection accepts chat endpoints and chooses the cheapest online fast text model", () => {
  const model = (name: string, price: number, extra = {}) =>
    ({
      model_name: name,
      online: true,
      type: "text",
      input_price: price,
      output_price: price,
      supported_endpoint_types: ["openai"],
      ...extra,
    }) as StudioCatalogModel;
  expect(
    selectExpansionModel([
      model("text-pro", 0.1),
      model("text-mini", 2),
      model("text-flash", 1),
      model("text-lite", 0.2, { online: false }),
    ])?.model_name,
  ).toBe("text-flash");
  expect(
    selectExpansionModel([
      model("text-pro", 1),
      model("text-mini", 1, { supported_endpoint_types: [] }),
    ])?.model_name,
  ).toBe("text-pro");
  expect(
    selectExpansionModel([
      model("image-mini", 0, { type: "image" }),
      model("video-flash", 0, { type: "video" }),
    ]),
  ).toBeNull();
  expect(
    selectExpansionModel([
      model("text-mini", 1, { supported_endpoint_types: ["openai-response"] }),
    ])?.model_name,
  ).toBe("text-mini");
});

test("preferred flash model and vision selection follow reference input", () => {
  const models = [
    {
      model_name: "vendor/deepseek-v4.1-flash",
      online: true,
      type: "text",
      input_price: 2,
      output_price: 2,
      supported_endpoint_types: ["openai"],
    },
    {
      model_name: "gemini-flash",
      online: true,
      type: "text",
      input_price: 1,
      output_price: 1,
      metadata: { inputModalities: ["text", "image"] },
      supported_endpoint_types: ["openai"],
    },
  ] as StudioCatalogModel[];
  expect(selectExpansionModel(models)?.model_name).toBe(
    "vendor/deepseek-v4.1-flash",
  );
  expect(selectExpansionModel(models, true)?.model_name).toBe("gemini-flash");
});

test("direction and references reach optimization without changing undo", async () => {
  const expansion = new PromptExpansion();
  const image = "data:image/png;base64,AAAA";
  let request: unknown;
  const result = await expansion.expand(
    { ...input, direction: "backlight", images: [image] },
    signal(),
    async (body) => {
      request = body;
      return done();
    },
  );
  expect(result.state).toBe("done");
  expect(request).toMatchObject({
    images: [image],
    input: "A red shoe\nbacklight",
  });
  expect(expansion.undo()).toBe("A red shoe");
});
