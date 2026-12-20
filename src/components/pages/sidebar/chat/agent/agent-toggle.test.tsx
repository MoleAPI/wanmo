import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

test("unsupported banner closes, resets and selects a tool-capable model", () => {
  const result = Bun.spawnSync(
    [
      process.execPath,
      "--eval",
      `
    import { mock } from "bun:test";
    import { strict as assert } from "node:assert";
    import React, { act } from "react";
    import { createRoot } from "react-dom/client";
    import { parseHTML } from "linkedom";
    import { atom, createStore, Provider } from "jotai";
    const { window } = parseHTML("<html><body><div id='root'></div></body></html>");
    Object.assign(globalThis, { window, document: window.document, IS_REACT_ACT_ENVIRONMENT: true });
    const mode = atom({on: false}), model = atom("plain"), store = createStore();
    const choose = atom(null, (_get, set, value) => set(model, value));
    mock.module("@/store/chat-store", () => ({chatAgentModeAtom: mode, chatModelAtom: model, chooseChatModelAtom: choose, setAgentModeAtom: mode}));
    mock.module("@/hooks/ui/use-hydrated", () => ({useHydrated: () => true}));
    mock.module("@/hooks/models/pricing-hook", () => ({
      useModelDetailQuery: name => ({data: {metadata: {supportedParametersAll: name === "tool-model" ? ["tools"] : []}}}),
      usePricingBrowseQuery: () => ({data: {models: [{chat: true, metadata: {supportedParametersAll: []}, model_name: "plain"}, {chat: true, metadata: {supportedParametersAll: ["tools"]}, model_name: "tool-model"}]}})
    }));
    const {modelSupportsTools} = await import("./src/components/pages/sidebar/chat/agent/model-tools");
    mock.module("@/components/pages/sidebar/chat/runtime/tools/registry", () => ({AGENT_TOOL_NAMES: [], modelSupportsTools}));
    mock.module("next-intl", () => ({useTranslations: () => key => key}));
    mock.module("@/components/ui/icon", () => ({Icon: () => null}));
    const { AgentToolsUnsupportedBanner, ComposerAgentToggle } = await import("./src/components/pages/sidebar/chat/agent/agent-toggle");
    const root = createRoot(document.getElementById("root"));
    await act(async () => root.render(React.createElement(Provider, {store}, React.createElement(AgentToolsUnsupportedBanner))));
    const banner = () => document.querySelector('[role="status"]');
    const change = async (atom, value) => act(async () => {store.set(atom, value)});
    const close = async () => act(async () => document.querySelector('[aria-label="COMMON.CLOSE"]').click());
    assert.equal(banner(), null);
    await change(mode, {on: true}); assert.ok(banner());
    await close(); assert.equal(banner(), null);
    await change(model, "another-plain"); assert.ok(banner());
    await close(); await change(mode, {on: false}); await change(mode, {on: true}); assert.ok(banner());
    await act(async () => [...document.querySelectorAll("button")].find(b => b.textContent.includes("SELECT_MODEL")).click());
    assert.equal(store.get(model), "tool-model"); assert.equal(banner(), null);
    await change(model, "plain"); assert.ok(banner());
    await act(async () => root.render(React.createElement(Provider, {store}, React.createElement(ComposerAgentToggle))));
    assert.ok(!document.body.textContent.includes("CHAT.AGENT.NEEDS_TOOLS"));
    await act(async () => root.unmount());
  `,
    ],
    { cwd: process.cwd(), env: process.env },
  );
  expect(result.stderr.toString()).toBe("");
  expect(result.exitCode).toBe(0);
});

test("composer bounds and sidebar action order stay consistent", () => {
  const header = readFileSync(
    "src/components/pages/sidebar/chat/sidebar/workspace-header.tsx",
    "utf8",
  );
  expect(header.indexOf("<ComposerAgentToggle")).toBeLessThan(
    header.indexOf("CHAT.EXTENSIONS.TITLE"),
  );
  expect(header.indexOf("RP.CHARACTERS_TITLE")).toBeLessThan(
    header.indexOf("CHAT.NEW_CONVERSATION"),
  );
  expect(header.indexOf("CHAT.EXTENSIONS.TITLE")).toBeLessThan(
    header.indexOf("CHAT.NEW_CONVERSATION"),
  );
  expect(header.indexOf("CHAT.NEW_CONVERSATION")).toBeLessThan(
    header.indexOf("<ConversationSearch"),
  );
  const thread = readFileSync(
    "src/components/ui/assistant-ui/thread.tsx",
    "utf8",
  );
  expect(thread).toContain("minRows={2}");
  expect(thread).toContain("const loading = !hydrated || threadLoading");
  expect(thread).toContain("disabled={loading && !!params.convId}");
  expect(thread).toContain("setEarly(input.current.value)");
  expect(thread).toContain('name={loading ? undefined : "input"}');
  expect(thread).toContain("maxRows={8}");
  expect(thread.indexOf("<AgentToolsUnsupportedBanner")).toBeLessThan(
    thread.indexOf("<ComposerPrimitive.AttachmentDropzone"),
  );
});
