"use client";
import { atom } from "jotai";
export type RunningTask = { convId: string; agent: boolean };
export const runningTasksAtom = atom<Record<string, RunningTask>>({});

export function watchAgentUnload(
  target: Pick<Window, "addEventListener" | "removeEventListener">,
  active: boolean,
) {
  if (!active) return;
  const warn = (event: BeforeUnloadEvent) => {
    event.preventDefault();
    event.returnValue = "";
  };
  target.addEventListener("beforeunload", warn);
  return () => target.removeEventListener("beforeunload", warn);
}
