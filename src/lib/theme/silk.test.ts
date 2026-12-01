import { expect, test } from "bun:test";
import { SILK_PALETTES, silkRunMode } from "./silk";
test("both silk palettes stay above the lightness floor", () => {
  for (const palette of Object.values(SILK_PALETTES))
    for (const hex of palette) {
      const c = hex
        .slice(1)
        .match(/../g)!
        .map((v) => parseInt(v, 16) / 255);
      expect((Math.max(...c) + Math.min(...c)) / 2).toBeGreaterThanOrEqual(
        0.65,
      );
    }
});
test("silk stays static for reduced motion and pauses offscreen or in background", () => {
  expect(silkRunMode("light", true, true, false)).toBe("static");
  expect(silkRunMode("light", false, false, false)).toBe("paused");
  expect(silkRunMode("light", false, true, true)).toBe("paused");
  expect(silkRunMode("light", false, true, false)).toBe("animated");
});
test("dark and unresolved themes never run silk", () => {
  expect(silkRunMode("dark", false, true, false)).toBe("paused");
  expect(silkRunMode(undefined, false, true, false)).toBe("paused");
});
