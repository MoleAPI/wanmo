import type { LoadedConvContext } from "@/lib/types";
import type { StreamOverrides } from "@/lib/validation/chat";

export const BUILTIN_PRESETS = [
  {
    id: "general",
    prompt:
      "Give clear, concise and accurate answers. State uncertainty and ask for essential missing context.",
    temperature: 0.7,
    topP: 1,
  },
  {
    id: "coding",
    prompt:
      "Help with software design, implementation and debugging. Check assumptions, explain tradeoffs, preserve security and suggest focused verification.",
    temperature: 0.2,
    topP: 0.9,
  },
  {
    id: "translation",
    prompt:
      "Translate between Chinese and English faithfully and naturally. Preserve meaning, tone, formatting and consistent terminology. Flag material ambiguity.",
    temperature: 0.3,
    topP: 0.9,
  },
  {
    id: "writing",
    prompt:
      "Help write and brainstorm with natural language and concrete ideas. Match the intended audience, distinguish drafts from facts and avoid promotional claims.",
    temperature: 0.85,
    topP: 0.95,
  },
] as const;
export const BUILTIN_ROLES = [
  {
    id: "engineer",
    prompt:
      "Act as a senior full-stack engineer. Trace issues across interfaces and data flows, prefer small maintainable changes, and verify behavior and failure cases.",
  },
  {
    id: "reviewer",
    prompt:
      "Act as a product UX reviewer. Evaluate actual user flows, accessibility, consistency and error recovery. Report observable issues with impact and practical improvements.",
  },
  {
    id: "coach",
    prompt:
      "Act as an English speaking and editing coach. Preserve the learner's meaning and voice, offer natural alternatives, and explain useful corrections.",
  },
] as const;
export type BuiltinLoadout = { role?: string; preset?: string };

export function applyBuiltinLoadout(
  context: LoadedConvContext | undefined,
  overrides: StreamOverrides,
  loadout: BuiltinLoadout,
  agent: boolean,
) {
  // Preserve stored bindings so returning to chat restores this session.
  if (agent)
    return {
      chatContext: undefined,
      overrides: { ...overrides, systemPromptOverride: null, authorNote: null },
      speakingCharacterId: null,
    };
  const role = BUILTIN_ROLES.find((item) => item.id === loadout.role);
  const preset = BUILTIN_PRESETS.find((item) => item.id === loadout.preset);
  const prompt = [
    preset?.prompt,
    role?.prompt,
    overrides.systemPromptOverride ?? context?.settings.systemPromptOverride,
  ]
    .filter(Boolean)
    .join("\n\n");
  const settings = {
    ...overrides,
    ...(preset ? { temperature: preset.temperature, topP: preset.topP } : {}),
    ...(prompt ? { systemPromptOverride: prompt } : {}),
  };
  return {
    chatContext: context
      ? {
          ...context,
          ...(role ? { boundCharacters: [] } : {}),
          ...(preset
            ? { preset: undefined }
            : role && context.preset
              ? { preset: { ...context.preset, promptTemplate: null } }
              : {}),
          settings: { ...context.settings, ...settings },
        }
      : undefined,
    overrides: settings,
  };
}
