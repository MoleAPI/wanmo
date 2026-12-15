import { describe, expect, test } from "bun:test";
import {
  STAT_STEPS,
  statNumberClass,
  statStep,
  type StatTier,
} from "./stats-size";

/**
 * Spec v2.5 item 1: the live card's numbers never overflow or truncate, up to
 * trillion scale, at 375, 1024 and 1280 (plus the single-column sm range).
 *
 * Widths are the card's real content boxes from hero-section.tsx and
 * stats-panel.tsx: the hero container (max-w-[1200px], px-5 / lg:px-10), the
 * 7fr/5fr grid with lg:gap-16, the 1px panel border, and the cell padding
 * (primary px-5 / sm:px-6, secondary px-5 in a grid-cols-2 gap-px row).
 *
 * Glyphs are measured conservatively: 0.62em per tabular digit, 0.32em per
 * group separator (Space Grotesk bold runs narrower, and tracking-tight on the
 * headline narrows it further).
 */
const DIGIT_EM = 0.62;
const SEPARATOR_EM = 0.32;

type Breakpoint = "base" | "sm" | "lg";

function column(viewport: number): { width: number; bp: Breakpoint } {
  if (viewport >= 1024) {
    const container = Math.min(viewport, 1200) - 80;
    return { width: ((container - 64) * 5) / 12, bp: "lg" };
  }
  return { width: viewport - 40, bp: viewport >= 640 ? "sm" : "base" };
}

function available(viewport: number, tier: StatTier) {
  const { width, bp } = column(viewport);
  const inner = width - 2;
  if (tier === "primary") return { bp, px: inner - (bp === "base" ? 40 : 48) };
  return { bp, px: (inner - 1) / 2 - 40 };
}

/** Worst case for a length: en-style grouping, the most digits it can hold. */
function worstCase(length: number): { digits: number; separators: number } {
  const separators = Math.floor((length - 1) / 4);
  return { digits: length - separators, separators };
}

function renderedWidth(formattedLength: number, fontPx: number): number {
  const { digits, separators } = worstCase(formattedLength);
  return (digits * DIGIT_EM + separators * SEPARATOR_EM) * fontPx;
}

const VIEWPORTS = [375, 640, 768, 1024, 1280, 1440];

describe("v2.5 item 1: stat number steps", () => {
  test("spec figures pick the safe step", () => {
    // 17 chars: Tokens served drops to the smallest headline step.
    expect(statStep("2,133,666,907,763", "primary").className).toBe(
      "text-xl sm:text-2xl lg:text-3xl",
    );
    expect(statStep("40,787,109", "primary").className).toBe(
      "text-3xl sm:text-4xl lg:text-5xl",
    );
    expect(statStep("4,837,314", "primary").className).toBe(
      "text-3xl sm:text-4xl lg:text-5xl",
    );
    expect(statStep("4,837,314", "secondary").className).toBe(
      "text-xl sm:text-2xl",
    );
    expect(statStep("40,787,109", "secondary").className).toBe(
      "text-lg sm:text-xl",
    );
    expect(statStep("2,133,666,907,763", "secondary").className).toBe(
      "text-xs sm:text-sm lg:text-xs",
    );
  });

  test("steps only ever shrink as the string grows", () => {
    for (const tier of ["primary", "secondary"] as const) {
      const steps = STAT_STEPS[tier];
      expect(steps.at(-1)?.maxChars).toBe(Infinity);
      for (let i = 1; i < steps.length; i++) {
        expect(steps[i].maxChars).toBeGreaterThan(steps[i - 1].maxChars);
        for (const bp of ["base", "sm", "lg"] as const)
          expect(steps[i].px[bp]).toBeLessThan(steps[i - 1].px[bp]);
      }
    }
  });

  test("classes never truncate, wrap or use arbitrary sizes (charter R1)", () => {
    for (const value of ["0", "4,837,314", "2,133,666,907,763"]) {
      for (const tier of ["primary", "secondary"] as const) {
        const cls = statNumberClass(value, tier);
        expect(cls).toContain("whitespace-nowrap");
        expect(cls).toContain("tabular-nums");
        expect(cls).toContain("min-w-0");
        expect(cls).toContain("max-w-full");
        expect(cls).not.toContain("truncate");
        expect(cls).not.toMatch(/text-\[/);
      }
    }
  });

  test("each step's px mirrors its Tailwind classes", () => {
    const size: Record<string, number> = {
      xs: 12,
      sm: 14,
      base: 16,
      lg: 18,
      xl: 20,
      "2xl": 24,
      "3xl": 30,
      "4xl": 36,
      "5xl": 48,
    };
    for (const tier of ["primary", "secondary"] as const)
      for (const step of STAT_STEPS[tier]) {
        const at: Record<Breakpoint, number> = { base: 0, sm: 0, lg: 0 };
        for (const token of step.className.split(" ")) {
          const [prefix, name] = token.includes(":")
            ? token.split(":")
            : ["base", token];
          const px = size[name.replace(/^text-/, "")];
          expect(px).toBeDefined();
          at[prefix as Breakpoint] = px;
        }
        at.sm ||= at.base;
        at.lg ||= at.sm;
        expect(at).toEqual(step.px);
      }
  });

  test("the widest string of every step fits at 375, 640, 768, 1024, 1280 and 1440", () => {
    for (const tier of ["primary", "secondary"] as const) {
      const steps = STAT_STEPS[tier];
      // Every finite cap, then past it: the headline holds quadrillions
      // (19 chars, en grouping), the half-width cells trillions (17).
      const lengths = [
        ...steps.filter((s) => s.maxChars !== Infinity).map((s) => s.maxChars),
        ...(tier === "primary" ? [19, 21] : [17]),
      ];
      for (const length of lengths) {
        const step = statStep("9".repeat(length), tier);
        for (const viewport of VIEWPORTS) {
          const room = available(viewport, tier);
          const width = renderedWidth(length, step.px[room.bp]);
          if (width > room.px)
            throw new Error(
              `${tier} ${length} chars at ${viewport}px: ${width.toFixed(1)}px > ${room.px.toFixed(1)}px`,
            );
        }
      }
    }
  });

  test("locale formatting of the spec figures stays inside the card", () => {
    for (const locale of ["en", "de", "fr", "hi", "zh-CN", "ar"]) {
      for (const n of [2_133_666_907_763, 40_787_109, 4_837_314]) {
        const formatted = n.toLocaleString(locale);
        for (const tier of ["primary", "secondary"] as const) {
          const step = statStep(formatted, tier);
          for (const viewport of [375, 1024, 1280]) {
            const room = available(viewport, tier);
            expect(
              renderedWidth([...formatted].length, step.px[room.bp]),
            ).toBeLessThanOrEqual(room.px);
          }
        }
      }
    }
  });
});
