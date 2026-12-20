import { expect, test } from "bun:test";
import {
  earlySendScript,
  takeEarlySend,
  readEarlyDraft,
  type StartDocument,
} from "./early-send";

function start() {
  const email = { value: "user@example.com" };
  const dialog = {
    open: false,
    showModal() {
      this.open = true;
    },
    close() {
      this.open = false;
    },
    querySelector: () => email,
  } as unknown as HTMLDialogElement;
  const form = {
    dataset: { earlyChat: "0", earlyModel: "chosen" },
    querySelector: () => input,
  };
  const input = { value: "问题", closest: () => form };
  const handlers: Record<string, (event: object) => void> = {};
  // Execute the exact static bootstrap without a runtime or a network.
  const page = {
    getElementById: () => dialog,
    addEventListener: (name: string, fn: (event: object) => void) => {
      handlers[name] = fn;
    },
  } as unknown as StartDocument;
  new Function("document", "matchMedia", earlySendScript)(page, () => ({
    matches: false,
  }));
  const fire = (type: string, args: object = {}) =>
    handlers[type]({
      type,
      target: input,
      isTrusted: true,
      key: "Enter",
      preventDefault() {},
      stopPropagation() {},
      ...args,
    });
  return { page, dialog, fire, email, input, form };
}

test("a new runtime recovers typed and cancelled text only for the original account", () => {
  const { page, dialog, fire, form } = start();
  form.dataset.earlyChat = "7";
  fire("input");
  expect(readEarlyDraft(page, 0)).toBeUndefined();
  expect(readEarlyDraft(page, 7)).toBe("问题");
  fire("click");
  dialog.close();
  expect(readEarlyDraft(page, 7)).toBe("问题");
  expect(takeEarlySend(page, 7, "chosen", "问题")).toBeUndefined();
  expect(readEarlyDraft(page, 7)).toBeUndefined();
});

test("early send needs an explicit click or completed desktop Enter and transfers once", () => {
  const { page, dialog, fire, email } = start();
  fire("keydown", { isComposing: true });
  fire("keydown", { shiftKey: true });
  fire("click", { isTrusted: false });
  expect(dialog.open).toBe(false);
  fire("keydown");
  expect(dialog.open).toBe(true);
  expect(takeEarlySend(page, 0, "chosen", "问题")).toEqual({
    initialEmail: "user@example.com",
  });
  expect(email.value).toBe("");
  expect(takeEarlySend(page, 0, "chosen", "问题")).toBeUndefined();
});

test("cancel, expiry, changed message, account or model cannot authorize a send", () => {
  const { page, dialog, fire } = start();
  fire("click");
  expect(dialog.open).toBe(true);
  dialog.close();
  expect(takeEarlySend(page, 0, "chosen", "问题")).toBeUndefined();
  fire("click");
  page.chatStart!.expires = 0;
  expect(takeEarlySend(page, 0, "chosen", "问题")).toBeUndefined();
  fire("click");
  expect(takeEarlySend(page, 1, "chosen", "问题")).toBeUndefined();
  fire("click");
  expect(takeEarlySend(page, 0, "other", "问题")).toBeUndefined();
  fire("click");
  expect(takeEarlySend(page, 0, "chosen", "changed")).toBeUndefined();
});
