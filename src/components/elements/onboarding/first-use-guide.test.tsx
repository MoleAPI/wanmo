import { expect, test } from "bun:test";
import { IntlMessageFormat } from "intl-messageformat";
import { readdirSync, readFileSync } from "node:fs";

test("spotlight waits for hydration, follows targets and persists only dismissed surfaces", () => {
  const result = Bun.spawnSync(
    [
      process.execPath,
      "--eval",
      `
    import { mock } from "bun:test";
    import { strict as assert } from "node:assert";
    import React, { act } from "react";
    import { createRoot } from "react-dom/client";
    import { renderToString } from "react-dom/server";
    import { parseHTML } from "linkedom";
    const { window } = parseHTML("<html><body><div id='root'></div></body></html>");
    let raw = "broken", blocked = false, frames = new Map(), serial = 0, hydrated = false, scrolled = 0;
    Object.assign(window, { innerWidth: 1440, innerHeight: 900, getComputedStyle: el => el.style, matchMedia: () => ({matches: false}) });
    Object.assign(globalThis, { window, document: window.document, HTMLElement: window.HTMLElement, IS_REACT_ACT_ENVIRONMENT: true,
      localStorage: {getItem() {if(blocked) throw Error(); return raw}, setItem(key, value) {if(blocked) throw Error(); raw = value}},
      requestAnimationFrame: cb => {frames.set(++serial, cb); return serial}, cancelAnimationFrame: id => frames.delete(id),
      ResizeObserver: class {observe() {} unobserve() {} disconnect() {}}
    });
    mock.module("next-intl", () => ({useTranslations: () => key => key}));
    mock.module("@/hooks/ui/use-hydrated", () => ({useHydrated: () => hydrated}));
    mock.module("@/i18n/navigation", () => ({Link: ({href, ...props}) => React.createElement("a", {...props, href: href.pathname.replace("[slug]", href.params.slug)})}));
    const {FirstUseGuide, parseDismissedGuides, FIRST_USE_STORAGE_KEY} = await import("./src/components/elements/onboarding/first-use-guide");
    assert.equal(FIRST_USE_STORAGE_KEY, "wanmo.onboarding.dismissed.v1");
    for (const value of [null, "broken", "{}", "null", "12"]) assert.equal(parseDismissedGuides(value).size, 0);
    assert.deepEqual([...parseDismissedGuides('["chat",null,42,"chat"]')], ["chat"]);
    assert.equal(renderToString(React.createElement(FirstUseGuide, {surfaceId: "chat"})), "");
    const root = createRoot(document.getElementById("root"));
    const flush = () => act(async () => {const pending = [...frames.values()]; frames.clear(); pending.forEach(cb => cb());});
    const render = async (id, extra) => { await act(async () => root.render(React.createElement(React.Fragment, {key: id}, React.createElement(FirstUseGuide, {surfaceId: id}), extra))); };
    const wait = async () => { await act(async () => {await new Promise(r => setTimeout(r, 330));}); await flush(); };
    const guide = () => document.querySelector("[data-first-use-guide]");
    const button = text => [...document.querySelectorAll("button")].find(b => b.textContent === "ONBOARDING." + text);
    const click = el => act(async () => el.click());
    const key = async name => {await act(async () => {const e = new window.Event("keydown", {bubbles: true}); e.key = name; document.dispatchEvent(e);}); await flush();};
    const target = (name, overrides={}) => {const el = document.createElement("div"); el.dataset.tour = name; el.getBoundingClientRect = () => ({left: 200, top: 100, right: 600, bottom: 200, width: 400, height: 100, ...overrides}); el.scrollIntoView = () => scrolled++; document.body.append(el); return el;};
    const a = target("workspace-modes"), b = target("chat-sidebar-controls"), c = target("chat-composer");
    await render("chat"); await wait(); assert.equal(guide(), null);
    hydrated = true; await render("chat"); await flush(); assert.equal(guide(), null);
    await act(async () => {await new Promise(r => setTimeout(r, 280));}); await flush(); assert.equal(guide(), null);
    await act(async () => {await new Promise(r => setTimeout(r, 50));}); await flush();
    assert.ok(guide()); assert.ok(document.querySelector("[data-tour-mask]")); assert.ok(document.querySelector("[data-tour-highlight]"));
    assert.equal(document.getElementById("root").children.length, 0);
    assert.ok(guide().textContent.includes("1 / 3"));
    await click(button("NEXT")); await flush(); assert.ok(guide().textContent.includes("2 / 3"));
    await click(button("BACK")); await flush(); assert.ok(guide().textContent.includes("1 / 3"));
    await key("ArrowRight"); await key("ArrowRight"); assert.ok(button("FINISH"));
    await key("ArrowLeft"); assert.ok(guide().textContent.includes("2 / 3"));
    await key("Escape"); assert.equal(guide(), null); assert.deepEqual(JSON.parse(raw), ["chat"]);
    await render("models"); await wait(); assert.equal(guide(), null); assert.deepEqual(JSON.parse(raw), ["chat"]);
    await render("chat"); await wait(); assert.equal(guide(), null);
    raw = "[]"; b.style.display = "none"; c.getBoundingClientRect = () => ({left: 200, top: 700, right: 600, bottom: 850, width: 0, height: 150});
    await render("models"); await render("chat"); await wait(); assert.ok(guide().textContent.includes("1 / 1"));
    await click(button("FINISH")); assert.equal(guide(), null);
    b.style.display = ""; c.remove();
    for (const action of ["SKIP", "CLOSE", "DOCS", "FINISH"]) {
      raw = '["pricing"]'; await render("models"); await render("chat"); await wait(); assert.ok(guide().textContent.includes("1 / 2"));
      if (action === "FINISH") {await key("ArrowRight"); await click(button(action));}
      else await click(action === "CLOSE" ? document.querySelector('[aria-label="COMMON.CLOSE"]') : action === "DOCS" ? document.querySelector("[role=dialog] a") : button(action));
      assert.equal(guide(), null); assert.deepEqual(JSON.parse(raw).sort(), ["chat", "pricing"]);
      await render("models"); await render("chat"); await wait(); assert.equal(guide(), null);
    }
    raw = "[]"; await render("models");
    await render("chat", React.createElement(FirstUseGuide, {surfaceId: "chat"})); await wait(); assert.equal(document.querySelectorAll("[data-first-use-guide]").length, 1);
    await key("Escape"); await flush(); assert.equal(guide(), null);
    raw = "[]"; a.getBoundingClientRect = () => ({left: 10, top: -10, right: 1410, bottom: 1500, width: 1400, height: 1510});
    await render("models"); await render("chat"); await wait(); assert.ok(scrolled > 0);
    const highlight = document.querySelector("[data-tour-highlight]"); assert.equal(highlight.style.top, "6px"); assert.equal(highlight.style.height, "888px");
    blocked = true; await key("Escape"); assert.equal(guide(), null);
    blocked = false; raw = "[]";
    a.getBoundingClientRect = () => ({left: 400, top: 30, right: 720, bottom: 70, width: 320, height: 40});
    const split = target("workspace-split"); split.style.display = "none";
    const form = target("studio-text-form"), canvas = target("studio-text-canvas");
    await render("studio-text"); await wait(); assert.ok(guide().textContent.includes("1 / 3"));
    await key("Enter"); assert.ok(guide().textContent.includes("2 / 3"));
    await key("Enter"); assert.ok(guide().textContent.includes("3 / 3"));
    assert.equal(document.querySelector("[data-tour-highlight]").style.left, "394px");
    await act(async () => {const e = new window.Event("keydown", {bubbles: true}); e.key = "Enter"; button("FINISH").dispatchEvent(e);});
    assert.ok(guide());
    await click(button("FINISH")); assert.deepEqual(JSON.parse(raw), ["studio-text"]);
    raw = "[]"; split.style.display = "";
    await render("models"); await render("studio-text"); await wait();
    await key("ArrowRight"); await key("ArrowRight");
    assert.equal(document.querySelector("[data-tour-highlight]").style.left, "194px");
    split.getBoundingClientRect = () => ({left: 900, top: 30, right: 1000, bottom: 70, width: 100, height: 40});
    await flush(); assert.equal(document.querySelector("[data-tour-highlight]").style.left, "894px");
    await key("Escape");
    raw = "[]";
    await act(async () => root.render(React.createElement(FirstUseGuide, {surfaceId:"chat",manual:true})));
    await wait(); assert.equal(guide(), null);
    await click(button("DOCS")); await wait(); assert.ok(guide());
    await key("Escape"); assert.equal(guide(), null);
    a.remove(); b.remove(); form.remove(); canvas.remove(); split.remove();
    raw = "[]"; await render("chat"); await wait(); assert.equal(guide(), null); assert.deepEqual(JSON.parse(raw), []);
    await act(async () => root.unmount());
  `,
    ],
    { cwd: process.cwd(), env: process.env },
  );
  expect(result.stderr.toString()).toBe("");
  expect(result.exitCode).toBe(0);
}, 15000);

