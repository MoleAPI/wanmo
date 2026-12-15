// Canonical-name families, first match wins. Only ids whose owner is not in
// doubt are listed: a `gemini-*` id is Google's, but `wan-` needs its dash so
// "wanx" or a "wandb" id never reads as Alibaba.
const NAME_VENDOR_RULES: readonly [string, RegExp][] = [
  ["Google", /^((veo|imagen|gemini|gemma)[-\d.]|nano-banana)/],
  ["ByteDance", /^(doubao|seedream|seedance|seed-)/],
  [
    "OpenAI",
    /^(gpt-|dall-e|whisper|tts-|sora|chatgpt-|codex-|o[134]([-.]|$)|text-embedding-|omni-moderation)/,
  ],
  ["Anthropic", /^claude-/],
  ["Kling", /^kling[-\d]/],
  ["Black Forest Labs", /^flux/],
  ["MiniMax", /^(minimax|hailuo)/],
  ["Alibaba", /^(qwen|qwq|wan-)/],
  ["DeepSeek", /^deepseek/],
];

/**
 * The vendor a canonical model id names, or null when the id does not say.
 * Strips a routing prefix ("google/veo-3") and the :free / :flat suffix first.
 */
export function inferVendorFromName(
  modelName: string | undefined,
): string | null {
  if (!modelName) return null;
  const id = modelName
    .toLowerCase()
    .trim()
    .replace(/:(free|flat)$/, "")
    .replace(/^.*\//, "");
  for (const [vendor, re] of NAME_VENDOR_RULES) if (re.test(id)) return vendor;
  return null;
}

// Same test as hasRealVendor in utils/base, kept local so base.ts can import
// this module without a cycle.
function isRealVendor(vendor: string): boolean {
  const slug = vendor.toLowerCase().replace(/[^a-z0-9]/g, "");
  return slug !== "" && slug !== "unknown";
}

/**
 * The vendor to display and link under. A real vendor from the gateway always
 * wins; only an empty or "Unknown" one is filled from the model id. Remove once
 * wanmo-api attributes these models itself.
 */
export function resolveModelVendor(
  vendor: string | null | undefined,
  modelName: string | undefined,
): string {
  if (vendor && isRealVendor(vendor)) return vendor;
  return inferVendorFromName(modelName) ?? vendor ?? "";
}

/** The same row with its vendor resolved; untouched (same object) when the
 *  gateway's vendor was already real. */
export function withResolvedVendor<
  T extends { model_name: string; vendor: string },
>(model: T): T {
  const vendor = resolveModelVendor(model.vendor, model.model_name);
  return vendor === model.vendor ? model : { ...model, vendor };
}
