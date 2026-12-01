"use client";

import { ConversationSearch } from "./conversation-list";
import { chatLoginRequiredAtom } from "../login-bar";
import { Icon } from "@/components/ui/icon";
import { openRpTabAtom } from "@/components/pages/sidebar/chat/rp/rp-dialogs";
import { useRouter } from "@/i18n/navigation";
import { useAui } from "@assistant-ui/react";
import { useSetAtom } from "jotai";
import { useTranslations } from "next-intl";

export function WorkspaceSidebarHeader() {
  const t = useTranslations();
  const open = useSetAtom(openRpTabAtom);
  const requireLogin = useSetAtom(chatLoginRequiredAtom);
  const aui = useAui();
  const router = useRouter();
  return (
    <nav className="flex flex-col gap-1 px-3 pt-3 group-data-[collapsible=icon]:hidden">
      <button
        type="button"
        className="border-primary/25 bg-primary/5 text-primary hover:bg-accent flex min-h-10 items-center gap-2 rounded-none border px-2 text-sm font-medium"
        onClick={() => {
          requireLogin(false);
          aui.threads().switchToNewThread();
          router.push("/chat");
        }}
      >
        <Icon name="square-pen" className="size-4" />
        {t("CHAT.NEW_CONVERSATION")}
      </button>
      <ConversationSearch />
      <button
        type="button"
        className="hover:bg-accent flex min-h-10 items-center gap-2 rounded-none px-2 text-sm"
        onClick={() => open("characters")}
      >
        <Icon name="users" className="size-4" />
        {t("RP.SIDEBAR_TAB_CHARACTERS")}
      </button>
    </nav>
  );
}
