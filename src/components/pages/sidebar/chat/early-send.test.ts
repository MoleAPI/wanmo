import { expect, test } from "bun:test";
import { parseHTML } from "linkedom";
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

function emailStart(warm = false) {
  const { document } = parseHTML(`<html><head></head><body>
    <form data-early-chat="0"><textarea class="aui-composer-input">hello</textarea>
      <button class="aui-composer-send"></button></form>
    <dialog id="chat-start">
      <form data-terms='{"terms_locale":"en","terms_version":"v1"}'>
        <input type="email" required />
        <div data-sitekey="fixture"></div><button disabled></button><button data-other></button><button data-retry></button>
      </form><input data-code />
    </dialog></body></html>`);
  const dialog = document.querySelector("dialog")!;
  dialog.showModal = () => {
    dialog.open = true;
  };
  dialog.close = () => {
    dialog.open = false;
  };
  const submit = dialog.querySelector("form")!;
  const handlers: Record<string, (event: object) => void> = {};
  const page = {
    head: document.head,
    createElement: document.createElement.bind(document),
    getElementById: document.getElementById.bind(document),
    dispatchEvent: () => {},
    addEventListener: (key: string, fn: (event: object) => void) => {
      handlers[key] = fn;
    },
  } as unknown as StartDocument;
  const requests: unknown[] = [];
  const options: Record<string, (value?: string) => void> = {};
  let renders = 0;
  const turnstile = {
    render: (_: unknown, config: object) => {
      renders++;
      Object.assign(options, config);
      return "widget";
    },
    remove: () => {},
  };
  new Function("document", "window", "fetch", earlySendScript)(
    page,
    { turnstile },
    async (path: string, init: RequestInit) => {
      requests.push([path, JSON.parse(String(init.body))]);
      return Response.json({ success: true });
    },
  );
  if (warm) {
    handlers.readystatechange({});
    handlers["chat-verify"]({});
    expect(renders).toBe(1);
    expect(dialog.open).toBeFalsy();
    options.callback("ready");
    expect(requests).toHaveLength(0);
    const composer = document.querySelector("form")!;
    delete composer.dataset.earlyChat;
    composer.dataset.guestChat = "";
  }
  handlers.click({
    type: "click",
    isTrusted: true,
    target: document.querySelector("button"),
    preventDefault() {},
    stopPropagation() {},
  });
  expect(renders).toBe(1);
  // Simulate a browser filling the email without input/change events.
  submit.querySelector("input")!.value = "user@example.com";
  expect(submit.querySelector("button")!.disabled).toBe(false);
  return {
    options,
    requests,
    dialog,
    send: () => submit.onsubmit!(new Event("submit") as SubmitEvent),
    take: () => takeEarlySend(page, 0, null, "hello"),
  };
}

test("the first HTML verifies and requests one code before hydration, then hands off once", async () => {
  const { options, requests, dialog, send, take } = emailStart();
  expect(take()).toBeUndefined();
  expect(dialog.open).toBe(true);
  options.callback("expired");
  options["expired-callback"]();
  await Promise.all([send(), send()]);
  expect(requests).toHaveLength(0);
  await options.callback("proof");
  await Promise.all([send(), send()]);
  expect(requests).toEqual([
    [
      "/api/auth/account/login/email-link",
      {
        email: "user@example.com",
        turnstile: "proof",
        locale: "en",
        terms_locale: "en",
        terms_version: "v1",
      },
    ],
  ]);
  dialog.querySelector<HTMLInputElement>("[data-code]")!.value = "123";
  expect(take()).toMatchObject({
    initialEmail: "user@example.com",
    earlyEmail: { code: "123", sentAt: expect.any(Number) },
  });
  expect(take()).toBeUndefined();
});

test("a challenge failure resumes regular login, a cancelled challenge cannot send", async () => {
  const first = emailStart();
  first.options["error-callback"]();
  expect(first.take()).toEqual({ initialEmail: "user@example.com" });
  const second = emailStart();
  await second.send();
  second.dialog.close();
  second.dialog.onclose?.(new Event("close"));
  second.options.callback("late");
  expect(second.requests).toHaveLength(0);
  expect(second.take()).toBeUndefined();
});

test("a queued email cannot follow an address change or survive a delayed verification", async () => {
  const first = emailStart();
  await first.send();
  first.dialog.querySelector("input")!.value = "other@example.com";
  await first.options.callback("proof");
  expect(first.requests).toHaveLength(0);
  const second = emailStart();
  await second.send();
  const now = Date.now;
  try {
    Date.now = () => now() + 61000;
    await second.options.callback("late");
    expect(second.requests).toHaveLength(0);
  } finally {
    Date.now = now;
  }
});

test("a guest can use a background proof once after the workspace loads", async () => {
  const { options, send, requests, dialog, take } = emailStart(true);
  expect(options.appearance).toBe("interaction-only");
  expect(dialog.dataset.interactive).toBeUndefined();
  options["before-interactive-callback"]();
  expect(dialog.dataset.interactive).toBe("true");
  options["after-interactive-callback"]();
  expect(dialog.dataset.interactive).toBeUndefined();
  await Promise.all([send(), send()]);
  expect(requests).toHaveLength(1);
  expect(take()?.earlyEmail?.sentAt).toBeNumber();
});

test("an expired background proof cannot issue a code, even if a new proof arrives after closing", async () => {
  const { options, send, requests, dialog } = emailStart(true);
  options["expired-callback"]();
  await send();
  expect(requests).toHaveLength(0);
  dialog.close();
  dialog.onclose?.(new Event("close"));
  await options.callback("late");
  expect(requests).toHaveLength(0);
});

test("retry hands off the original request and rejects a late result from the previous widget", async () => {
  const { options, send, requests, dialog, take } = emailStart();
  await send();
  dialog.querySelector<HTMLButtonElement>("[data-retry]")!.click();
  await options.callback("stale");
  expect(requests).toHaveLength(0);
  expect(take()?.earlyEmail?.queued?.address).toBe("user@example.com");
  expect(take()).toBeUndefined();
});

test("rejection ends the wait without launching another email request", async () => {
  const { options, send, requests, take } = emailStart();
  await send();
  options["error-callback"]("300010");
  expect(take()?.earlyEmail).toEqual({ error: "code_not_sent" });
  await options.callback("late");
  expect(requests).toHaveLength(0);
});

test("changing login methods cancels a pending code even before hydration", async () => {
  const { options, send, requests, dialog, take } = emailStart();
  await send();
  const other = dialog.querySelector<HTMLButtonElement>("[data-other]")!;
  expect(other.disabled).toBe(false);
  other.click();
  await options.callback("late");
  expect(requests).toHaveLength(0);
  expect(take()?.earlyEmail).toEqual({ password: true });
});
