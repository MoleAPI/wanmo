import { expect, test } from "bun:test";
import { restoreChatDraft } from "./chat-draft";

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
