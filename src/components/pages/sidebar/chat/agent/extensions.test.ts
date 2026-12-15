import { describe, expect, test } from "bun:test";
import { createStore } from "jotai";
import {
  extensionsAtom,
  skillSystemPrompt,
  toolPermission,
  remoteToolName,
  requestToolApproval,
  resolveToolApproval,
  approvalsAtom,
} from "./extensions-store";
import { chatStore } from "@/store/chat-store";
import { modelSupportsTools } from "./model-tools";
const settings = { permissions: {}, servers: [], skills: [] };
describe("Agent extensions", () => {
  test("allows missing tool capabilities only for conversation models", () => {
    expect(
      modelSupportsTools({ metadata: { supportedParametersAll: [] } }),
    ).toBe(false);
    expect(modelSupportsTools({ metadata: { mode: "chat" } })).toBe(true);
    expect(modelSupportsTools({ metadata: { supportedParameters: [] } })).toBe(
      true,
    );
    expect(
      modelSupportsTools({
        metadata: { supportedParameters: ["temperature"] },
      }),
    ).toBe(false);
    expect(
      modelSupportsTools({
        metadata: { supportedParametersAll: ["temperature"] },
      }),
    ).toBe(false);
    expect(
      modelSupportsTools({
        metadata: { supportsTools: false, supportedParameters: ["tools"] },
      }),
    ).toBe(false);
    expect(modelSupportsTools({ chat: false })).toBe(false);
    for (const type of ["image", "video", "audio", "embedding"]) {
      expect(modelSupportsTools({ type })).toBe(false);
      expect(modelSupportsTools({ metadata: { mode: type } })).toBe(false);
      expect(
        modelSupportsTools({ metadata: { outputModalities: [type] } }),
      ).toBe(false);
    }
    expect(modelSupportsTools({ model_name: "gpt-image-1" })).toBe(false);
    expect(
      modelSupportsTools({ metadata: { outputModalities: ["text", "audio"] } }),
    ).toBe(true);
  });
  test("preserves auto defaults for built-ins and asks for remote tools", () => {
    for (const name of ["fetch_page", "run_python", "create_document"])
      expect(toolPermission(settings, name)).toBe("auto");
    expect(toolPermission(settings, "mcp_server_tool", true)).toBe("ask");
    expect(
      toolPermission(
        { ...settings, permissions: { fetch_page: "disabled" } },
        "fetch_page",
      ),
    ).toBe("disabled");
  });
  test("prefixes remote tools with server identifiers", () => {
    expect(remoteToolName("first", "search")).not.toBe(
      remoteToolName("second", "search"),
    );
  });
  test("only injects enabled Skills into Agent requests", () => {
    const skills = [
      {
        id: "s",
        name: "Example",
        content: "private skill instructions",
        enabled: true,
      },
    ];
    expect(skillSystemPrompt(false, skills)).toBeNull();
    expect(skillSystemPrompt(true, skills)).toContain(skills[0].content);
    expect(
      skillSystemPrompt(true, [{ ...skills[0], enabled: false }]),
    ).toBeNull();
  });
  test("extensions start outside conversation settings and contain no remote credentials", () => {
    expect(createStore().get(extensionsAtom)).toEqual(settings);
  });
  test("approval waits for a decision, rejects and aborts without executing", async () => {
    let settled = false;
    const run = requestToolApproval("conversation", "run_python", {
      code: "1+1",
    }).then((value) => {
      settled = true;
      return value;
    });
    await Promise.resolve();
    expect(settled).toBe(false);
    const approval = chatStore.get(approvalsAtom)[0];
    resolveToolApproval(approval.id, true);
    expect(await run).toBe(true);
    const denied = requestToolApproval("conversation", "fetch_page", {});
    resolveToolApproval(chatStore.get(approvalsAtom)[0].id, false);
    expect(await denied).toBe(false);
    const controller = new AbortController();
    const aborted = requestToolApproval(
      "conversation",
      "fetch_page",
      {},
      controller.signal,
    );
    controller.abort();
    expect(await aborted).toBe(false);
    expect(chatStore.get(approvalsAtom)).toHaveLength(0);
  });
  test("accepts tools from the complete metadata parameter list", () => {
    expect(modelSupportsTools(undefined)).toBe(true);
    expect(
      modelSupportsTools({ metadata: { supportedParametersAll: ["tools"] } }),
    ).toBe(true);
    expect(modelSupportsTools({ metadata: { supportsTools: true } })).toBe(
      true,
    );
    expect(
      modelSupportsTools({ metadata: { supportedParameters: ["tools"] } }),
    ).toBe(true);
    expect(modelSupportsTools({ metadata: { supportsTools: false } })).toBe(
      false,
    );
  });
});

test("tool sets enforce approval before execution and omit disabled tools", async () => {
  const { buildToolSet, CHAT_TOOLS } =
    await import("../runtime/tools/registry");
  const { chatAgentModeAtom, setAgentModeAtom } =
    await import("@/store/chat-store");
  const originalMode = chatStore.get(chatAgentModeAtom);
  const originalSettings = chatStore.get(extensionsAtom);
  const builtin = CHAT_TOOLS.find((tool) => tool.name === "run_python")!;
  const originalExecute = builtin.execute;
  let executed = 0;
  builtin.execute = async () => {
    executed++;
    return { ok: true };
  };
  try {
    chatStore.set(setAgentModeAtom, { on: true, agentTools: ["run_python"] });
    chatStore.set(extensionsAtom, {
      ...settings,
      permissions: { run_python: "ask" },
    });
    const tool = buildToolSet(["run_python"], true, "conversation")!.run_python;
    const result = tool.execute!({}, { toolCallId: "call", messages: [] });
    expect(executed).toBe(0);
    resolveToolApproval(chatStore.get(approvalsAtom)[0].id, true);
    await result;
    expect(executed).toBe(1);
    const denied = tool.execute!({}, { toolCallId: "denied", messages: [] });
    resolveToolApproval(chatStore.get(approvalsAtom)[0].id, false);
    expect(await denied).toMatchObject({ cancelled: true });
    expect(executed).toBe(1);
    chatStore.set(extensionsAtom, {
      ...settings,
      permissions: { run_python: "disabled" },
    });
    expect(buildToolSet(["run_python"], true, "conversation")).toBeUndefined();
  } finally {
    builtin.execute = originalExecute;
    chatStore.set(extensionsAtom, originalSettings);
    chatStore.set(setAgentModeAtom, { on: originalMode.on, agentTools: [] });
  }
});

test("registry import accepts only real HTTPS endpoints and never invents stdio URLs", async () => {
  const { registryRemoteUrl } = await import("./mcp-registry-import");
  expect(
    registryRemoteUrl(
      JSON.stringify({
        mcpServers: { local: { command: "npx", args: ["example-server"] } },
      }),
    ),
  ).toBeNull();
  expect(
    registryRemoteUrl(
      JSON.stringify({
        mcpServers: { remote: { url: "https://example.com/mcp" } },
      }),
    ),
  ).toBe("https://example.com/mcp");
  expect(
    registryRemoteUrl(
      JSON.stringify({ mcpServers: { remote: { url: "https://{host}/mcp" } } }),
    ),
  ).toBeNull();
});
