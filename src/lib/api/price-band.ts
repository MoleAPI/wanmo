import { t, type Static } from "elysia";
import { msg, type TranslationKey } from "@/lib/config/constants";

export const priceBandPresetId = t.Union([
  t.Literal("auto"),
  t.Literal("temp"),
  t.Literal("discount"),
  t.Literal("relay"),
  t.Literal("default"),
]);
export type PriceBandPresetId = Static<typeof priceBandPresetId>;

export type PriceBand = { min?: number; max?: number; auto?: boolean };

export type PriceBandPreset = {
  id: PriceBandPresetId;
  min?: number;
  max?: number;
};

/**
 * One-click routing bands, in ratio units (1 = official price). `auto` carries
 * no band. Neighbours share their edge on purpose: the band is inclusive at
 * both ends, so a lane priced exactly on an edge is offered by both presets
 * rather than by neither. `temp` starts at 0.001 so free (0x) lanes stay out.
 */
export const PRICE_BAND_PRESETS: readonly PriceBandPreset[] = [
  { id: "auto" },
  { id: "temp", min: 0.001, max: 0.2 },
  { id: "discount", min: 0.2, max: 0.6 },
  { id: "relay", min: 0.6, max: 0.9 },
  { id: "default", min: 0.9 },
];

/** Short label per preset, shared by the key editor and /pricing. */
export const PRICE_BAND_PRESET_LABEL_KEYS: Record<
  PriceBandPresetId,
  TranslationKey
> = {
  auto: msg("TOKEN.FORM.BAND_PRESET.AUTO"),
  temp: msg("TOKEN.FORM.BAND_PRESET.TEMP"),
  discount: msg("TOKEN.FORM.BAND_PRESET.DISCOUNT"),
  relay: msg("TOKEN.FORM.BAND_PRESET.RELAY"),
  default: msg("TOKEN.FORM.BAND_PRESET.DEFAULT"),
};

/** What a preset writes into a pin entry. Always sets all three fields. */
export function presetBand(preset: PriceBandPreset): {
  min: number | undefined;
  max: number | undefined;
  auto: true | undefined;
} {
  if (preset.id === "auto")
    return { min: undefined, max: undefined, auto: true };
  return { min: preset.min, max: preset.max, auto: undefined };
}

/** The preset the stored band is exactly on, or null for a custom band. */
export function matchPriceBandPreset(
  band: PriceBand,
): PriceBandPresetId | null {
  if (band.auto === true) return "auto";
  if (band.min === undefined && band.max === undefined) return null;
  const hit = PRICE_BAND_PRESETS.find(
    (p) => p.id !== "auto" && p.min === band.min && p.max === band.max,
  );
  return hit ? hit.id : null;
}

/** Compact range readout, e.g. "≤0.2x", "0.2–0.6x", "≥0.9x". */
export function priceBandRangeLabel(preset: PriceBandPreset): string {
  if (preset.id === "auto") return "";
  if (preset.max === undefined) return `≥${preset.min ?? 0}x`;
  // The 0.001 floor only excludes free lanes, so it reads as "up to".
  if (preset.min === undefined || preset.min < 0.01) return `≤${preset.max}x`;
  return `${preset.min}–${preset.max}x`;
}

/** Inclusive at both ends, an absent bound is open. */
export function ratioInBand(
  ratio: number,
  min: number | undefined,
  max: number | undefined,
): boolean {
  return (
    (min === undefined || ratio >= min) && (max === undefined || ratio <= max)
  );
}
