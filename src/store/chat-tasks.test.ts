import { expect, test } from "bun:test";
import { watchAgentUnload } from "./chat-tasks";
test("beforeunload is registered only for running Agents and removed at finish", () => {
  const listeners = new Set<EventListenerOrEventListenerObject>();
  const target = {
    addEventListener: (
      _name: string,
      listener: EventListenerOrEventListenerObject,
    ) => {
      listeners.add(listener);
    },
    removeEventListener: (
      _name: string,
      listener: EventListenerOrEventListenerObject,
    ) => {
      listeners.delete(listener);
    },
  } as Pick<Window, "addEventListener" | "removeEventListener">;
  expect(watchAgentUnload(target, false)).toBeUndefined();
  expect(listeners.size).toBe(0);
  const cleanup = watchAgentUnload(target, true);
  expect(listeners.size).toBe(1);
  const event = new Event("beforeunload", { cancelable: true });
  (Array.from(listeners)[0] as EventListener)(event);
  expect(event.defaultPrevented).toBe(true);
  cleanup?.();
  expect(listeners.size).toBe(0);
});
