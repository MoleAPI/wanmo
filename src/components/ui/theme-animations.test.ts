import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { createThemeTransitionCss } from "./theme-animations";

test("theme reveal uses one bounded circle and a stationary old frame", () => {
  const css = createThemeTransitionCss(100, 50, 1440, 900);
  const radius = Math.ceil(Math.hypot(1340, 850));
  expect(css).toContain("clip-path: circle(0px at 100px 50px)");
  expect(css).toContain(`clip-path: circle(${radius}px at 100px 50px)`);
  expect(css).toContain("380ms cubic-bezier(0.22, 1, 0.36, 1)");
  expect(css).toContain("isolation: auto");
  expect(css).toMatch(/::view-transition-old\(root\) \{ animation: none;/);
  for (const removed of [
    "data:image/svg+xml",
    "feGaussianBlur",
    "350vmax",
    "mask-size",
    "scale(",
  ])
    expect(css).not.toContain(removed);
});

test("theme changes respect motion preferences, support and trigger coordinates", () => {
  const result = Bun.spawnSync(
    [
      process.execPath,
      "--eval",
      `
    import {strict as assert} from "node:assert";
    import {parseHTML} from "linkedom";
    import {applyThemeWithTransition} from "./src/components/ui/theme-animations";
    const {window} = parseHTML("<html><head></head><body><button></button></body></html>");
    Object.assign(globalThis, {window, document: window.document, HTMLElement: window.HTMLElement});
    window.innerWidth = 1440; window.innerHeight = 900;
    let reduce = false, transitions = 0, current = "light";
    window.matchMedia = () => ({matches: reduce});
    const setTheme = value => {current = value};
    applyThemeWithTransition("dark", setTheme); assert.equal(current, "dark");
    assert.equal(document.querySelector("style"), null);
    document.startViewTransition = callback => {transitions++; callback(); assert.equal(current, "light")};
    reduce = true; applyThemeWithTransition("light", setTheme); assert.equal(transitions, 0);
    reduce = false;
    const trigger = document.querySelector("button");
    trigger.getBoundingClientRect = () => ({left: 100, top: 20, width: 40, height: 20});
    applyThemeWithTransition("light", setTheme, trigger); assert.equal(transitions, 1);
    assert.ok(document.querySelector("style").textContent.includes("at 120px 30px"));
    applyThemeWithTransition("light", setTheme, {currentTarget: trigger}); assert.equal(transitions, 2);
    applyThemeWithTransition("light", setTheme); assert.equal(transitions, 3);
    assert.ok(document.querySelector("style").textContent.includes("at 1392px 28px"));
    assert.equal(document.querySelectorAll("#theme-transition-styles").length, 1);
  `,
    ],
    { cwd: process.cwd(), env: process.env },
  );
  expect(result.stderr.toString()).toBe("");
  expect(result.exitCode).toBe(0);
});

test("workspace navigation leaves theme transitions alone and uses short composited motion", () => {
  const modes = readFileSync(
    "src/components/layout/sidebar/workspace-modes.tsx",
    "utf8",
  );
  expect(modes).not.toContain("<style>");
  expect(modes).not.toContain("startViewTransition");
  expect(modes).not.toContain("1500");
  expect(modes).toContain("transition-transform duration-200");
  const css = readFileSync("src/app/globals.css", "utf8");
  expect(css).toContain("translateY(4px)");
  expect(css).toContain("160ms cubic-bezier(0.22, 1, 0.36, 1)");
  expect(css).toMatch(/prefers-reduced-motion: reduce[\s\S]*\.workspace-enter/);
});
