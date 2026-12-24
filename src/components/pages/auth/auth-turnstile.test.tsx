import { expect, test } from "bun:test";

test("retrying verification keeps the guest question and never submits it", () => {
  const result = Bun.spawnSync([
    process.execPath,
    "--eval",
    `
    import { mock } from "bun:test";
    import { strict as assert } from "node:assert";
    import React, { act } from "react";
    import { createRoot } from "react-dom/client";
    import { parseHTML } from "linkedom";
    import { DEFAULT_SCRIPT_ID } from "@marsidev/react-turnstile";

    const { window } = parseHTML("<html><head></head><body><main></main></body></html>");
    const { document, MutationObserver } = window;
    Object.assign(globalThis, { window, document, MutationObserver, IS_REACT_ACT_ENVIRONMENT: true });
    const draft = document.createElement("textarea");
    document.body.append(draft);
    draft.value = "Explain an eclipse";
    window.location = { reload: () => { draft.value = ""; } };
    mock.module("next-intl", () => ({ useTranslations: () => key => key }));
    const { AuthTurnstile } = await import("./src/components/pages/auth/auth-turnstile");
    const root = createRoot(document.querySelector("main"));
    const retry = async () => {
      const button = document.querySelector("[role=alert] button, [role=status] button");
      assert.equal(button.type, "button");
      await act(async () => button.click());
      assert.equal(draft.value, "Explain an eclipse");
    };
    const script = () => document.getElementById(DEFAULT_SCRIPT_ID);
    await act(async () => root.render(React.createElement(AuthTurnstile, {
      siteKey: "fixture", onToken: token => assert.equal(token, undefined),
    })));
    const failed = script();
    await act(async () => failed.onerror());
    await retry();
    assert.ok(script() && script() !== failed);

    let renders = 0, callbacks, timeout;
    const schedule = globalThis.setTimeout, cancel = globalThis.clearTimeout;
    const timer = {};
    globalThis.setTimeout = (fn, delay, ...args) => {
      if (delay === 8000) { timeout = fn; return timer; }
      return schedule(fn, delay, ...args);
    };
    globalThis.clearTimeout = id => {
      if (id === timer) timeout = undefined;
      else cancel(id);
    };
    window.turnstile = {
      render(_, options) { callbacks = options; return String(++renders); },
      remove() {},
    };
    await act(async () => { await Bun.sleep(110); });
    assert.equal(callbacks.appearance, "always");
    const loaded = script();
    await act(async () => callbacks["error-callback"]());
    await retry();
    assert.equal(script(), loaded);
    assert.equal(renders, 2);
    // Rendering the frame does not mean it returned a verification token.
    assert.equal(typeof timeout, "function");
    await act(async () => timeout());
    assert.equal(document.querySelector("[role=alert]"), null);
    assert.match(document.querySelector("[role=status]").textContent, /VERIFYING/);
    await retry();
    assert.equal(renders, 3);
    await act(async () => callbacks["before-interactive-callback"]());
    assert.equal(timeout, undefined);
    await act(async () => callbacks["after-interactive-callback"]());
    assert.equal(typeof timeout,"function");
    await act(async () => timeout());
    assert.ok(document.querySelector("[role=status] button"));
    Object.defineProperty(document,"visibilityState",{value:"hidden",configurable:true});
    await act(async () => document.dispatchEvent(new window.Event("visibilitychange")));
    assert.equal(renders,3);
    Object.defineProperty(document,"visibilityState",{value:"visible",configurable:true});
    await act(async () => document.dispatchEvent(new window.Event("visibilitychange")));
    assert.equal(renders,4);
    assert.equal(callbacks["retry-interval"],4000);
    await act(async () => callbacks["before-interactive-callback"]());
    await act(async () => callbacks["after-interactive-callback"]());
    assert.equal(typeof timeout, "function");
    await act(async () => callbacks.callback());
    assert.equal(timeout, undefined);
    await act(async () => window.dispatchEvent(new window.Event("online")));
    assert.equal(renders,4);
    await act(async () => root.render(React.createElement(AuthTurnstile, {
      key: "chat", background: true, siteKey: "fixture", onToken: () => {},
    })));
    assert.equal(callbacks.appearance, "interaction-only");
    globalThis.setTimeout = schedule;
    globalThis.clearTimeout = cancel;
    await act(async () => root.unmount());
    `,
  ]);
  expect(result.stderr.toString()).toBe("");
  expect(result.exitCode).toBe(0);
}, 15000);
