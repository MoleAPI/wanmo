import { t, type Static } from "elysia";
import { inferVendorFromName } from "@/lib/api/model-vendor";

/**
 * Functional colours of the public shell (globals.css `.wm-tint-*`): five
 * vendor marks, four modalities, the four client categories and the theme
 * accent. A component picks one
 * and draws it with `.wm-pill`, `.wm-glow` or `.wm-bar`, so no hex value or
 * palette class ever lands in TSX.
 */
export const TINTS = t.Union([
  t.Literal("anthropic"),
  t.Literal("openai"),
  t.Literal("google"),
  t.Literal("bytedance"),
  t.Literal("deepseek"),
  t.Literal("text"),
  t.Literal("image"),
  t.Literal("video"),
  t.Literal("audio"),
  t.Literal("coding"),
  t.Literal("roleplay"),
  t.Literal("general"),
  t.Literal("cli"),
  t.Literal("accent"),
]);
export type Tint = Static<typeof TINTS>;

// Literal class names so a grep for a token finds every user.
const TINT_CLASS: Record<Tint, string> = {
  anthropic: "wm-tint-anthropic",
  openai: "wm-tint-openai",
  google: "wm-tint-google",
  bytedance: "wm-tint-bytedance",
  deepseek: "wm-tint-deepseek",
  text: "wm-tint-text",
  image: "wm-tint-image",
  video: "wm-tint-video",
  audio: "wm-tint-audio",
  coding: "wm-tint-coding",
  roleplay: "wm-tint-roleplay",
  general: "wm-tint-general",
  cli: "wm-tint-cli",
  accent: "wm-tint-accent",
};

export function tintClass(tint: Tint): string {
  return TINT_CLASS[tint];
}

export type VendorTint = Extract<
  Tint,
  "anthropic" | "openai" | "google" | "bytedance" | "deepseek"
>;

// Vendor names and aliases as the gateway spells them (lowercase,
// alphanumerics only), folded to the vendor that owns the colour.
const VENDOR_TINT: Record<string, VendorTint> = {
  anthropic: "anthropic",
  claude: "anthropic",
  openai: "openai",
  google: "google",
  googleai: "google",
  googlevertex: "google",
  googledeepmind: "google",
  vertex: "google",
  vertexai: "google",
  gemini: "google",
  bytedance: "bytedance",
  bytedanceseed: "bytedance",
  doubao: "bytedance",
  volcengine: "bytedance",
  volcanoengine: "bytedance",
  deepseek: "deepseek",
};

const key = (vendor: string) => vendor.toLowerCase().replace(/[^a-z0-9]/g, "");

/** The vendor colour for a vendor string, else for the model id's owner; null
 *  for a vendor without one of the five colours. */
export function vendorTint(
  vendor: string,
  modelName?: string,
): VendorTint | null {
  const byVendor = VENDOR_TINT[key(vendor)];
  if (byVendor) return byVendor;
  const owner = inferVendorFromName(modelName);
  return owner ? (VENDOR_TINT[key(owner)] ?? null) : null;
}
