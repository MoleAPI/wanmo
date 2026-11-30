import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { LOGO_VARIANTS } from "@/components/elements/brand/brand";
import { RAIN_PALETTES } from "@/components/elements/fx/matrix-rain-canvas";
import { buildShellCss, SHELL_THEMES } from "@/lib/theme/shell-themes";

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

  // v2.5 item 3: core colours, --radius and the backdrop live in the shell
  // registry (shell-themes.ts), emitted by buildShellCss.
  const shellCss = buildShellCss();
  const [lightShell, darkShell] = shellCss.split("}");

  test("light shell is Modular Wan blue on a crisp canvas", () => {
    expect(SHELL_THEMES.light).toMatchObject({
      accent: "#005efa",
      foreground: "#031846",
      background: "#f7faff",
    });
    expect(lightShell).toStartWith(".wanmo-shell,.wanmo-matrix-home{");
    expect(lightShell).toContain("--mx-accent: #005efa;");
    expect(lightShell).toContain("--primary: #005efa;");
    expect(lightShell).toContain("--foreground: #031846;");
    expect(lightShell).toContain("--background: #f7faff;");
    // v2.4 §12: no rain in light mode, the metallic ribbons replace it.
    expect(SHELL_THEMES.light.backdrop.kind).toBe("ribbons");
    expect(lightShell).toContain("--mx-rain-display: none;");
    expect(lightShell).toContain("--mx-ribbons-display: block;");
  });

  test("dark shell is Matrix phosphor green on obsidian", () => {
    expect(darkShell).toStartWith(
      ".dark .wanmo-shell,.dark .wanmo-matrix-home{",
    );
    expect(darkShell).toContain("--mx-accent: #00ff88;");
    expect(darkShell).toContain("--primary: #00ff88;");
    expect(darkShell).toContain("--background: #030806;");
    expect(dark).toContain("--card: #050c08;");
    // v2.4 §11: the rain reads at first glance, inside the 0.30-0.36 band.
    expect(SHELL_THEMES.dark.backdrop).toEqual({ kind: "rain", opacity: 0.34 });
    expect(darkShell).toContain("--mx-rain: 0.34;");
    expect(darkShell).toContain("--mx-ribbons-display: none;");
    expect(dark).toContain("--mx-phosphor: rgb(0 255 136 / 0.26);");
  });

  test("globals.css never redeclares a registry-owned variable", () => {
    for (const shell of [light, dark])
      for (const owned of [
        "--radius:",
        "--background:",
        "--foreground:",
        "--primary:",
        "--primary-foreground:",
        "--mx-accent:",
        "--mx-rain:",
        "--mx-rain-display:",
        "--mx-ribbons-display:",
      ])
        expect(shell).not.toContain(owned);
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

describe("v2.5 item 3: declarative shell registry", () => {
  test("every mode is fully described in one place", () => {
    expect(Object.keys(SHELL_THEMES).sort()).toEqual(["dark", "light"]);
    for (const mode of Object.values(SHELL_THEMES)) {
      expect(mode.radius).toMatch(/^\d+(px|rem)$/);
      for (const colour of [
        mode.background,
        mode.foreground,
        mode.accent,
        mode.accentForeground,
      ])
        expect(colour).toMatch(/^#[0-9a-f]{6}$/);
      expect(["ribbons", "rain", "none"]).toContain(mode.backdrop.kind);
    }
  });

  test("the root layout emits the registry once, before the user theme", () => {
    const layout = readFileSync(
      join(ROOT, "src/app/[locale]/layout.tsx"),
      "utf8",
    );
    expect(layout).toContain("const SHELL_THEME_CSS = buildShellCss();");
    expect(layout).toContain('id="shell-theme"');
    expect(layout.indexOf('id="shell-theme"')).toBeLessThan(
      layout.indexOf('id="user-theme"'),
    );
    // Deterministic: the same string on every call, so SSR and hydration agree.
    expect(buildShellCss()).toBe(buildShellCss());
    expect(buildShellCss()).not.toMatch(/[<>@]|url\(/);
  });

  test("globals.css reads the backdrop switches instead of hard-coding a mode", () => {
    expect(css).toContain("display: var(--mx-rain-display, none);");
    expect(css).toContain("display: var(--mx-ribbons-display, none);");
    expect(css).toContain("var(--mx-ribbons-drift-front, 22s)");
    expect(css).toContain("var(--mx-ribbons-sheen, 18s)");
  });
});
