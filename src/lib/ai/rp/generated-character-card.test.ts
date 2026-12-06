import { expect, test } from "bun:test";
import {
  generatedCharacterCards,
  parseGeneratedCharacterCard,
} from "./character-card";

const card = {
  spec: "chara_card_v2",
  spec_version: "2.0",
  data: {
    name: "Example",
    description: "A guide",
    personality: "Patient",
    scenario: "A library",
    first_mes: "Hello",
    system_prompt: "Help the reader",
  },
};
const fence = (json: string) => "```json\n" + json + "\n```";

test("offers import only for complete valid v2 JSON blocks", () => {
  const json = JSON.stringify(card);
  expect(generatedCharacterCards(fence(json))).toHaveLength(1);
  expect(generatedCharacterCards(fence(json.slice(0, -2)))).toHaveLength(0);
  expect(generatedCharacterCards(fence("{}"))).toHaveLength(0);
  expect(generatedCharacterCards("```json\n" + json)).toHaveLength(0);
  expect(
    parseGeneratedCharacterCard(
      JSON.stringify({ ...card, spec: "chara_card_v3" }),
    ),
  ).toBeNull();
});

test("validates text types and limits and drops executable extensions", () => {
  for (const data of [
    { name: "" },
    { name: "x".repeat(201) },
    { name: 123 },
    { name: "Example", description: [] },
    { name: "Example", system_prompt: "x".repeat(200001) },
  ]) {
    expect(
      parseGeneratedCharacterCard(JSON.stringify({ ...card, data })),
    ).toBeNull();
  }
  const body = parseGeneratedCharacterCard(
    JSON.stringify({
      ...card,
      data: {
        ...card.data,
        extensions: { script: "throw new Error()" },
        avatar: "https://example.com/image.png",
      },
    }),
  );
  expect(body).toEqual({
    name: "Example",
    description: "A guide",
    personality: "Patient",
    scenario: "A library",
    firstMessage: "Hello",
    systemPrompt: "Help the reader",
    exampleMessages: "",
    postHistoryInstructions: "",
  });
});
