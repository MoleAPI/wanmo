import { safeJsonParse } from "@/lib/utils/base";

export const CHAT_LOGIN_DRAFT = "chat-login-draft";

const PENDING = "chat-login-send";
const RELOAD_DRAFT = "chat-reload-draft";

// One page handoff in this tab. It never carries permission to send.
export function saveReloadDraft(
  storage: Storage,
  userId: number,
  convId: string | null,
  text: string,
) {
  if (text || convId)
    storage.setItem(
      RELOAD_DRAFT,
      JSON.stringify({
        userId,
        convId,
        text,
        expires: Date.now() + 30 * 60_000,
      }),
    );
  else storage.removeItem(RELOAD_DRAFT);
}

export function takeReloadDraft(
  storage: Storage,
  userId: number,
  convId: string | null,
) {
  const draft = safeJsonParse<Pick<
    PendingChat,
    "text" | "userId" | "convId" | "expires"
  > | null>(storage.getItem(RELOAD_DRAFT), null);
  storage.removeItem(RELOAD_DRAFT);
  if (
    draft?.userId === userId &&
    draft.convId === convId &&
    draft.expires > Date.now() &&
    typeof draft.text === "string" &&
    !storage.getItem(CHAT_LOGIN_DRAFT)
  )
    return draft.text;
}
export type PendingChat = {
  text: string;
  model: string | null;
  convId: string | null;
  expires: number;
  userId?: number;
};

export function saveChatDraft(
  storage: Pick<Storage, "setItem" | "removeItem">,
  text: string,
  pending?: PendingChat,
) {
  storage.removeItem(PENDING);
  storage.setItem(CHAT_LOGIN_DRAFT, text);
  if (pending) storage.setItem(PENDING, JSON.stringify(pending));
}

export function restoreChatDraft(
  storage: Pick<Storage, "getItem" | "removeItem">,
  composer: { getState(): { text: string }; setText(text: string): void },
  resume?: {
    loggedIn: boolean;
    userId?: number;
    convId: string | null;
    send: (model: string | null) => void;
  },
) {
  const draft = storage.getItem(CHAT_LOGIN_DRAFT);
  if (!draft) return;
  const pending = safeJsonParse<PendingChat | null>(
    storage.getItem(PENDING),
    null,
  );
  const empty =
    !composer.getState().text &&
    (!pending || pending.convId === resume?.convId) &&
    (pending?.userId === undefined || pending.userId === resume?.userId);
  if (empty) composer.setText(draft);
  storage.removeItem(PENDING);
  storage.removeItem(CHAT_LOGIN_DRAFT);
  if (
    empty &&
    resume?.loggedIn &&
    pending?.text === draft &&
    draft.trim() &&
    pending.expires > Date.now()
  )
    resume.send(pending.model);
}
