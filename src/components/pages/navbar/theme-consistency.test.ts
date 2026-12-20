import { describe, expect, test } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SHELL_THEMES } from "@/lib/theme/shell-themes";
import { RankBar } from "./model-tester/shared/rank-bar";

type Color = [number, number, number, number];
const css = readFileSync("src/app/globals.css", "utf8");
const root = "src/components/pages/navbar";

function color(value: string): Color {
  if (value.startsWith("#")) {
    return [1, 3, 5]
      .map((i) => parseInt(value.slice(i, i + 2), 16) / 255)
      .concat(1) as Color;
  }
  const [rgb, alpha = "1"] = value.slice(4, -1).split("/");
  return [
    ...rgb
      .trim()
      .split(/\s+/)
      .map((v) => Number(v) / 255),
    Number(alpha),
  ] as Color;
}

function over(top: Color, bottom: Color, opacity = 1): Color {
  const alpha = top[3] * opacity;
  return [0, 1, 2]
    .map((i) => top[i] * alpha + bottom[i] * (1 - alpha))
    .concat(1) as Color;
}

function contrast(a: Color, b: Color) {
  const luminance = (c: Color) =>
    c
      .slice(0, 3)
      .reduce(
        (sum, v, i) =>
          sum +
          [0.2126, 0.7152, 0.0722][i] *
            (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4),
        0,
      );
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

function sources(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    return entry.isDirectory()
      ? sources(path)
      : /\.tsx$/.test(path)
        ? [path]
        : [];
  });
}

describe("public model and status theme consistency", () => {
  test("contrast calculation uses WCAG relative luminance and alpha compositing", () => {
    expect(contrast(color("#ffffff"), color("#000000"))).toBe(21);
    expect(over(color("rgb(255 255 255 / 0.5)"), color("#000000"))).toEqual([
      0.5, 0.5, 0.5, 1,
    ]);
  });

  for (const mode of ["light", "dark"] as const) {
    test(`${mode} text meets AA on the actual shell, card, hover and badge surfaces`, () => {
      const selector =
        mode === "light"
          ? ".wanmo-matrix-home {"
          : ".dark .wanmo-matrix-home {";
      const block = css.slice(css.indexOf(selector)).split("}")[0];
      const tokens = Object.fromEntries(
        [...block.matchAll(/--([\w-]+):\s*([^;]+);/g)]
          .filter((m) => /^(#|rgb\()/.test(m[2]))
          .map((m) => [m[1], color(m[2])]),
      );
      const background = color(SHELL_THEMES[mode].background);
      const card = over(tokens.card, background);
      const muted = over(tokens.muted, card, 0.5);
      for (const key of ["wm-vendor-anthropic", "wm-mod-audio"]) {
        const ink = tokens[key];
        expect(contrast(ink, over(ink, card, 0.1))).toBeGreaterThanOrEqual(4.5);
      }
      expect(
        contrast(tokens["accent-foreground"], over(tokens.accent, card)),
      ).toBeGreaterThanOrEqual(4.5);
      const savings = tokens["wm-receipt-saved"];
      expect(
        contrast(savings, over(savings, tokens["wm-paper"], 0.12)),
      ).toBeGreaterThanOrEqual(4.5);
      const surfaces = [
        background,
        card,
        over(tokens.card, background, 0.5),
        muted,
        over(tokens.muted, card, 0.4),
        tokens["wm-bg-elevated"],
      ];
      for (const surface of surfaces) {
        for (const ink of [
          color(SHELL_THEMES[mode].foreground),
          tokens["muted-foreground"],
          tokens["wm-text-secondary"],
          tokens["wm-ok"],
          tokens["wm-warn"],
          tokens["wm-down"],
        ]) {
          expect(contrast(ink, surface)).toBeGreaterThanOrEqual(4.5);
        }
      }
      for (const status of ["ok", "warn", "down"]) {
        // Full-strength badges sit on cards; transcript highlights and history badges also sit on muted/shell surfaces.
        expect(
          contrast(
            tokens[`wm-${status}`],
            over(tokens[`wm-${status}-bg`], card),
          ),
        ).toBeGreaterThanOrEqual(4.5);
        for (const surface of [background, muted]) {
          expect(
            contrast(
              tokens[`wm-${status}`],
              over(tokens[`wm-${status}-bg`], surface, 0.5),
            ),
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
    });
  }

  test("vendor colours are confined to chart series, with no model glow", () => {
    const paths = [
      ...sources(join(root, "models")),
      ...sources(join(root, "vendor-gallery")),
    ];
    for (const path of paths) {
      const source = readFileSync(path, "utf8");
      expect(source).not.toMatch(
        /getVendorTheme|(?:simTheme|theme)\.(?:text|bg|border|primary|tagBg|tagBorder)|radial-gradient/,
      );
    }
    expect(
      readFileSync(join(root, "rankings/market-share-section.tsx"), "utf8"),
    ).toContain("theme.primary");
  });

  test("public status surfaces use theme tokens instead of named status colours", () => {
    for (const folder of ["status", "rankings", "model-tester"]) {
      for (const path of sources(join(root, folder))) {
        expect(readFileSync(path, "utf8")).not.toMatch(
          /(?:text|bg|border|stroke)-(?:emerald|amber|red|rose|green|orange|yellow)-\d+|radial-gradient|text-destructive|stroke-destructive/,
        );
      }
    }
    const live = readFileSync(join(root, "status/status-page.tsx"), "utf8");
    expect(live).toContain("border-border bg-card");
  });

  test("ranking thresholds retain their meaning with adaptive colours", () => {
    for (const [pct, token] of [
      [75, "ok"],
      [74, "warn"],
      [40, "warn"],
      [39, "down"],
    ] as const) {
      expect(renderToStaticMarkup(createElement(RankBar, { pct }))).toContain(
        `color:var(--wm-${token})`,
      );
    }
    const lowSample = renderToStaticMarkup(
      createElement(RankBar, { pct: 95, lowN: true }),
    );
    expect(lowSample).toContain("var(--muted-foreground)");
    expect(lowSample).not.toContain("var(--wm-ok)");
  });
});
