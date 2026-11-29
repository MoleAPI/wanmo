import { describe, expect, it } from "bun:test";
import {
  bandFromSlider,
  bandMatchStatus,
  bandNeedsPremiumTrack,
  clampToListPrice,
  DISCOUNT_DEFAULT_CAP,
  discountReadout,
  formatRatio,
  lanesInBand,
  ratioInBand,
  ratioToDiscountPct,
  ratioToZhe,
  snapRatio,
  toggleDiscountLimit,
  toggleRangeMode,
} from "./discount-rate";

describe("ratio conversions", () => {
  it("ratio -> % off, negative above list price", () => {
    expect(ratioToDiscountPct(0.65)).toBe(35);
    expect(ratioToDiscountPct(0.3)).toBe(70);
    expect(ratioToDiscountPct(0.1)).toBe(90);
    expect(ratioToDiscountPct(1)).toBe(0);
    expect(ratioToDiscountPct(1.2)).toBe(-20);
  });

  it("ratio -> Chinese 折 without trailing zeros", () => {
    expect(ratioToZhe(0.65)).toBe("6.5");
    expect(ratioToZhe(0.2)).toBe("2");
    expect(ratioToZhe(0.85)).toBe("8.5");
    expect(ratioToZhe(0.1)).toBe("1");
    expect(ratioToZhe(0.227)).toBe("2.27");
  });

  it("formats ratios with two decimals, three for typed legacy values", () => {
    expect(formatRatio(0.65)).toBe("0.65");
    expect(formatRatio(0.2)).toBe("0.20");
    expect(formatRatio(1)).toBe("1.00");
    expect(formatRatio(0.227)).toBe("0.227");
    expect(formatRatio(0.001)).toBe("0.001");
  });

  it("snaps to the 0.05 grid without float residue", () => {
    expect(snapRatio(0.30000000000000004)).toBe(0.3);
    expect(snapRatio(0.649)).toBe(0.65);
    expect(snapRatio(0.12)).toBe(0.1);
  });
});

describe("discountReadout", () => {
  it("returns null when the key has no limit", () => {
    expect(discountReadout({})).toBeNull();
  });

  it("single cap: at least 35% off, 6.5 折, <= 0.65x", () => {
    expect(discountReadout({ max: 0.65 })).toEqual({
      key: "TOKEN.FORM.DISCOUNT.CAP",
      values: { max: "0.65", pct: 35, zhe: "6.5", mult: "0.65" },
    });
  });

  it("range: 15% - 80% off, 2 折 - 8.5 折 (0.20x - 0.85x)", () => {
    expect(discountReadout({ min: 0.2, max: 0.85 })).toEqual({
      key: "TOKEN.FORM.DISCOUNT.RANGE",
      values: {
        min: "0.20",
        max: "0.85",
        minZhe: "2",
        maxZhe: "8.5",
        lowPct: 15,
        highPct: 80,
      },
    });
  });

  it("cap at list price and above it get their own wording", () => {
    expect(discountReadout({ max: 1 })?.key).toBe(
      "TOKEN.FORM.DISCOUNT.CAP_LIST",
    );
    const premium = discountReadout({ max: 1.2 });
    expect(premium?.key).toBe("TOKEN.FORM.DISCOUNT.CAP_PREMIUM");
    expect(premium?.values.pct).toBe(20);
    expect(premium?.values.mult).toBe("1.2");
    expect(discountReadout({ min: 0.5, max: 2 })?.key).toBe(
      "TOKEN.FORM.DISCOUNT.RANGE_RATIO",
    );
  });

  it("reads legacy preset bands without rewriting them", () => {
    // Old "temp" preset: the 0.001 floor only excluded free lanes.
    expect(discountReadout({ min: 0.001, max: 0.2 })?.key).toBe(
      "TOKEN.FORM.DISCOUNT.CAP",
    );
    // Old "discount" preset.
    expect(discountReadout({ min: 0.2, max: 0.6 })?.key).toBe(
      "TOKEN.FORM.DISCOUNT.RANGE",
    );
    // Old "default" preset: a floor with no ceiling.
    expect(discountReadout({ min: 0.9 })).toEqual({
      key: "TOKEN.FORM.DISCOUNT.FLOOR",
      values: { min: "0.90", minZhe: "9" },
    });
  });
});

