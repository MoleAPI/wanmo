"use client";

import { extensionsOpenAtom } from "../agent/extensions-store";
import { ConversationSearch } from "./conversation-list";
import { chatLoginRequiredAtom } from "../login-bar";
import {
  useChatBindingsQuery,
  useChatSettingsQuery,
} from "@/hooks/ai/rp/conversations";
import { NONE_VALUE } from "@/lib/config/constants";
import { Icon } from "@/components/ui/icon";
import { openRpTabAtom } from "@/components/pages/sidebar/chat/rp/rp-dialogs";
import { useRouter } from "@/i18n/navigation";
import { useAui, useAuiState } from "@assistant-ui/react";
import { ComposerAgentToggle } from "../agent/agent-toggle";
import {
  builtinLoadoutsAtom,
  chatAgentModeAtom,
  chatLoadoutAtom,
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
  const convId = useAuiState((s) => s.threadListItem?.remoteId);
  const selected = useAtomValue(builtinLoadoutsAtom)[convId ?? "draft"];
  const bindings = useChatBindingsQuery(convId ?? undefined).data;
  const settings = useChatSettingsQuery(convId ?? undefined).data;
  const loadout = useAtomValue(chatLoadoutAtom);
  return (
    <nav
      data-tour="chat-sidebar-controls"
      className="flex flex-col gap-2 px-3 pt-3 group-data-[collapsible=icon]:px-1"
    >
      <ComposerAgentToggle />
      <div className="flex flex-col gap-2 group-data-[collapsible=icon]:hidden">
        {agent && (
          <button
            type="button"
            className="border-border bg-muted/40 hover:bg-accent flex min-h-10 items-center gap-2 rounded-none border px-3 text-sm font-medium"
            onClick={() => openExtensions(true)}
          >
            <Icon name="wrench" className="size-4" />
            {t("CHAT.EXTENSIONS.TITLE")}
          </button>
        )}
        {!agent && (
          <div className="grid grid-cols-2 gap-2">
            {(["characters", "presets"] as const).map((tab) => {
              const presetId = convId ? settings?.presetId : loadout.presetId;
              const active =
                tab === "characters"
                  ? !!selected?.role ||
                    (convId
                      ? !!bindings?.characters.some((item) => item.isActive)
                      : loadout.characterIds.length > 0)
                  : !!selected?.preset ||
                    (!!presetId && presetId !== NONE_VALUE);
              return (
                <button
                  key={tab}
                  type="button"
                  aria-pressed={active}
                  className="border-border bg-muted/40 hover:bg-accent flex min-h-10 items-center justify-center gap-2 rounded-none border px-2 text-sm"
                  onClick={() => open(tab)}
                >
                  <Icon
                    name={tab === "characters" ? "users" : "sliders-horizontal"}
                    className="size-4 shrink-0"
                  />
                  {t(
                    tab === "characters"
                      ? "RP.CHARACTERS_TITLE"
                      : "RP.PRESETS_TITLE",
                  )}
                  {active && <Icon name="check" className="size-3 shrink-0" />}
                </button>
              );
            })}
          </div>
        )}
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
      </div>
    </nav>
  );
}
