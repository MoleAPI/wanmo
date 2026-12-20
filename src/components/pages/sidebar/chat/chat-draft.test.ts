import { expect, test } from "bun:test";
import {
  restoreChatDraft,
  saveChatDraft,
  saveReloadDraft,
  takeReloadDraft,
} from "./chat-draft";

test("reload drafts are tab-local, consumed once and never schedule a send", () => {
  const items = new Map<string, string>();
  const storage = {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => items.set(key, value),
    removeItem: (key: string) => items.delete(key),
  } as Storage;
  saveReloadDraft(storage, 0, null, "draft\n草稿 ");
  expect(items.size).toBe(1);
  expect(takeReloadDraft(storage, 0, null)).toBe("draft\n草稿 ");
  expect(takeReloadDraft(storage, 0, null)).toBeUndefined();
  saveReloadDraft(storage, 1, "a", "private");
  expect(takeReloadDraft(storage, 2, "a")).toBeUndefined();
  saveReloadDraft(storage, 1, "a", "private");
  expect(takeReloadDraft(storage, 1, "b")).toBeUndefined();
  saveReloadDraft(storage, 1, "a", "");
  expect(takeReloadDraft(storage, 1, "a")).toBe("");
  saveChatDraft(storage, "login");
  saveReloadDraft(storage, 0, null, "old");
  expect(takeReloadDraft(storage, 0, null)).toBeUndefined();
  expect(items.size).toBe(1);
});

test("login draft restores once without replacing text already entered", () => {
  let saved: string | null = "Preserved draft";
  let text = "";
  const storage = {
    getItem: () => saved,
    removeItem: () => {
      saved = null;
    },
  };
  const composer = {
    getState: () => ({ text }),
    setText: (value: string) => {
      text = value;
    },
  };
  restoreChatDraft(storage, composer);
  expect(text).toBe("Preserved draft");
  expect(saved).toBeNull();
  saved = "Old draft";
  text = "New draft";
  restoreChatDraft(storage, composer);
  expect(text).toBe("New draft");
});

test("a runtime that is not ready cannot consume the saved draft", () => {
  let deleted = false;
  const storage = {
    getItem: () => "Draft",
    removeItem: () => {
      deleted = true;
    },
  };
  expect(() =>
    restoreChatDraft(storage, {
      getState: () => ({ text: "" }),
      setText: () => {
        throw new Error("not ready");
      },
    }),
  ).toThrow("not ready");
  expect(deleted).toBe(false);
});

test("only the original authenticated conversation sends once, even on failure", () => {
  const items = new Map<string, string>();
  const storage = {
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => items.set(k, v),
    removeItem: (k: string) => items.delete(k),
  };
  const pending = {
    text: "Question",
    model: "chosen",
    convId: null,
    expires: Date.now() + 600000,
  };
  let text = "";
  let sends = 0;
  const composer = {
    getState: () => ({ text }),
    setText: (value: string) => {
      text = value;
    },
  };
  const resume = {
    loggedIn: true,
    convId: null,
    send: (model: string | null) => {
      expect(items.size).toBe(0);
      expect(text).toBe(pending.text);
      expect(model).toBe(pending.model);
      sends++;
      throw new Error("rejected");
    },
  };
  saveChatDraft(storage, pending.text, pending);
  expect(() => restoreChatDraft(storage, composer, resume)).toThrow("rejected");
  text = "";
  restoreChatDraft(storage, composer, resume);
  expect(sends).toBe(1);

  text = "";
  saveChatDraft(storage, pending.text, { ...pending, userId: 7 });
  restoreChatDraft(storage, composer, { ...resume, userId: 8 });
  expect(text).toBe("");
  expect(sends).toBe(1);
  expect(items.size).toBe(0);
  saveChatDraft(storage, pending.text, { ...pending, userId: 7 });
  expect(() =>
    restoreChatDraft(storage, composer, { ...resume, userId: 7 }),
  ).toThrow("rejected");
  expect(sends).toBe(2);

  for (const [loggedIn, convId, draft] of [
    [false, null, pending],
    [true, "other", pending],
    [true, null, { ...pending, expires: Date.now() - 1 }],
    [true, null, undefined],
  ] as const) {
    text = "";
    saveChatDraft(storage, pending.text, draft);
    restoreChatDraft(storage, composer, { ...resume, loggedIn, convId });
    expect(text).toBe(convId ? "" : pending.text);
    expect(items.size).toBe(0);
  }
  expect(sends).toBe(2);
});
