import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { LOGO_VARIANTS } from "@/components/elements/brand/brand";
import { RAIN_PALETTES } from "@/components/elements/fx/matrix-rain-canvas";

const ROOT = join(import.meta.dir, "../../..");
// Built, not literal, so a repo-wide grep for the retired names stays at zero.
const PALETTE_ATTR = ["data", "wanmo", "palette"].join("-");
const SWITCHER = ["Palette", "Switcher"].join("");
const css = readFileSync(join(ROOT, "src/app/globals.css"), "utf8");

/** The declarations inside the first block whose selector list is exactly `selector`. */
function block(selector: string): string {
  const start = css.indexOf(`${selector} {`);
  expect(start).toBeGreaterThan(-1);
  const open = css.indexOf("{", start);
  return css.slice(open + 1, css.indexOf("}", open));
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(tsx?|css)$/.test(name) && !name.endsWith(".test.ts")
      ? [path]
      : [];
  });
}

describe("one light/dark theme, no palette switcher", () => {
  test("globals.css has no palette attribute blocks", () => {
    expect(css).not.toContain(PALETTE_ATTR);
  });

  test("the switcher and its store are gone from src", () => {
    expect(
      existsSync(join(ROOT, "src/components/toggle/palette-switcher.tsx")),
    ).toBe(false);
    expect(existsSync(join(ROOT, "src/lib/theme/wanmo-palette.ts"))).toBe(
      false,
    );
    for (const file of sourceFiles(join(ROOT, "src"))) {
      const text = readFileSync(file, "utf8");
      expect(text.includes(SWITCHER)).toBe(false);
      expect(text.includes(PALETTE_ATTR)).toBe(false);
      expect(text.includes("wanmoPalette")).toBe(false);
    }
  });

  const light = block(".wanmo-shell,\n.wanmo-matrix-home");
  const dark = block(".dark .wanmo-shell,\n.dark .wanmo-matrix-home");

  test("light shell is Modular Wan blue on a crisp canvas", () => {
    expect(light).toContain("--mx-accent: #005efa;");
    expect(light).toContain("--primary: #005efa;");
    expect(light).toContain("--foreground: #031846;");
    expect(light).toContain("--background: #f7faff;");
    // v2.4 §12: no rain in light mode, the metallic ribbons replace it.
    expect(light).not.toContain("--mx-rain");
  });

  test("dark shell is Matrix phosphor green on obsidian", () => {
    expect(dark).toContain("--mx-accent: #00ff88;");
    expect(dark).toContain("--primary: #00ff88;");
    expect(dark).toContain("--background: #030806;");
    expect(dark).toContain("--card: #050c08;");
    // v2.4 §11: the rain reads at first glance, inside the 0.30-0.36 band.
    expect(dark).toContain("--mx-rain: 0.34;");
    expect(dark).toContain("--mx-phosphor: rgb(0 255 136 / 0.26);");
  });

  test("both shells keep the status and tier tokens", () => {
    for (const shell of [light, dark]) {
      for (const token of [
        "--wm-ok",
        "--wm-ok-bg",
        "--wm-warn",
        "--wm-warn-bg",
        "--wm-down",
        "--wm-down-bg",
        "--wm-tier-relay",
        "--wm-tier-temp",
      ]) {
        expect(shell).toContain(`${token}:`);
      }
    }
  });

  test("app-level accent follows the mode", () => {
    expect(block(":root")).toContain("--primary: #005efa;");
    expect(block(".dark")).toContain("--primary: #00ff88;");
  });

  test("logo: blue mark on light, white mark on dark, never green", () => {
    expect(LOGO_VARIANTS.map((v) => v.src)).toEqual([
      "/images/logo/mark-blue.svg",
      "/images/logo/mark-white.svg",
    ]);
    expect(css).toContain("html:not(.dark) .wanmo-logo-light");
    expect(css).toContain("html.dark .wanmo-logo-dark");
  });

  test("rain is dark only: phosphor green with near-white heads", () => {
    expect(Object.keys(RAIN_PALETTES)).toEqual(["dark"]);
    expect(RAIN_PALETTES.dark.trail).toContain("#00ff88");
    // v2.4 §11: crisp phosphor near-white heads.
    expect(RAIN_PALETTES.dark.head).toBe("#e6fff2");
  });
});
