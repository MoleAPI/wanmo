import {
  isLoreBaryPreset,
  isRisuPreset,
  isSillyTavernPreset,
} from "@/lib/ai/rp/foreign-preset";

export function roleImportKind(data: Record<string, unknown> | null) {
  if (!data) return "character";
  if (Array.isArray(data.characterIds) || Array.isArray(data.lorebookIds))
    return "card";
  if (
    "promptTemplate" in data ||
    isSillyTavernPreset(data) ||
    isRisuPreset(data) ||
    isLoreBaryPreset(data)
  )
    return "preset";
  return "character";
}
