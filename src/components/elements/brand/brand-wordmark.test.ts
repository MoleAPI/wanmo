import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  LOGO_INK_RATIO,
  WANMO_WORDMARK_MO,
  WANMO_WORDMARK_VIEWBOX,
  WANMO_WORDMARK_WAN,
} from "./brand";

type Box = { x0: number; y0: number; x1: number; y1: number };

/** Bounding box of each `M ... Z` contour. The wordmark only uses absolute
 *  M / L / Z, so the contour's points ARE its extent. */
function contours(d: string): Box[] {
  return d
    .split("M")
    .filter((c) => c.trim())
    .map((c) => {
      const nums = (c.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
      const xs = nums.filter((_, i) => i % 2 === 0);
      const ys = nums.filter((_, i) => i % 2 === 1);
      return {
        x0: Math.min(...xs),
        y0: Math.min(...ys),
        x1: Math.max(...xs),
        y1: Math.max(...ys),
      };
    });
}

const inside = (inner: Box, outer: Box) =>
  inner.x0 > outer.x0 &&
  inner.x1 < outer.x1 &&
  inner.y0 > outer.y0 &&
  inner.y1 < outer.y1;

describe("v2.4 §9 WAN / MO wordmark split", () => {
  const wan = contours(WANMO_WORDMARK_WAN);
  const mo = contours(WANMO_WORDMARK_MO);

  test("WAN is w, a + counter, n; MO is m, o + counter: all seven contours, none lost", () => {
    expect(wan).toHaveLength(4);
    expect(mo).toHaveLength(3);
    for (const d of [WANMO_WORDMARK_WAN, WANMO_WORDMARK_MO]) {
      expect(d.trim().startsWith("M")).toBe(true);
      expect(d.match(/M/g)?.length).toBe(d.match(/Z/g)?.length);
      expect(d).toMatch(/^[MLZ\d.\s-]+$/);
    }
  });

  test("every counter sits inside an outer contour of the SAME path (even-odd keeps the hole)", () => {
    for (const glyphs of [wan, mo]) {
      const holes = glyphs.filter((b) => glyphs.some((o) => inside(b, o)));
      expect(holes).toHaveLength(1);
    }
  });

  test("WAN is entirely left of MO, in reading order", () => {
    const wanRight = Math.max(...wan.map((b) => b.x1));
    const moLeft = Math.min(...mo.map((b) => b.x0));
    expect(wanRight).toBeLessThan(moLeft);
  });

  test("the viewBox is the tight box of all glyphs, so the svg height IS the ink height", () => {
    const all = [...wan, ...mo];
    const [x, y, w, h] = WANMO_WORDMARK_VIEWBOX.split(" ").map(Number);
    expect(x).toBeCloseTo(Math.min(...all.map((b) => b.x0)), 5);
    expect(y).toBeCloseTo(Math.min(...all.map((b) => b.y0)), 5);
    expect((x ?? 0) + (w ?? 0)).toBeCloseTo(
      Math.max(...all.map((b) => b.x1)),
      5,
    );
    expect((y ?? 0) + (h ?? 0)).toBeCloseTo(
      Math.max(...all.map((b) => b.y1)),
      5,
    );
  });

  test("LOGO_INK_RATIO is the mark's ink extent, centred in its 250 box", () => {
    // mark-blue.svg paths span y 32.55 .. 217.48 (getBBox): 184.93 of 250.
    expect(LOGO_INK_RATIO).toBeCloseTo(0.7397, 4);
    const svg = readFileSync(
      join(import.meta.dir, "../../../../public/images/logo/mark-blue.svg"),
      "utf8",
    );
    expect(svg).toContain('viewBox="0 0 250 250"');
    expect(svg).toContain("M56.49 36.48 A7.22 7.22 0 0 1 62.92 32.55");
    expect((32.55 + 217.48) / 2).toBeCloseTo(125, 1);
  });

  test("MO is brand blue on light and phosphor green on dark, WAN follows the ink", () => {
    const css = readFileSync(
      join(import.meta.dir, "../../../app/globals.css"),
      "utf8",
    );
    expect(css).toMatch(/\.wanmo-wordmark-mo \{\s*fill: #005efa;/);
    expect(css).toMatch(/html\.dark \.wanmo-wordmark-mo \{\s*fill: #00ff88;/);
    expect(css).toMatch(/\.wanmo-brand-wordmark \{\s*color: #031846;/);
    expect(css).toMatch(
      /html\.dark \.wanmo-brand-wordmark \{\s*color: #ffffff;/,
    );
  });

  test("navbar, mobile menu, footer and auth all use the matched lockup", () => {
    const root = join(import.meta.dir, "../../..");
    const navbar = readFileSync(
      join(root, "components/layout/nav/navbar.tsx"),
      "utf8",
    );
    expect(navbar).toContain("<BrandLockup size={28}");
    expect(navbar).toContain('wordmarkClassName="max-[380px]:sr-only"');
    expect(navbar).not.toContain("--wanmo-mark:18px");
    for (const [file, size] of [
      ["components/layout/nav/mobile-nav.tsx", "28"],
      ["components/layout/sidebar/app-sidebar.tsx", "28"],
      ["components/layout/nav/footer.tsx", "32"],
      ["app/[locale]/(auth)/layout.tsx", "36"],
      ["app/[locale]/consent/page.tsx", "36"],
    ] as const) {
      const src = readFileSync(join(root, file), "utf8");
      expect(src).toMatch(new RegExp(`<BrandLockup\\s+size=\\{${size}\\}`));
      expect(src).not.toContain("<CompanyName");
    }
  });
});
