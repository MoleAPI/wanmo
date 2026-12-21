// The first HTML can start verification without waiting for the chat bundles.
export const verificationScript =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
export const earlySendScript = `(() => {
  const load = () => {
    let script = document.getElementById("cf-turnstile-script");
    if (!script) {
      script = document.createElement("script");
      script.id = "cf-turnstile-script";
      script.src = "${verificationScript}";
      script.async = true;
      script.fetchPriority = "high";
      script.addEventListener("error", () => script.remove());
      document.head.append(script);
    }
    return script;
  };
  const prepare = (dialog, form) => {
    if (form.beginChat) return;
    const send = form.querySelector("button");
    const slot = form.querySelector("[data-sitekey]"), email = form.querySelector("input");
    const other = dialog.querySelector("[data-other]"), retry = dialog.querySelector("[data-retry]");
    let intent, widget, token, timer, slow, expiry, queued, busy = false;
    const active = () => form.beginChat === begin && slot.isConnected;
    const current = () => active() && intent && dialog.open && document.chatStart === intent;
    const begin = next => {
      intent = next;
      intent.waiting = true;
      dialog.dataset.step = "verify";
      send.disabled = other.disabled = email.readOnly = false;
    };
    form.beginChat = begin;
    const stop = () => {
      if (form.beginChat !== begin) return;
      delete form.beginChat;
      form.removeEventListener("chat-dispose", stop);
      delete dialog.dataset.interactive;
      delete dialog.dataset.slow;
      clearTimeout(slow);
      clearTimeout(timer);
      clearTimeout(expiry);
      if (widget != null) window.turnstile.remove(widget);
      widget = token = undefined;
      send.disabled = true;
    };
    form.addEventListener("chat-dispose", stop);
    const finish = (result) => {
      if (!current() || !intent.waiting) return;
      intent.waiting = false;
      intent.result = result;
      delete dialog.dataset.queued;
      stop();
      dialog.dataset.step = result?.sentAt ? "code" : "loading";
      document.dispatchEvent(new Event("chat-email-ready"));
      if (dialog.open && result?.sentAt) dialog.querySelector("[data-code]").focus();
    };
    const fail = () => {
      if (!active() || busy) return true;
      if (current()) finish(queued ? {queued} : undefined);
      else stop();
      return true;
    };
    dialog.onclose = () => {
      if (dialog.open) return;
      stop();
      dialog.onclose = null;
      delete dialog.dataset.queued;
      delete dialog.dataset.step;
      delete dialog.dataset.expired;
      form.onsubmit = other.onclick = retry.onclick = null;
      dialog.querySelector("[data-code]").value = "";
    };
    retry.onclick = () => { if (!busy) finish(queued ? {queued} : undefined); };
    other.onclick = () => { if (!busy) finish({password:true}); };
    const request = async () => {
      if (!current() || !intent.waiting || busy || !token || !queued) return;
      if (queued.address !== email.value.trim() || queued.until <= Date.now()) return finish();
      busy = true;
      clearTimeout(expiry);
      dialog.dataset.step = "sending";
      try {
        const terms = JSON.parse(form.dataset.terms);
        const response = await fetch("/api/auth/account/login/email-link", {
          method: "POST", headers: {"Content-Type": "application/json"},
          body: JSON.stringify({...terms, locale:terms.terms_locale, email:queued.address, turnstile:token}),
          signal: AbortSignal.timeout(20000)
        });
        const data = await response.json().catch(() => ({}));
        finish(response.ok && data.success === true ? {sentAt: Date.now()} :
          {error: response.status === 429 ? "rate_limit_exceeded" : data.code || "unknown"});
      } catch { finish({error:"unknown"}); }
    };
    form.onsubmit = event => {
      event.preventDefault();
      if (queued || !current() || !intent.waiting || !email.value.trim()) return;
      queued = {address:email.value.trim(), until:Date.now()+60000};
      delete dialog.dataset.expired;
      clearTimeout(slow);
      slow = setTimeout(() => {
        if (current() && !busy && !token) dialog.dataset.slow = "true";
      },8000);
      expiry = setTimeout(() => {
        if (!current() || busy) return;
        queued = undefined;
        delete dialog.dataset.queued;
        dialog.dataset.expired = "true";
        send.disabled = other.disabled = email.readOnly = false;
      },60000);
      dialog.dataset.queued = "true";
      send.disabled = other.disabled = email.readOnly = true;
      return request();
    };
    const render = () => {
      if (!active()) return;
      clearTimeout(timer);
      try {
        widget = window.turnstile.render(slot, {
          sitekey: slot.dataset.sitekey, size: "flexible", "response-field": false,
          appearance: "interaction-only",
          "before-interactive-callback": () => {
            if (active()) dialog.dataset.interactive = "true";
          },
          "after-interactive-callback": () => {
            if (active()) delete dialog.dataset.interactive;
          },
          callback: value => {
            if (!active() || busy) return;
            delete dialog.dataset.slow;
            delete dialog.dataset.expired;
            token = value;
            return request();
          },
          "expired-callback": () => { token = undefined; },
          "error-callback": fail, "timeout-callback": fail, "unsupported-callback": fail
        });
      } catch { fail(); }
    };
    if (window.turnstile) render();
    else {
      const script = load();
      script.addEventListener("load", render, {once:true});
      script.addEventListener("error", fail, {once:true});
      timer = setTimeout(() => {
        if (!window.turnstile) script.remove();
        fail();
      }, 15000);
    }
  };
  const warm = () => {
    const dialog = document.getElementById("chat-start");
    const form = dialog?.querySelector("form[data-terms]");
    if (form?.dataset?.terms && !dialog.open) prepare(dialog, form);
  };
  // Start when the HTML is parsed, before deferred workspace scripts finish.
  document.addEventListener("readystatechange", warm, {once:true});
  document.addEventListener("chat-verify", warm);
  const handle = (event) => {
    const form = event.target.closest?.("form[data-early-chat],form[data-guest-chat]");
    if (!form || !event.isTrusted) return;
    const input = form.querySelector(".aui-composer-input");
    if (!input) return;
    const snapshot = () => ({text:input.value, owner:form.dataset.earlyChat ?? "0",
      model:form.dataset.earlyModel, expires:Date.now()+60000});
    if (event.type === "input") {
      if (event.target === input) {
        if (form.dataset.earlyChat !== undefined) document.chatStart = snapshot();
        warm();
      }
      return;
    }
    if (event.type === "keydown") {
      if (event.target !== input || event.key !== "Enter" || event.shiftKey ||
          event.repeat || event.isComposing || event.keyCode === 229 ||
          matchMedia("(max-width: 767px)").matches) return;
    } else if (!event.target.closest(".aui-composer-send")) return;
    const dialog = document.getElementById("chat-start");
    if (!dialog || dialog.open) return;
    event.preventDefault();
    event.stopPropagation();
    if (!input.value.trim()) return input.focus();
    const intent = document.chatStart = {...snapshot(),dialog};
    dialog.showModal();
    const mail = dialog.querySelector("form[data-terms]");
    if (intent.owner === "0" && mail?.dataset?.terms) {
      intent.expires = Date.now()+600000;
      prepare(dialog, mail);
      if (mail.beginChat) mail.beginChat(intent);
      else document.dispatchEvent(new Event("chat-email-ready"));
    }
  };
  document.addEventListener("input", handle, true);
  document.addEventListener("click", handle, true);
  document.addEventListener("keydown", handle, true);
})();`;