describe("slider writes (TokenPinEntry min / max)", () => {
  it("off clears both bounds: unlimited, automatic routing", () => {
    expect(toggleDiscountLimit({ min: 0.2, max: 0.6 }, false)).toEqual({
      min: undefined,
      max: undefined,
    });
  });

  it("on starts at the default cap, or keeps a loaded band", () => {
    expect(toggleDiscountLimit({}, true)).toEqual({
      min: undefined,
      max: DISCOUNT_DEFAULT_CAP,
    });
    expect(toggleDiscountLimit({ min: 0.2, max: 0.6 }, true)).toEqual({
      min: 0.2,
      max: 0.6,
    });
  });

  it("single-cap mode writes max only and keeps an existing min under it", () => {
    expect(bandFromSlider({}, [0.449], false)).toEqual({
      min: undefined,
      max: 0.45,
    });
    expect(bandFromSlider({ min: 0.001, max: 0.2 }, [0.5], false)).toEqual({
      min: 0.001,
      max: 0.5,
    });
    expect(bandFromSlider({ min: 0.4, max: 0.6 }, [0.3], false)).toEqual({
      min: undefined,
      max: 0.3,
    });
  });

  it("range mode writes an ordered [min, max] pair", () => {
    expect(bandFromSlider({}, [0.85, 0.2], true)).toEqual({
      min: 0.2,
      max: 0.85,
    });
  });

  it("range toggle drops or seeds the floor", () => {
    expect(toggleRangeMode({ min: 0.2, max: 0.8 }, false)).toEqual({
      min: undefined,
      max: 0.8,
    });
    expect(toggleRangeMode({ max: 0.8 }, true)).toEqual({ min: 0.4, max: 0.8 });
    expect(toggleRangeMode({ max: 0.1 }, true)).toEqual({ min: 0.1, max: 0.1 });
  });

  it("premium track follows the stored band and clamps when switched off", () => {
    expect(bandNeedsPremiumTrack({ max: 0.65 })).toBe(false);
    expect(bandNeedsPremiumTrack({ max: 1.5 })).toBe(true);
    expect(bandNeedsPremiumTrack({ min: 1.2 })).toBe(true);
    expect(clampToListPrice({ min: 0.5, max: 3 })).toEqual({
      min: 0.5,
      max: 1,
    });
  });
});

describe("live lane matching", () => {
  const lanes = [
    { ratio: 0.15, online: true },
    { ratio: 0.5, online: true },
    { ratio: 0.5, online: false },
    { ratio: 0.9, online: true },
    { ratio: null, online: true },
  ];

  it("is inclusive at both ends, an absent bound is open", () => {
    expect(ratioInBand(0.6, 0.2, 0.6)).toBe(true);
    expect(ratioInBand(0.2, 0.2, 0.6)).toBe(true);
    expect(ratioInBand(0.61, undefined, 0.6)).toBe(false);
    expect(ratioInBand(3, 0.9, undefined)).toBe(true);
  });

  it("counts online lanes with a known ratio inside the band", () => {
    expect(lanesInBand(lanes, { max: 0.5 })).toHaveLength(2);
    expect(lanesInBand(lanes, { min: 0.2, max: 1 })).toHaveLength(2);
    expect(lanesInBand(lanes, {})).toHaveLength(0);
  });

  it("flags a limit that leaves no online lane", () => {
    expect(bandMatchStatus(lanes, {})).toBeNull();
    expect(bandMatchStatus(lanes, { max: 0.65 })).toEqual({
      count: 2,
      blocked: false,
    });
    expect(bandMatchStatus(lanes, { max: 0.1 })).toEqual({
      count: 0,
      blocked: true,
    });
  });
});
