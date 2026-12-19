import { msg, type TranslationKey } from "@/lib/config/constants";

/**
 * Per-key discount-rate limit, stored on a pin entry as the gateway's existing
 * `min` / `max` ratio bounds (1 = official list price, 0.65 = 35% off). The
 * slider is only a view: the stored value is always the ratio, never a slider
 * position, so keys saved by the old price-band presets (0.2, 0.6, 0.9, 0.001,
 * typed values like 0.227) load and keep routing unchanged.
 */

/** Default track: 90% off (1 折) to official list price. */
export const DISCOUNT_TRACK_MIN = 0.1;
export const DISCOUNT_TRACK_MAX = 1;
/** Extended track when lanes above list price are allowed. Old keys reached 4x. */
export const DISCOUNT_PREMIUM_MAX = 4;
export const DISCOUNT_STEP = 0.05;
/** Where the cap lands when the limit is first switched on. */
export const DISCOUNT_DEFAULT_CAP = 0.65;

export type RatioBand = { min?: number; max?: number };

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

export function hasDiscountLimit(band: RatioBand): boolean {
  return band.min !== undefined || band.max !== undefined;
}

/** True when the band reaches above list price, so the extended track shows. */
export function bandNeedsPremiumTrack(band: RatioBand): boolean {
  return (
    (band.max ?? 0) > DISCOUNT_TRACK_MAX || (band.min ?? 0) > DISCOUNT_TRACK_MAX
  );
}

/** Snap a slider value to the 0.05 grid without float residue (0.30000004). */
export function snapRatio(ratio: number): number {
  return Number((Math.round(ratio / DISCOUNT_STEP) * DISCOUNT_STEP).toFixed(2));
}

/** 0.65 -> 35. Negative above list price (1.2 -> -20). */
export function ratioToDiscountPct(ratio: number): number {
  return Math.round((1 - ratio) * 100);
}

/** Chinese 折 reading: 0.65 -> "6.5", 0.2 -> "2", 0.855 -> "8.55". */
export function ratioToZhe(ratio: number): string {
  return String(Number((ratio * 10).toFixed(2)));
}

/** At least two decimals, up to three for typed legacy values: 0.65x, 0.227x. */
export function formatRatio(ratio: number): string {
  const three = ratio.toFixed(3);
  return three.endsWith("0") ? ratio.toFixed(2) : three;
}

export type DiscountReadout = {
  key: TranslationKey;
  values: Record<string, string | number>;
};

/**
 * The localized one-line readout for a stored band. Every message gets the same
 * value set, so a locale can phrase it as % off (en) or as 折 (zh) freely.
 * Returns null when the key has no limit at all.
 */
export function discountReadout(band: RatioBand): DiscountReadout | null {
  const { min, max } = band;
  if (min === undefined && max === undefined) return null;
  if (min !== undefined && max === undefined) {
    return {
      key: msg("TOKEN.FORM.DISCOUNT.FLOOR"),
      values: { min: formatRatio(min), minZhe: ratioToZhe(min) },
    };
  }
  const hi = max as number;
  // The old presets' 0.001 floor only kept free (0x) lanes out: still a cap.
  if (min === undefined || min < 0.01) {
    const values = {
      max: formatRatio(hi),
      pct: Math.abs(ratioToDiscountPct(hi)),
      zhe: ratioToZhe(hi),
      mult: String(Number(hi.toFixed(2))),
    };
    if (hi < DISCOUNT_TRACK_MAX)
      return { key: msg("TOKEN.FORM.DISCOUNT.CAP"), values };
    if (hi === DISCOUNT_TRACK_MAX)
      return { key: msg("TOKEN.FORM.DISCOUNT.CAP_LIST"), values };
    return { key: msg("TOKEN.FORM.DISCOUNT.CAP_PREMIUM"), values };
  }
  const values = {
    min: formatRatio(min),
    max: formatRatio(hi),
    minZhe: ratioToZhe(min),
    maxZhe: ratioToZhe(hi),
    // The cheaper bound is the deeper discount.
    lowPct: ratioToDiscountPct(hi),
    highPct: ratioToDiscountPct(min),
  };
  if (hi <= DISCOUNT_TRACK_MAX)
    return { key: msg("TOKEN.FORM.DISCOUNT.RANGE"), values };
  return { key: msg("TOKEN.FORM.DISCOUNT.RANGE_RATIO"), values };
}

/**
 * What switching the limit on or off writes. On keeps a loaded band (an old
 * key's min survives), else starts at the default cap. Off clears both bounds:
 * unlimited, the router picks the best lane.
 */
export function toggleDiscountLimit(band: RatioBand, on: boolean): RatioBand {
  if (!on) return { min: undefined, max: undefined };
  if (hasDiscountLimit(band)) return { min: band.min, max: band.max };
  return { min: undefined, max: DISCOUNT_DEFAULT_CAP };
}

/**
 * A slider move. Single-cap mode writes only `max` and keeps any `min` the key
 * already had; range mode writes both, ordered so min never exceeds max.
 */
export function bandFromSlider(
  band: RatioBand,
  values: readonly number[],
  range: boolean,
): RatioBand {
  if (range && values.length >= 2) {
    const lo = snapRatio(Math.min(values[0], values[1]));
    const hi = snapRatio(Math.max(values[0], values[1]));
    return { min: lo, max: hi };
  }
  const cap = snapRatio(values[values.length - 1] ?? DISCOUNT_DEFAULT_CAP);
  const min = band.min !== undefined && band.min <= cap ? band.min : undefined;
  return { min, max: cap };
}

/** Switching range mode off drops the floor; on seeds one a notch under the cap. */
export function toggleRangeMode(band: RatioBand, range: boolean): RatioBand {
  const max = band.max ?? DISCOUNT_DEFAULT_CAP;
  if (!range) return { min: undefined, max };
  if (band.min !== undefined) return { min: band.min, max };
  return { min: Math.max(DISCOUNT_TRACK_MIN, snapRatio(max / 2)), max };
}

/** Switching premium off clamps a band that reached above list price. */
export function clampToListPrice(band: RatioBand): RatioBand {
  const clamp = (v: number | undefined) =>
    v === undefined ? undefined : Math.min(v, DISCOUNT_TRACK_MAX);
  return { min: clamp(band.min), max: clamp(band.max) };
}

export type LaneOption = { ratio: number | null; online: boolean };

/** Online lanes with a known ratio inside the band. Empty with no band. */
export function lanesInBand<T extends LaneOption>(
  options: readonly T[],
  band: RatioBand,
): T[] {
  if (!hasDiscountLimit(band)) return [];
  return options.filter(
    (o) =>
      o.ratio != null && o.online && ratioInBand(o.ratio, band.min, band.max),
  );
}

/**
 * Live feedback under the slider. `blocked` means the limit leaves no online
 * lane, so the key would fail for this model: shown as a warning before save.
 */
export function bandMatchStatus(
  options: readonly LaneOption[],
  band: RatioBand,
): { count: number; blocked: boolean } | null {
  if (!hasDiscountLimit(band)) return null;
  const count = lanesInBand(options, band).length;
  return { count, blocked: count === 0 };
}
