import { expect, test } from "bun:test";
import { createStore } from "jotai";
import { conversationSettingsOpenAtom, studioSplitAtom } from "./chat-store";

test("chat settings and split workspace exclude each other", () => {
  const store = createStore();
  store.set(studioSplitAtom, "open");
  store.set(conversationSettingsOpenAtom, true);
  expect(store.get(studioSplitAtom)).toBe("closed");
  expect(store.get(conversationSettingsOpenAtom)).toBe(true);
  store.set(studioSplitAtom, "open");
  expect(store.get(conversationSettingsOpenAtom)).toBe(false);
  expect(store.get(studioSplitAtom)).toBe("open");
});
