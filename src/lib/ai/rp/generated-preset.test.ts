import { expect, test } from "bun:test";
import { generatedCards, parseGeneratedPreset } from "./generated-preset";

const preset = {
  spec: "wanmo_preset_v1",
  spec_version: "1.0",
  name: "Example",
  mainPrompt: "Be precise",
  temperature: 0.4,
  topP: 0.9,
  topK: 40,
  maxTokens: 1024,
};
const parse = (patch: Record<string, unknown>) =>
  parseGeneratedPreset(JSON.stringify({ ...preset, ...patch }));

test("accepts only the generated preset whitelist and supported version", () => {
  expect(parse({})).toEqual({
    name: "Example",
    mainPrompt: "Be precise",
    temperature: 0.4,
    topP: 0.9,
    topK: 40,
    maxTokens: 1024,
  });
  for (const patch of [
    { name: undefined },
    { name: " " },
    { name: "x".repeat(201) },
    { mainPrompt: "x".repeat(200001) },
    { description: "x".repeat(200001) },
    { spec: "other" },
    { spec_version: "2.0" },
    { extraBody: "{}" },
    { extensions: {} },
    { mainPrompt: [] },
    { temperature: "1" },
    { description: null },
  ])
    expect(parse(patch)).toBeNull();
  expect(parseGeneratedPreset(JSON.stringify(preset).slice(0, -1))).toBeNull();
  expect(parseGeneratedPreset(" ".repeat(2_000_001))).toBeNull();
});

test("rejects every out of range value and noninteger token count", () => {
  for (const [key, values] of Object.entries({
    temperature: [-0.1, 2.1],
    topP: [-0.1, 1.1],
    topK: [0, 1001, 1.5],
    frequencyPenalty: [-2.1, 2.1],
    presencePenalty: [-2.1, 2.1],
    maxTokens: [0, 1.5, Number.MAX_SAFE_INTEGER + 1],
  })) {
    for (const value of values) expect(parse({ [key]: value })).toBeNull();
  }
  expect(
    parse({
      temperature: 2,
      topP: 0,
      topK: 1000,
      frequencyPenalty: -2,
      presencePenalty: 2,
      maxTokens: 1,
    }),
  ).not.toBeNull();
});

test("keeps one action group for each complete valid block in message order", () => {
  const fence = (data: unknown) => "```json\n" + JSON.stringify(data) + "\n```";
  const text = [
    fence({
      spec: "chara_card_v2",
      spec_version: "2.0",
      data: { name: "Guide", system_prompt: "Explain clearly" },
    }),
    fence(preset),
    fence({ ...preset, extra: true }),
    "```json\n{}",
  ].join("\n");
  expect(generatedCards(text).map((card) => card.kind)).toEqual([
    "character",
    "preset",
  ]);
});