type ChatIntent = {
  text: string;
  owner: string;
  model?: string;
  expires: number;
  dialog?: HTMLDialogElement;
  waiting?: boolean;
  result?: EarlyEmail;
};

export type EarlyEmail = {
  queued?: { address: string; until: number };
  sentAt?: number;
  code?: string;
  error?: string;
  password?: boolean;
};

// The account runtime replaces the guest DOM during sign-in hydration.
// The handoff belongs to this document, never to another navigation or tab.
export type StartDocument = Document & { chatStart?: ChatIntent };
export function readEarlyDraft(page: StartDocument, userId: number) {
  const draft = page.chatStart;
  if (draft?.owner === String(userId) && draft.expires > Date.now())
    return draft.text;
}

export function takeEarlySend(
  page: StartDocument,
  userId: number,
  model: string | null,
  text: string,
) {
  const intent = page.chatStart;
  if (intent?.waiting && intent.dialog?.open && intent.owner === String(userId))
    return;
  delete page.chatStart;
  const dialog = intent?.dialog;
  if (!intent || !dialog?.open) return;
  dialog.close();
  if (
    intent.owner !== String(userId) ||
    intent.text !== text ||
    !text.trim() ||
    intent.expires <= Date.now() ||
    (intent.model && intent.model !== model)
  )
    return;
  const email = dialog.querySelector("input");
  const initialEmail = email?.value ?? "";
  if (email) email.value = "";
  if (intent.result?.sentAt) {
    intent.result.code =
      dialog.querySelector<HTMLInputElement>("[data-code]")?.value;
  }
  return intent.result
    ? { initialEmail, earlyEmail: intent.result }
    : { initialEmail };
}
