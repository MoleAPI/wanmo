import { expect, test } from "bun:test";
import { mkMsg } from "../transforms";
import { transformRoles } from "./role-transform";

test("reasoning seeds never leave Gemini with a trailing assistant", async () => {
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
