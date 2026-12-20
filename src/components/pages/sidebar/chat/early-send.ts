// Installed with the first HTML, before the chat bundles. No network or storage:
// the native dialog holds one explicit action until the real composer is ready.
export const earlySendScript = `(() => {
  const handle = (event) => {
    const form = event.target.closest?.("form[data-early-chat]");
    if (!form || !event.isTrusted) return;
    const input = form.querySelector(".aui-composer-input");
    if (!input) return;
    const snapshot = () => ({text:input.value, owner:form.dataset.earlyChat,
      model:form.dataset.earlyModel, expires:Date.now()+60000});
    if (event.type === "input") {
      if (event.target === input) document.chatStart = snapshot();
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
    document.chatStart = {...snapshot(),dialog};
    dialog.showModal();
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
  return { initialEmail };
}
