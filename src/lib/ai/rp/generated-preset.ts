import { MAX_DESC_LEN, MAX_NAME_LEN } from "@/lib/validation/rp";
import { parseGeneratedCharacterCard } from "./character-card";

const textFields = {
  name: MAX_NAME_LEN,
  description: MAX_DESC_LEN,
  mainPrompt: MAX_DESC_LEN,
};
const numbers = {
  temperature: [0, 2],
  topP: [0, 1],
  topK: [1, 1000],
  frequencyPenalty: [-2, 2],
  presencePenalty: [-2, 2],
  maxTokens: [1, Number.MAX_SAFE_INTEGER],
} as const;

export function parseGeneratedPreset(
  json: string,
): Record<string, string | number> | null {
  if (json.length > 2_000_000) return null;
  try {
    const raw = JSON.parse(json);
    if (!raw || raw.spec !== "wanmo_preset_v1" || raw.spec_version !== "1.0")
      return null;
    if (typeof raw.name !== "string" || !raw.name.trim()) return null;
    const body: Record<string, string | number> = {};
    for (const [key, value] of Object.entries(raw)) {
      if (key === "spec" || key === "spec_version") continue;
      if (Object.hasOwn(textFields, key)) {
        if (
          typeof value !== "string" ||
          value.trim().length > textFields[key as keyof typeof textFields]
        )
          return null;
        body[key] = value.trim();
      } else if (Object.hasOwn(numbers, key)) {
        const [min, max] = numbers[key as keyof typeof numbers];
        if (
          typeof value !== "number" ||
          !Number.isFinite(value) ||
          value < min ||
          value > max ||
          ((key === "topK" || key === "maxTokens") &&
            !Number.isSafeInteger(value))
        )
          return null;
        body[key] = value;
      } else return null;
    }
    return body;
  } catch {
    return null;
  }
}

export function generatedCards(text: string) {
  return [
    ...text.matchAll(/^```(?:json)?[^\S\r\n]*\r?\n([\s\S]*?)^```[^\S\r\n]*$/gm),
  ].flatMap<{
    kind: "character" | "preset";
    json: string;
    body: Record<string, string | number>;
  }>((match) => {
    const json = match[1];
    const character = parseGeneratedCharacterCard(json);
    if (character)
      return [{ kind: "character" as const, json, body: character }];
    const preset = parseGeneratedPreset(json);
    return preset ? [{ kind: "preset" as const, json, body: preset }] : [];
  });
}
