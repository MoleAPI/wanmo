"use client";

import { useAui } from "@assistant-ui/react";
import { LoginLink } from "@/components/elements/brand/login-link";
import { EmailLinkForm } from "@/components/pages/auth/email-link-form";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { AuthCardSkeleton } from "@/components/ui/glass-auth-card";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { useStatusQuery } from "@/hooks/ops/status-hook";
import { useRouter } from "@/i18n/navigation";
import { trackEvent } from "@/lib/analytics";
import { AUTH_REDIRECT_COOKIE } from "@/lib/config/constants";
import { resumeGuestChat } from "@/lib/db/client/client";
import { currentPathForRedirect } from "@/lib/utils/client";
import { chatStore } from "@/store/chat-store";
import { setCookie } from "cookies-next/client";
import { atom, useAtom } from "jotai";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { saveChatDraft, type PendingChat } from "./chat-draft";
import type { EarlyEmail } from "./early-send";

export const chatLoginRequiredAtom = atom<
  boolean | (PendingChat & { initialEmail?: string; earlyEmail?: EarlyEmail })
>(false);

export function ChatLoginDialog() {
  const t = useTranslations();
  const [required, setRequired] = useAtom(chatLoginRequiredAtom);
  const auth = useAuthQuery();
  const status = useStatusQuery();
  const router = useRouter();
  const aui = useAui();
  const open = !!required && !auth.data;
  useEffect(() => {
    if (open) trackEvent("chat_login_open", {});
  }, [open]);
  useEffect(() => () => setRequired(false), [setRequired]);

  if (!open) return null;

  function save(verified = false, userId?: number) {
    try {
      const pending =
        verified && typeof required === "object" ? required : undefined;
      saveChatDraft(
        sessionStorage,
        pending?.text ?? aui.composer().getState().text,
        pending && {
          text: pending.text,
          model: pending.model,
          convId: pending.convId,
          expires: pending.expires,
          userId,
        },
      );
      return pending;
    } catch {
      /* Without tab storage, never schedule an automatic send. */
    }
  }

  return (
    <Dialog open onOpenChange={(next) => !next && setRequired(false)}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto overscroll-contain p-0">
        <DialogTitle className="sr-only">{t("NAV.LOG_IN")}</DialogTitle>
        {status.isPending ? (
          <AuthCardSkeleton />
        ) : status.data?.email_link_login ? (
          <EmailLinkForm
            earlyEmail={
              typeof required === "object" ? required.earlyEmail : undefined
            }
            initialEmail={
              typeof required === "object" ? required.initialEmail : undefined
            }
            onChatVerified={async (userId) => {
              const current = () =>
                chatStore.get(chatLoginRequiredAtom) === required;
              if (!current()) return false;
              const pending = save(true, userId);
              trackEvent("chat_login_verified", {});
              if (!userId || !pending || pending.convId !== null) return false;
              try {
                return await resumeGuestChat(userId, current);
              } catch {
                return false;
              }
            }}
            onPassword={() => {
              save();
              setCookie(AUTH_REDIRECT_COOKIE, currentPathForRedirect(), {
                maxAge: 600,
              });
              router.push({ pathname: "/login", query: { mode: "password" } });
            }}
          />
        ) : (
          <div className="flex flex-col gap-4 p-8 text-center">
            {t("CHAT.LOGIN_DRAFT")}
            <LoginLink onClick={() => save()} className="underline">
              {t("NAV.LOG_IN")}
            </LoginLink>
            <LoginLink
              onClick={() => save()}
              ctaLocation="hero"
              className="underline"
            >
              {t("AUTH.REGISTER.BUTTON")}
            </LoginLink>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
