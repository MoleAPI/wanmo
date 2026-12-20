import { expect, test } from "bun:test";
import { earlySendScript, takeEarlySend, type StartDialog } from "./early-send";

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
  } as unknown as StartDialog;
  const form = {
    dataset: { earlyChat: "0", earlyModel: "chosen" },
    querySelector: () => input,
  };
  const input = { value: "问题", closest: () => form };
  const handlers: Record<string, (event: object) => void> = {};
  // Execute the exact static bootstrap without a runtime or a network.
  new Function("document", "matchMedia", earlySendScript)(
    {
      getElementById: () => dialog,
      addEventListener: (name: string, fn: (event: object) => void) => {
        handlers[name] = fn;
      },
    },
    () => ({ matches: false }),
  );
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
  return { dialog, fire, email, input };
}

test("early send needs an explicit click or completed desktop Enter and transfers once", () => {
  const { dialog, fire, email } = start();
  fire("keydown", { isComposing: true });
  fire("keydown", { shiftKey: true });
  fire("click", { isTrusted: false });
  expect(dialog.open).toBe(false);
  fire("keydown");
  expect(dialog.open).toBe(true);
  expect(takeEarlySend(dialog, 0, "chosen", "问题")).toEqual({
    initialEmail: "user@example.com",
  });
  expect(email.value).toBe("");
  expect(takeEarlySend(dialog, 0, "chosen", "问题")).toBeUndefined();
});

test("cancel, expiry, changed message, account or model cannot authorize a send", () => {
  const { dialog, fire } = start();
  fire("click");
  expect(dialog.open).toBe(true);
  dialog.close();
  expect(takeEarlySend(dialog, 0, "chosen", "问题")).toBeUndefined();
  fire("click");
  dialog.chatIntent!.expires = 0;
  expect(takeEarlySend(dialog, 0, "chosen", "问题")).toBeUndefined();
  fire("click");
  expect(takeEarlySend(dialog, 1, "chosen", "问题")).toBeUndefined();
  fire("click");
  expect(takeEarlySend(dialog, 0, "other", "问题")).toBeUndefined();
  fire("click");
  expect(takeEarlySend(dialog, 0, "chosen", "changed")).toBeUndefined();
});
