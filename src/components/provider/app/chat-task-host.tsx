"use client";
import type { ChatState } from "@/store/chat-store";
import { useAtomValue } from "jotai";
import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";
import { useEffect, type ReactNode } from "react";
import { runningTasksAtom, watchAgentUnload } from "@/store/chat-tasks";
// Imported on a chat route or for an existing run, never on an idle public page.
const Runtime = dynamic(() =>
  import("@/components/pages/sidebar/chat/runtime/chat-runtime-provider").then(
    (m) => m.ChatRuntimeProvider,
  ),
);
export function ChatTaskHost({
  children,
  data,
}: {
  children: ReactNode;
  data?: ChatState;
}) {
  const pathname = usePathname();
  const tasks = useAtomValue(runningTasksAtom);
  const running = Object.values(tasks);
  const agentRunning = running.some((task) => task.agent);
  useEffect(() => watchAgentUnload(window, agentRunning), [agentRunning]);
  return /\/(chat|create)(\/|$)/.test(pathname) || running.length > 0 ? (
    <Runtime data={data}>{children}</Runtime>
  ) : (
    children
  );
}
