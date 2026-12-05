"use client";

import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";

export type ToolPermission = "auto" | "ask" | "disabled";
export type RemoteTool = {
  name: string;
  description?: string;
  inputSchema: Record<string, unknown>;
};
export type RemoteServer = {
  id: string;
  name: string;
  url: string;
  headers: Record<string, string>;
  enabled: boolean;
  tools: RemoteTool[];
};
export type AgentSkill = {
  id: string;
  name: string;
  content: string;
  enabled: boolean;
};
export type Extensions = {
  permissions: Record<string, ToolPermission>;
  servers: RemoteServer[];
  skills: AgentSkill[];
};
// Separate localStorage only: cookies, conversation and database exports never contain credentials or Skills.
export const extensionsAtom = atomWithStorage<Extensions>(
  "chat-agent-extensions",
  { permissions: {}, servers: [], skills: [] },
);
export const extensionsOpenAtom = atom(false);
export function toolPermission(
  settings: Extensions,
  name: string,
  remote = false,
): ToolPermission {
  return settings.permissions[name] ?? (remote ? "ask" : "auto");
}
export function skillSystemPrompt(
  agent: boolean,
  skills: AgentSkill[],
): string | null {
  return agent
    ? skills
        .filter((skill) => skill.enabled)
        .map((skill) => `# Skill: ${skill.name}\n${skill.content}`)
        .join("\n\n") || null
    : null;
}
export function remoteToolName(serverId: string, tool: string) {
  return `mcp_${serverId}_${tool}`;
}

export type ToolApproval = {
  id: string;
  convId: string | null;
  tool: string;
  summary: string;
};
export const approvalsAtom = atom<ToolApproval[]>([]);
const pending = new Map<string, (approved: boolean) => void>();
import { chatStore } from "@/store/chat-store";
export function resolveToolApproval(id: string, approved: boolean) {
  pending.get(id)?.(approved);
}
export function requestToolApproval(
  convId: string | null,
  tool: string,
  input: unknown,
  signal?: AbortSignal,
): Promise<boolean> {
  if (signal?.aborted) return Promise.resolve(false);
  const id = crypto.randomUUID();
  return new Promise((resolve) => {
    const finish = (approved: boolean) => {
      pending.delete(id);
      signal?.removeEventListener("abort", cancel);
      chatStore.set(approvalsAtom, (items) =>
        items.filter((item) => item.id !== id),
      );
      resolve(approved);
    };
    const cancel = () => finish(false);
    pending.set(id, finish);
    signal?.addEventListener("abort", cancel, { once: true });
    chatStore.set(approvalsAtom, (items) => [
      ...items,
      { id, convId, tool, summary: JSON.stringify(input).slice(0, 600) },
    ]);
  });
}