function flatten(
  value: Record<string, unknown>,
  prefix = "",
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, item]) =>
      typeof item === "string"
        ? [[prefix + key, item]]
        : Object.entries(
            flatten(item as Record<string, unknown>, prefix + key + "."),
          ),
    ),
  );
}

test("all 18 locales have exactly the live tour keys, translated text and valid ICU", () => {
  const files = readdirSync("public/i18n").filter((file) =>
    file.endsWith(".json"),
  );
  expect(files).toHaveLength(18);
  const en = flatten(
    JSON.parse(readFileSync("public/i18n/en.json", "utf8")).ONBOARDING,
  );
  const keys = [
    "BACK",
    "NEXT",
    "FINISH",
    "SKIP",
    "DOCS",
    ...[
      "chat",
      "studio-image",
      "studio-video",
      "studio-text",
      "models",
      "pricing",
    ].flatMap((id) =>
      [1, 2, 3].flatMap((step) =>
        ["TITLE", "BODY"].map((part) => `${id}.${step}.${part}`),
      ),
    ),
  ];
  expect(Object.keys(en).sort()).toEqual(keys.sort());
  for (const file of files) {
    const locale = file.replace(".json", "");
    const all = JSON.parse(readFileSync(`public/i18n/${file}`, "utf8"));
    const messages = flatten(all.ONBOARDING);
    const paragraph = all.DOCS_CHAT.GETTING_STARTED.P_FIRST_USE;
    expect(paragraph).toContain("Esc");
    expect(() => new IntlMessageFormat(paragraph, locale)).not.toThrow();
    expect(Object.keys(messages).sort()).toEqual(Object.keys(en).sort());
    for (const [key, value] of Object.entries(messages)) {
      expect(value.trim()).not.toBe("");
      expect(() => new IntlMessageFormat(value, locale)).not.toThrow();
      if (locale !== "en") expect(value).not.toBe(en[key]);
    }
  }
});
