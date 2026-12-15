export const CHAT_LOGIN_DRAFT = "chat-login-draft";

export function restoreChatDraft(
  storage: Pick<Storage, "getItem" | "removeItem">,
  composer: { getState(): { text: string }; setText(text: string): void },
) {
  const draft = storage.getItem(CHAT_LOGIN_DRAFT);
  if (!draft) return;
  if (!composer.getState().text) composer.setText(draft);
  storage.removeItem(CHAT_LOGIN_DRAFT);
}
