import { describe, expect, test } from "bun:test";
import { buildModelDirectory, marketplaceCount } from "./model-directory";

const row = (
  model_name: string,
  vendor: string,
  type = "text",
  online = true,
) => ({
  model_name,
  vendor,
  type,
  online,
  is_free: false,
  is_fixed_price: false,
  input_price: 1,
  output_price: 2,
  fixed_price: 0,
});

describe("models directory", () => {
  const dir = buildModelDirectory([
    row("gpt-6", "OpenAI"),
    row("gpt-6:free", "OpenAI"),
    row("claude-x", "Anthropic"),
    row("glm-5", "Zhipu"),
    row("flux-2", "Black Forest Labs", "image"),
    row("old-video", "Acme", "video", false),
  ]);

  test("families list only vendors present, in search order", () => {
    expect(dir.families.map((f) => f.family)).toEqual(["GPT", "Claude", "GLM"]);
    expect(dir.families[0]!.count).toBe(1);
  });

  test("popular groups skip absent modalities, :free twins and offline rows", () => {
    expect(dir.popular.map((g) => g.modality)).toEqual(["text", "image"]);
    expect(dir.popular[0]!.models.map((m) => m.model_name)).toEqual([
      "gpt-6",
      "claude-x",
      "glm-5",
    ]);
  });

  test("H1 count rounds down to whole tens", () => {
    expect(marketplaceCount(7)).toBe(7);
    expect(marketplaceCount(347)).toBe(340);
  });
});
