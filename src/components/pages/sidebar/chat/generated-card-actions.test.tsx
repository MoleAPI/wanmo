import { expect, test } from "bun:test";

// Keep hook doubles in a separate process so the rest of the suite uses real modules.
test("generated buttons track draft and conversation selections after saving", () => {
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
    const loadout = atom({ characterIds: [], presetId: null });
    const builtins = atom({});
    const agent = atom({ on: false });
    const store = createStore();
    let convId, kind = "preset", characters = [], presetId = null, creates = 0;
    const bindings = { data: { characters, lorebooks: [] } };
    const settings = { data: { presetId } };
    const mutation = { mutateAsync: async () => ({ id: "saved-" + (++creates) }) };
    mock.module("@/store/chat-store", () => ({ chatLoadoutAtom: loadout, builtinLoadoutsAtom: builtins, chatAgentModeAtom: agent }));
    mock.module("@/hooks/ai/rp/characters", () => ({ useCreateCharacterMutation: () => mutation }));
    mock.module("@/hooks/ai/rp/presets", () => ({ useCreatePresetMutation: () => mutation }));
    mock.module("@/hooks/ai/rp/conversations", () => ({
      useChatBindingsQuery: () => bindings,
      useChatSettingsQuery: () => settings,
      useUpdateChatBindingsMutation: () => ({ mutateAsync: async ({body}) => { bindings.data.characters = body.characters; } }),
      useUpdateChatSettingsMutation: () => ({ mutateAsync: async ({body}) => { settings.data.presetId = body.presetId; } }),
    }));
    mock.module("@assistant-ui/react", () => ({ useAuiState: fn => fn({ threadListItem: { remoteId: convId }, message: { content: [{ type: "text", text: "card" }] } }) }));
    mock.module("next-intl", () => ({ useTranslations: () => key => key }));
    mock.module("sonner", () => ({ toast: { success() {} } }));
    mock.module("@/lib/utils/client", () => ({ downloadBlob() {} }));
    mock.module("@/components/ui/button", () => ({ Button: ({variant, size, ...props}) => React.createElement("button", props) }));
    mock.module("@/lib/ai/rp/generated-preset", () => ({ generatedCards: () => [{ kind, body: { name: "Example" }, json: kind }] }));
    const { GeneratedCardActions } = await import("./src/components/pages/sidebar/chat/generated-card-actions");
    const root = createRoot(document.getElementById("root"));
    const render = () => act(async () => { root.render(React.createElement(Provider, {store}, React.createElement(GeneratedCardActions))); });
    const button = () => document.querySelector("button");
    const check = active => { assert.equal(button().textContent, active ? "CHAT.LIBRARY.ACTIVE" : "CHAT.LIBRARY.SAVE_ENABLE"); assert.equal(button().disabled, active); };
    for (const conversation of [undefined, "conversation"]) {
      convId = conversation;
      for (const type of ["preset", "character"]) {
        kind = type;
        await render();
        check(false);
        await act(async () => { button().click(); });
        check(true);
        const count = creates;
        await act(async () => {
          store.set(loadout, { characterIds: [], presetId: "other" });
          bindings.data.characters = [{ characterId: "other", isActive: true }];
          settings.data.presetId = "other";
        });
        await render();
        check(false);
        await act(async () => { button().click(); });
        check(true);
        assert.equal(creates, count);
        bindings.data.characters = [];
        settings.data.presetId = null;
        await act(async () => { store.set(loadout, { characterIds: [], presetId: null }); });
        await render();
        check(false);
      }
    }
    await act(async () => root.unmount());
  `,
    ],
    { cwd: process.cwd(), env: process.env },
  );
  expect(result.stderr.toString()).toBe("");
  expect(result.exitCode).toBe(0);
});
