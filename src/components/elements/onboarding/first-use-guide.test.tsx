import { expect, test } from "bun:test";
import { IntlMessageFormat } from "intl-messageformat";
import { readdirSync, readFileSync } from "node:fs";

test("guides hydrate without a flash, persist per surface and tolerate broken storage", () => {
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
    let raw = "broken", blocked = false;
    const storage = {getItem() {if(blocked) throw Error(); return raw}, setItem(key, value) {if(blocked) throw Error(); raw = value}};
    Object.assign(globalThis, {window, document: window.document, localStorage: storage, IS_REACT_ACT_ENVIRONMENT: true});
    mock.module("next-intl", () => ({useTranslations: () => key => key}));
    mock.module("@/components/ui/icon", () => ({Icon: () => null}));
    mock.module("@/i18n/navigation", () => ({Link: ({href, ...props}) => React.createElement("a", {...props, href: href.pathname.replace("[slug]", href.params.slug)})}));
    const {FirstUseGuide, parseDismissedGuides, FIRST_USE_STORAGE_KEY} = await import("./src/components/elements/onboarding/first-use-guide");
    assert.equal(FIRST_USE_STORAGE_KEY, "wanmo.onboarding.dismissed.v1");
    for (const value of [null, "broken", "{}", "null", "12"]) assert.equal(parseDismissedGuides(value).size, 0);
    assert.deepEqual([...parseDismissedGuides('["chat",null,42,"chat"]')], ["chat"]);
    assert.equal(renderToString(React.createElement(FirstUseGuide, {surfaceId: "chat"})), "");
    const root = createRoot(document.getElementById("root"));
    const render = surfaceId => act(async () => root.render(React.createElement(FirstUseGuide, {surfaceId})));
    const guide = () => document.querySelector("aside");
    const close = () => act(async () => document.querySelector('[aria-label="COMMON.CLOSE"]').click());
    await render("chat"); assert.ok(guide()); assert.equal(document.querySelectorAll("li").length, 3);
    assert.equal(document.querySelector("a").getAttribute("href"), "/docs/chat/getting-started");
    await close(); assert.equal(guide(), null); assert.deepEqual(JSON.parse(raw), ["chat"]);
    const routes = {"studio-image": "/docs/chat/images", "studio-video": "/docs/chat/images", "studio-text": "/docs/chat/getting-started", models: "/docs/platform/models-and-pricing", pricing: "/docs/platform/account-and-billing"};
    for (const [id, href] of Object.entries(routes)) {
      await render(id); assert.ok(guide()); assert.equal(document.querySelector("a").getAttribute("href"), href);
      await act(async () => [...document.querySelectorAll("button")].find(b => b.textContent === "ONBOARDING.GOT_IT").click());
      assert.equal(guide(), null); assert.ok(JSON.parse(raw).includes("chat"));
    }
    await render("chat"); assert.equal(guide(), null);
    blocked = true; await render("studio-image"); assert.ok(guide()); await close(); assert.equal(guide(), null);
    await act(async () => root.unmount());
  `,
    ],
    { cwd: process.cwd(), env: process.env },
  );
  expect(result.stderr.toString()).toBe("");
  expect(result.exitCode).toBe(0);
});

test("all 18 locales provide translated guide text and valid message syntax", () => {
  const files = readdirSync("public/i18n").filter((file) =>
    file.endsWith(".json"),
  );
  expect(files).toHaveLength(18);
  const en = JSON.parse(readFileSync("public/i18n/en.json", "utf8")).ONBOARDING;
  for (const file of files) {
    const locale = file.replace(".json", "");
    const messages = JSON.parse(
      readFileSync(`public/i18n/${file}`, "utf8"),
    ).ONBOARDING;
    expect(Object.keys(messages).sort()).toEqual(Object.keys(en).sort());
    for (const [key, value] of Object.entries(messages)) {
      expect(typeof value).toBe("string");
      expect(
        () => new IntlMessageFormat(value as string, locale),
      ).not.toThrow();
      if (locale !== "en") expect(value).not.toBe(en[key]);
    }
  }
});
