"use client";

import { chatStore, chatAgentModeAtom } from "@/store/chat-store";
import {
  extensionsAtom,
  toolPermission,
  remoteToolName,
  requestToolApproval,
} from "../../agent/extensions-store";
import { callRemoteTool } from "../../agent/mcp-client";
import { dynamicTool, jsonSchema, type ToolSet } from "ai";
import type { TSchema } from "@sinclair/typebox";
import type { TranslationKey } from "@/lib/config/constants";
import { fetchPageTool } from "./fetch-page";
import { createDocumentTool } from "./documents/create-document";
import { runPythonTool } from "./python/run-python";

export type ChatTool = {
  // Persisted in message items: renaming one orphans its stored calls.
  name: string;
  titleKey: TranslationKey;
  hintKey: TranslationKey;
  // Model-facing and cache-stable, so no dates or per-user text.
  description: string;
  input: TSchema;
  signedIn: boolean;
  execute: (input: unknown, ctx: ToolContext) => Promise<unknown>;
};

export type ToolContext = {
  convId: string | null;
  abortSignal?: AbortSignal;
};

// Sorted by name so the tool list sent upstream keeps its prompt-cache prefix.
export const CHAT_TOOLS: ChatTool[] = [
  fetchPageTool,
  createDocumentTool,
  runPythonTool,
].sort((a, b) => a.name.localeCompare(b.name));

export const MAX_TOOL_STEPS = 8;

/** The tool ids Agent Mode turns on: every built-in tool. */
export const AGENT_TOOL_NAMES: readonly string[] = CHAT_TOOLS.map(
  (tool) => tool.name,
);

export { modelSupportsTools } from "../../agent/model-tools";

export function buildToolSet(
  enabled: string[],
  signedIn: boolean,
  convId: string | null,
): ToolSet | undefined {
  const set: ToolSet = {};
  const agent = chatStore.get(chatAgentModeAtom).on;
  const settings = chatStore.get(extensionsAtom);
  const execute = async (
    name: string,
    input: unknown,
    signal: AbortSignal | undefined,
    run: () => Promise<unknown>,
    remote = false,
  ) => {
    const permission = toolPermission(
      chatStore.get(extensionsAtom),
      name,
      remote,
    );
    if (permission === "disabled")
      return { cancelled: true, reason: "Tool disabled by user" };
    if (
      permission === "ask" &&
      !(await requestToolApproval(convId, name, input, signal))
    )
      return {
        cancelled: true,
        reason: "User declined the tool call. Continue without this tool.",
      };
    if (
      signal?.aborted ||
      toolPermission(chatStore.get(extensionsAtom), name, remote) === "disabled"
    )
      return { cancelled: true, reason: "Tool call cancelled" };
    return run();
  };
  for (const tool of CHAT_TOOLS) {
    if (!enabled.includes(tool.name) || (tool.signedIn && !signedIn)) continue;
    if (agent && toolPermission(settings, tool.name) === "disabled") continue;
    set[tool.name] = dynamicTool({
      description: tool.description,
      inputSchema: jsonSchema(tool.input),
      execute: (input, options) =>
        agent
          ? execute(tool.name, input, options.abortSignal, () =>
              tool.execute(input, { convId, abortSignal: options.abortSignal }),
            )
          : tool.execute(input, { convId, abortSignal: options.abortSignal }),
    });
  }
  if (agent && signedIn)
    for (const server of settings.servers.filter((server) => server.enabled)) {
      for (const tool of server.tools) {
        const name = remoteToolName(server.id, tool.name);
        if (toolPermission(settings, name, true) === "disabled") continue;
        set[name] = dynamicTool({
          description: `${server.name}: ${tool.description ?? tool.name}`,
          inputSchema: jsonSchema(tool.inputSchema),
          execute: (input, options) =>
            execute(
              name,
              input,
              options.abortSignal,
              () => {
                const current = chatStore
                  .get(extensionsAtom)
                  .servers.find((item) => item.id === server.id);
                if (
                  !current?.enabled ||
                  !current.tools.some((item) => item.name === tool.name)
                )
                  return Promise.resolve({
                    cancelled: true,
                    reason: "Remote server disabled or changed",
                  });
                return callRemoteTool(
                  current,
                  tool.name,
                  input,
                  options.abortSignal,
                );
              },
              true,
            ),
        });
      }
    }
  return Object.keys(set).length > 0 ? set : undefined;
}
