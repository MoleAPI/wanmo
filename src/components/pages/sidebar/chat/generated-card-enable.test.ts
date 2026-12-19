import { expect, test } from "bun:test";
import { createStore } from "jotai";
import { chatLoadoutAtom } from "@/store/chat-store";
import { enableGeneratedCard } from "./generated-card-enable";
import { applyBuiltinLoadout } from "./builtin-loadout";
import { parseGeneratedPreset } from "@/lib/ai/rp/generated-preset";
import { parseGeneratedCharacterCard } from "@/lib/ai/rp/character-card";
import { prepareChatRequest } from "@/lib/ai/chat/pipeline/prepare.service";
import type { AssemblerDeps } from "@/lib/ai/chat/pipeline/deps";
import type { LoadedConvContext } from "@/lib/types";

function target(convId?: string) {
  const store = createStore();
  store.set(chatLoadoutAtom, {
    characterIds: ["old"],
    presetId: "old",
    personaId: "persona",
    lorebookIds: ["book"],
  });
  const calls: unknown[] = [];
  const selected: { role?: string; preset?: string } = {
    role: "engineer",
    preset: "general",
  };
  return {
    store,
    calls,
    selected,
    convId,
    lorebookIds: ["book"],
    setLoadout: (
      update: (
        current: import("@/store/chat-store").ChatLoadout,
      ) => import("@/store/chat-store").ChatLoadout,
    ) => store.set(chatLoadoutAtom, update(store.get(chatLoadoutAtom))),
    updateBindings: async (args: unknown) => {
      calls.push(["bindings", args]);
    },
    updateSettings: async (args: unknown) => {
      calls.push(["settings", args]);
    },
    clearBuiltin: (field: "role" | "preset") => {
      delete selected[field];
    },
  };
}

test("existing conversations replace only the matching binding and clear its built-in", async () => {
  const state = target("conversation");
  await enableGeneratedCard("character", "assistant", state);
  expect(state.calls).toEqual([
    [
      "bindings",
      {
        convId: "conversation",
        body: {
          characters: [{ characterId: "assistant", isActive: true }],
          lorebookIds: ["book"],
        },
      },
    ],
  ]);
  expect(state.selected).toEqual({ preset: "general" });
  await enableGeneratedCard("preset", "prompt", state);
  expect(state.calls[1]).toEqual([
    "settings",
    { convId: "conversation", body: { presetId: "prompt" } },
  ]);
  expect(state.selected).toEqual({});
  expect(state.store.get(chatLoadoutAtom).characterIds).toEqual(["old"]);
});

test("drafts use chatLoadoutAtom and preserve the other type and unrelated selections", async () => {
  const state = target();
  await Promise.all([
    enableGeneratedCard("character", "assistant", state),
    enableGeneratedCard("preset", "prompt", state),
  ]);
  expect(state.store.get(chatLoadoutAtom)).toEqual({
    characterIds: ["assistant"],
    presetId: "prompt",
    personaId: "persona",
    lorebookIds: ["book"],
  });
  expect(state.calls).toEqual([]);
  expect(state.selected).toEqual({});
});

test("a failed binding leaves the previous built-in selection intact", async () => {
  const state = target("conversation");
  state.updateSettings = async () => {
    throw new Error("Save failed");
  };
  await expect(
    enableGeneratedCard("preset", "prompt", state),
  ).rejects.toThrow();
  expect(state.selected.preset).toBe("general");
});

test("enabled generated content reaches the outgoing request with its sampling", async () => {
  const state = target("conversation");
  await enableGeneratedCard("character", "assistant", state);
  await enableGeneratedCard("preset", "prompt", state);
  const character = parseGeneratedCharacterCard(
    JSON.stringify({
      spec: "chara_card_v2",
      spec_version: "2.0",
      data: { name: "Guide", system_prompt: "Explain clearly." },
    }),
  )!;
  const preset = parseGeneratedPreset(
    JSON.stringify({
      spec: "wanmo_preset_v1",
      spec_version: "1.0",
      name: "Precise",
      mainPrompt: "Check assumptions.",
      temperature: 0.3,
      topP: 0.8,
      topK: 30,
      frequencyPenalty: 0.1,
      presencePenalty: -0.2,
      maxTokens: 512,
    }),
  )!;
  const context = {
    settings: { presetId: "prompt" },
    boundCharacters: [
      {
        binding: { characterId: "assistant", isActive: true, orderIndex: 0 },
        character: { ...character, id: "assistant" },
      },
    ],
    preset,
    extraPersonas: [],
    personaNames: {},
    lbRows: [],
    lbEntries: [],
  } as unknown as LoadedConvContext;
  const deps: AssemblerDeps = {
    getModelInfo: async () => undefined,
    inlinePdfText: async (messages) => messages,
    webSearch: async () => undefined,
    runUtilityLLM: async () => {
      throw new Error("Unexpected utility request");
    },
    retrieveSemantic: async () => [],
    triggerOps: () => ({}) as ReturnType<AssemblerDeps["triggerOps"]>,
  };
  const request = await prepareChatRequest(
    "test",
    {
      model: "gpt-4o-mini",
      convId: "conversation",
      messages: [
        {
          id: "message",
          role: "user",
          parts: [{ type: "text", text: "Help me." }],
        },
      ],
      ...applyBuiltinLoadout(context, {}, state.selected, false),
    },
    1,
    deps,
  );
  expect(request.effectiveSystem).toContain("Explain clearly.");
  expect(request.effectiveSystem).toContain("Check assumptions.");
  for (const field of [
    "temperature",
    "topP",
    "topK",
    "frequencyPenalty",
    "presencePenalty",
  ] as const)
    expect(request.modelParams[field]).toBe(preset[field]);
  expect(request.modelParams.maxOutputTokens).toBe(preset.maxTokens);
});
