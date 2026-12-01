"use client";

import { extensionsOpenAtom } from "../agent/extensions-store";
import { ConversationSearch } from "./conversation-list";
import { chatLoginRequiredAtom } from "../login-bar";
import { Icon } from "@/components/ui/icon";
import { openRpTabAtom } from "@/components/pages/sidebar/chat/rp/rp-dialogs";
import { useRouter } from "@/i18n/navigation";
import { useAui } from "@assistant-ui/react";
import { ComposerAgentToggle } from "../agent/agent-toggle";
import {
  builtinLoadoutsAtom,
  chatAgentModeAtom,
  chatLoadoutAtom,
  convIdAtom,
} from "@/store/chat-store";
import { useAtomValue, useSetAtom } from "jotai";
import { useTranslations } from "next-intl";

export function WorkspaceSidebarHeader() {
  const t = useTranslations();
  const openExtensions = useSetAtom(extensionsOpenAtom);
  const open = useSetAtom(openRpTabAtom);
  const requireLogin = useSetAtom(chatLoginRequiredAtom);
  const aui = useAui();
  const router = useRouter();
  const agent = useAtomValue(chatAgentModeAtom).on;
  const selected =
    useAtomValue(builtinLoadoutsAtom)[useAtomValue(convIdAtom) ?? "draft"];
  const loadout = useAtomValue(chatLoadoutAtom);
  return (
    <nav className="flex flex-col gap-2 px-3 pt-3 group-data-[collapsible=icon]:px-1">
      <ComposerAgentToggle />
      <div className="flex flex-col gap-2 group-data-[collapsible=icon]:hidden">
        <button
          type="button"
          className="border-primary/25 bg-primary/5 text-primary hover:bg-accent flex min-h-10 items-center gap-2 rounded-none border px-2 text-sm font-medium"
          onClick={() => {
            requireLogin(false);
            aui.threads().switchToNewThread();
            router.push("/chat");
          }}
        >
          <Icon name="plus" className="size-4" />
          {t(agent ? "CHAT.LIBRARY.NEW_TASK" : "CHAT.NEW_CONVERSATION")}
        </button>
        <ConversationSearch />
        {agent && (
          <button
            type="button"
            className="border-primary/30 bg-primary/5 text-primary hover:bg-accent flex min-h-12 items-center gap-2 rounded-none border px-3 text-sm font-medium"
            onClick={() => openExtensions(true)}
          >
            <Icon name="wrench" className="size-4" />
            {t("CHAT.EXTENSIONS.TITLE")}
          </button>
        )}
        {!agent && (
          <button
            type="button"
            className="border-primary/30 bg-primary/5 text-primary hover:bg-accent flex min-h-12 items-center gap-2 rounded-none border px-3 text-sm font-medium"
            title={
              t("RP.SIDEBAR_TAB_CHARACTERS") +
              " / " +
              t("RP.SIDEBAR_TAB_PRESETS")
            }
            onClick={() => open("characters")}
          >
            <Icon name="users" className="size-4" />
            {t("CHAT.LIBRARY.TITLE")}
            {(selected?.role ||
              selected?.preset ||
              loadout.characterIds.length > 0 ||
              loadout.presetId) && (
              <Icon name="check" className="ml-auto size-4" />
            )}
          </button>
        )}
      </div>
    </nav>
  );
}
