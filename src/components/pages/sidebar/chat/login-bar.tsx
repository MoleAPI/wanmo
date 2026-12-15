"use client";

import { CHAT_LOGIN_DRAFT } from "./chat-draft";
import { useAui } from "@assistant-ui/react";
import { LoginLink } from "@/components/elements/brand/login-link";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { atom, useAtom } from "jotai";
import { useTranslations } from "next-intl";

export const chatLoginRequiredAtom = atom(false);

export function ChatLoginBar() {
  const t = useTranslations();
  const [required] = useAtom(chatLoginRequiredAtom);
  const auth = useAuthQuery();
  const aui = useAui();
  const saveDraft = () => {
    try {
      sessionStorage.setItem(CHAT_LOGIN_DRAFT, aui.composer().getState().text);
    } catch {
      /* The current input still holds the draft. */
    }
  };
  if (!required || auth.data) return null;
  return (
    <div
      role="status"
      className="bg-muted mb-2 flex flex-wrap items-center gap-3 rounded-none border px-4 py-3 text-sm"
    >
      <span className="flex-1">{t("CHAT.LOGIN_DRAFT")}</span>
      <LoginLink onClick={saveDraft} className="font-medium underline">
        {t("NAV.LOG_IN")}
      </LoginLink>
      <LoginLink
        onClick={saveDraft}
        ctaLocation="hero"
        className="font-medium underline"
      >
        {t("AUTH.REGISTER.BUTTON")}
      </LoginLink>
    </div>
  );
}
