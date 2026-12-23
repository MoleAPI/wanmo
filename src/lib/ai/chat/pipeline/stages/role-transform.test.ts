import { expect, test } from "bun:test";
import { stripCacheMarkers } from "../../provider-mutations";
import { buildBodyMutations } from "./build-body";
import { resolveAdapter } from "@/lib/ai/providers/registry";
import { mkMsg } from "../transforms";
import { transformRoles } from "./role-transform";

const request = {
  system: undefined,
  sampling: {},
  streamingEnabled: true,
  chatMemory: 0,
  promptTokens: 0,
  promptParts: [],
  vars: {
    user: "",
    char: "",
    user_description: "",
    char_description: "",
    scenario: "",
    personality: "",
    vars: {},
  },
  reasoningPrefill: "think",
  flags: {
    forceAlternateRoles: false,
    noSystemRole: false,
    mustStartWithUserInput: false,
    geminiBlockOff: false,
    disableCaching: false,
    keepReasoning: false,
    keepSystemRoles: false,
  },
};
test("cached pricing is a fallback only for compatible models with caching enabled", () => {
  const priced = { create_cache_ratio: 1.25, cache_ratio: 0.1 };
  const inject = (
    model: string,
    pricing: Partial<NonNullable<Parameters<typeof buildBodyMutations>[2]>>,
    disableCaching = false,
  ) =>
    buildBodyMutations(
      { ...request, flags: { ...request.flags, disableCaching } },
      resolveAdapter(model).roleFlags,
      pricing as Parameters<typeof buildBodyMutations>[2],
      undefined,
      false,
    ).injectCacheControl;
  const model = "claude-haiku-5-5";
  expect(inject(model, priced)).toBe(true);
  expect(inject(model, priced, true)).toBe(false);
  expect(inject("gpt-4o", priced)).toBe(false);
  expect(inject(model, { cache_ratio: 0.1 })).toBe(false);
  expect(
    inject(model, {
      ...priced,
      metadata: { supportsCache: false, releaseTs: 0 },
    }),
  ).toBe(false);
});

test("reasoning seeds never leave Gemini with a trailing assistant", async () => {
  const history = [mkMsg("user", "hello")];
  for (const model of ["gemini-2.5-pro", "gpt-4o"]) {
    const { messagesForUpstream } = await transformRoles(
      model,
      request,
      history,
      [],
    );
    expect(messagesForUpstream.at(-1)?.role).toBe(
      model.startsWith("gemini") ? "user" : "assistant",
    );
  }
});

test("disabled key strips explicit cache writes without touching prompt text", () => {
  const cache_control = { type: "ephemeral" };
  const body = {
    cache_control,
    messages: [{ role: "user", content: [{ text: "test", cache_control }] }],
    tools: [{ name: "test", cache_control }],
  };
  stripCacheMarkers(body);
  expect(body).toEqual({
    messages: [{ role: "user", content: [{ text: "test" }] }],
    tools: [{ name: "test" }],
  });
});
