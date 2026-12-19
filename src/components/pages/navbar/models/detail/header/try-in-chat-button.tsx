"use client";

import { Icon } from "@/components/ui/icon";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { useHydrated } from "@/hooks/ui/use-hydrated";
import { useRouter } from "@/i18n/navigation";
import { trackEvent } from "@/lib/analytics";
import { AUTH_REDIRECT_COOKIE } from "@/lib/config/constants";
import { cn } from "@/lib/utils";
import { chooseChatModelAtom } from "@/store/chat-store";
import { useSetAtom } from "jotai";
import { setCookie } from "cookies-next";
import {
  chatHrefForModel,
  chatPathForModel,
} from "@/components/pages/sidebar/chat/model-from-url";

export function TryInChatButton(props: {
  modelName: string;
  label: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const authQuery = useAuthQuery();
  const setChatModel = useSetAtom(chooseChatModelAtom);
  const hydrated = useHydrated();
  const isLoggedIn = hydrated && !!authQuery.data;

  // /chat?model=<id> selects the model on arrival (chat.tsx), so the handoff
  // survives the login round trip and a reload, not only this tab's store.
  function handleClick() {
    setChatModel(props.modelName);
    if (isLoggedIn) {
      router.push(chatHrefForModel(props.modelName));
    } else {
      trackEvent("cta_register_click", { location: "models" });
      setCookie(AUTH_REDIRECT_COOKIE, chatPathForModel(props.modelName), {
        maxAge: 300,
      });
      router.push("/login");
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={props.disabled}
      className={cn(
        "matrix-cta inline-flex h-10 items-center gap-2 rounded-md px-4 text-sm font-semibold transition-colors",
        props.disabled && "cursor-not-allowed opacity-50",
      )}
    >
      <Icon name="message-square" className="size-4" />
      {props.label}
    </button>
  );
}
