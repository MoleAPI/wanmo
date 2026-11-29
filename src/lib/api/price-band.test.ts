import { describe, expect, it } from "bun:test";
import {
  matchPriceBandPreset,
  presetBand,
  PRICE_BAND_PRESETS,
  priceBandRangeLabel,
  ratioInBand,
  type PriceBandPreset,
  type PriceBandPresetId,
} from "./price-band";

function preset(id: PriceBandPresetId): PriceBandPreset {
  const found = PRICE_BAND_PRESETS.find((p) => p.id === id);
  if (!found) throw new Error(`missing preset ${id}`);
  return found;
}

describe("price band presets", () => {
  it("lists auto first, then the four tiers cheapest to dearest", () => {
    expect(PRICE_BAND_PRESETS.map((p) => p.id)).toEqual([
      "auto",
      "temp",
      "discount",
      "relay",
      "default",
    ]);
  });

  it("writes the documented bands", () => {
    expect(presetBand(preset("auto"))).toEqual({
      min: undefined,
      max: undefined,
      auto: true,
    });
    expect(presetBand(preset("temp"))).toMatchObject({ min: 0.001, max: 0.2 });
    expect(presetBand(preset("discount"))).toMatchObject({
      min: 0.2,
      max: 0.6,
    });
    expect(presetBand(preset("relay"))).toMatchObject({ min: 0.6, max: 0.9 });
    expect(presetBand(preset("default"))).toEqual({
      min: 0.9,
      max: undefined,
      auto: undefined,
    });
  });

  it("clears a previous band and auto flag when spread over an entry", () => {
    const entry = { groups: ["a"], min: 0.2, max: 0.6, auto: undefined };
    expect({ ...entry, ...presetBand(preset("auto")) }).toEqual({
      groups: ["a"],
      min: undefined,
      max: undefined,
      auto: true,
    });
    expect(
      { ...entry, auto: true, ...presetBand(preset("default")) }.auto,
    ).toBeUndefined();
  });

  it("round-trips every preset through the matcher", () => {
    for (const p of PRICE_BAND_PRESETS) {
      expect(matchPriceBandPreset(presetBand(p))).toBe(p.id);
    }
  });

  it("matches nothing for an empty or custom band", () => {
    expect(matchPriceBandPreset({})).toBeNull();
    expect(matchPriceBandPreset({ min: 0.2, max: 0.5 })).toBeNull();
    expect(matchPriceBandPreset({ min: 0.9, max: 4 })).toBeNull();
    expect(matchPriceBandPreset({ max: 0.2 })).toBeNull();
  });

  it("lets the auto flag win over a leftover band", () => {
    expect(matchPriceBandPreset({ min: 0.2, max: 0.6, auto: true })).toBe(
      "auto",
    );
  });

  it("labels ranges compactly", () => {
    expect(PRICE_BAND_PRESETS.map(priceBandRangeLabel)).toEqual([
      "",
      "≤0.2x",
      "0.2–0.6x",
      "0.6–0.9x",
      "≥0.9x",
    ]);
  });

  it("treats bounds as inclusive and absent bounds as open", () => {
    expect(ratioInBand(0.2, 0.001, 0.2)).toBe(true);
    expect(ratioInBand(0.2, 0.2, 0.6)).toBe(true);
    expect(ratioInBand(0, 0.001, 0.2)).toBe(false);
    expect(ratioInBand(3.5, 0.9, undefined)).toBe(true);
    expect(ratioInBand(0.89, 0.9, undefined)).toBe(false);
  });
});
