import { expect, test } from "bun:test";
import {
  applyBuiltinLoadout,
  BUILTIN_PRESETS,
  BUILTIN_ROLES,
} from "./builtin-loadout";
import { prepareChatRequest } from "@/lib/ai/chat/pipeline/prepare.service";
import type { AssemblerDeps } from "@/lib/ai/chat/pipeline/deps";
import type { LoadedConvContext } from "@/lib/types";

const deps: AssemblerDeps = {
  getModelInfo: async () => undefined,
  inlinePdfText: async (messages) => messages,
  webSearch: async () => undefined,
  runUtilityLLM: async () => {
    throw new Error("Unexpected utility request");
  },
  retrieveSemantic: async () => [],
  triggerOps: () => {
    throw new Error("Unexpected trigger");
  },
};
const body = {
  model: "gpt-4o-mini",
  messages: [
    {
      id: "message",
      role: "user" as const,
      parts: [{ type: "text" as const, text: "Help me plan." }],
    },
  ],
};

test("each built-in preset reaches the prepared request with its prompt and sampling", async () => {
  for (const preset of BUILTIN_PRESETS) {
    const applied = applyBuiltinLoadout(
      undefined,
      { temperature: 1.5 },
      { preset: preset.id, role: "engineer" },
      false,
    );
    const request = await prepareChatRequest(
      "test",
      { ...body, ...applied },
      1,
      deps,
    );
    expect(request.effectiveSystem).toContain(preset.prompt);
    expect(request.effectiveSystem).toContain(BUILTIN_ROLES[0].prompt);
    expect(request.modelParams.temperature).toBe(preset.temperature);
    expect(request.modelParams.topP).toBe(preset.topP);
  }
});

test("Agent request excludes stored roles and built-ins, and chat restores its selection", async () => {
  const context = {
    settings: { systemPromptOverride: "Stored role prompt" },
    boundCharacters: [{ character: { systemPrompt: "Card role prompt" } }],
  } as LoadedConvContext;
  const selection = { role: "reviewer", preset: "coding" };
  const agent = applyBuiltinLoadout(
    context,
    { systemPromptOverride: "Override role prompt", authorNote: "Role note" },
    selection,
    true,
  );
  const request = await prepareChatRequest("test", { ...body, ...agent }, 1, {
    ...deps,
    agentMode: true,
  });
  for (const prompt of [
    "Stored role prompt",
    "Card role prompt",
    "Override role prompt",
    "Role note",
    BUILTIN_ROLES[1].prompt,
    BUILTIN_PRESETS[1].prompt,
  ])
    expect(request.effectiveSystem ?? "").not.toContain(prompt);
  expect(context.boundCharacters).toHaveLength(1);
  const restored = applyBuiltinLoadout(undefined, {}, selection, false);
  expect(restored.overrides.systemPromptOverride).toContain(
    BUILTIN_ROLES[1].prompt,
  );
  expect(restored.overrides.temperature).toBe(0.2);
});

test("unknown template IDs do not change the request", () => {
  expect(
    applyBuiltinLoadout(
      undefined,
      { temperature: 0.4 },
      { role: "missing", preset: "missing" },
      false,
    ),
  ).toEqual({ chatContext: undefined, overrides: { temperature: 0.4 } });
});

test("built-ins replace stored templates without mutating the stored context", async () => {
  const context = {
    settings: { temperature: 1.4 },
    boundCharacters: [],
    persona: undefined,
    extraPersonas: [],
    personaNames: {},
    preset: {
      mainPrompt: "Old preset instructions",
      promptTemplate: '[{"type":"chat","rangeStart":-1000,"rangeEnd":"end"}]',
    },
    lbRows: [],
    lbEntries: [],
  } as unknown as LoadedConvContext;
  const applied = applyBuiltinLoadout(
    context,
    {},
    { role: "coach", preset: "general" },
    false,
  );
  const request = await prepareChatRequest(
    "test",
    { ...body, convId: "conversation", ...applied },
    1,
    {
      ...deps,
      triggerOps: () => ({}) as ReturnType<AssemblerDeps["triggerOps"]>,
    },
  );
  expect(request.effectiveSystem).toContain(BUILTIN_ROLES[2].prompt);
  expect(request.effectiveSystem).toContain(BUILTIN_PRESETS[0].prompt);
  expect(request.effectiveSystem).not.toContain("Old preset instructions");
  expect(request.modelParams.temperature).toBe(0.7);
  expect(context.preset?.mainPrompt).toBe("Old preset instructions");
});

test("prepared chat requests exclude enabled Skills while Agent requests include them", async () => {
  const { skillSystemPrompt } = await import("./agent/extensions-store");
  const skills = [
    {
      id: "example",
      name: "Example",
      content: "local-only skill instruction",
      enabled: true,
    },
  ];
  for (const agent of [false, true]) {
    const applied = applyBuiltinLoadout(undefined, {}, {}, agent);
    if (agent)
      applied.overrides.systemPromptOverride = skillSystemPrompt(agent, skills);
    const request = await prepareChatRequest(
      "test",
      { ...body, ...applied },
      1,
      { ...deps, agentMode: agent },
    );
    if (agent) expect(request.effectiveSystem).toContain(skills[0].content);
    else expect(request.effectiveSystem ?? "").not.toContain(skills[0].content);
  }
});
