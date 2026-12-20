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
      const button = document.querySelector("[role=alert] button");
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

    let renders = 0, fail;
    window.turnstile = {
      render(_, options) { fail = options["error-callback"]; return String(++renders); },
      remove() {},
    };
    await act(async () => { await Bun.sleep(110); });
    const loaded = script();
    await act(async () => fail());
    await retry();
    assert.equal(script(), loaded);
    assert.equal(renders, 2);
    await act(async () => root.unmount());
    `,
  ]);
  expect(result.stderr.toString()).toBe("");
  expect(result.exitCode).toBe(0);
}, 15000);
