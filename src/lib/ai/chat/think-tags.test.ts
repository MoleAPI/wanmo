import { describe, expect, it } from "bun:test";
import { stripThinkForDisplay } from "./think-tags";
import { messageDisplayBlocks } from "./html-tags";

it("plain and formatted replies hide private blocks but preserve user input", () => {
  const raw = "<think>draft</think>Answer<!--note--><!--unfinished";
  expect(messageDisplayBlocks(raw, false).text).toBe("Answer");
  expect(messageDisplayBlocks("<thinking>draft", false).text).toBe("");
  expect(messageDisplayBlocks(raw, true)).toEqual({ text: raw, blocks: [] });
});

describe("stripThinkForDisplay", () => {
  it("hides an unclosed thinking tag while reasoning opens a streaming reply", () => {
    expect(stripThinkForDisplay("<think>still reasoning...")).toBe("");
    expect(stripThinkForDisplay("  \n<thinking>drafting answer")).toBe("");
  });

  it("keeps the full reply when an unclosed thinking tag is quoted mid-message", () => {
    const quoted = "Rewrite this prompt: <think>keep the rest visible";
    expect(stripThinkForDisplay(quoted)).toBe(quoted);
  });

  it("strips closed thinking blocks while preserving the answer", () => {
    expect(stripThinkForDisplay("<think>hidden plan</think>Final answer")).toBe(
      "Final answer",
    );
    expect(
      stripThinkForDisplay(
        "<thinking>hidden</thinking>Use <think> literally in the template",
      ),
    ).toBe("Use <think> literally in the template");
  });
});
