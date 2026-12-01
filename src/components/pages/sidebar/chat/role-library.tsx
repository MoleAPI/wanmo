"use client";

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useCharactersQuery } from "@/hooks/ai/rp/characters";
import { usePresetsQuery } from "@/hooks/ai/rp/presets";
import {
  useChatBindingsQuery,
  useUpdateChatBindingsMutation,
  useUpdateChatSettingsMutation,
} from "@/hooks/ai/rp/conversations";
import { chatLoadoutAtom } from "@/store/chat-store";
import { useAuiState } from "@assistant-ui/react";
import { useAtom } from "jotai";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ChatLoadout } from "./chat-loadout";
import { CharacterList } from "./rp/character/list";

export function RoleLibrary({ onClose }: { onClose: () => void }) {
  const t = useTranslations();
  const [tab, setTab] = useState<"characters" | "presets">("characters");
  const [editing, setEditing] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const chars = useCharactersQuery().data ?? [];
  const presets = usePresetsQuery().data ?? [];
  const [loadout, setLoadout] = useAtom(chatLoadoutAtom);
  const convId = useAuiState((s) => s.threadListItem?.remoteId);
  const bindings = useChatBindingsQuery(convId ?? undefined).data;
  const updateBindings = useUpdateChatBindingsMutation();
  const updateSettings = useUpdateChatSettingsMutation();
  const [search, setSearch] = useState("");
  return (
    <>
      <Dialog
        open={!editing && !advanced}
        onOpenChange={(open) => {
          if (!open && !advanced && !editing) onClose();
        }}
      >
        <DialogContent className="flex max-h-[85dvh] flex-col overflow-y-auto sm:max-w-2xl">
          <DialogTitle>{t("RP.SIDEBAR_TAB_CHARACTERS")}</DialogTitle>
          <div className="flex gap-2" role="tablist">
            {(["characters", "presets"] as const).map((value) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={value === tab}
                className="aria-selected:bg-muted min-h-10 rounded-none border px-4"
                onClick={() => setTab(value)}
              >
                {t(
                  value === "characters"
                    ? "RP.SIDEBAR_TAB_CHARACTERS"
                    : "RP.SIDEBAR_TAB_PRESETS",
                )}
              </button>
            ))}
          </div>
          <input
            aria-label={t("COMMON.SEARCH")}
            placeholder={t("COMMON.SEARCH")}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="bg-background min-h-10 rounded-none border px-3"
          />
          <div className="flex flex-col gap-2" role="tabpanel">
            {(tab === "characters" ? chars : presets)
              .filter((item) =>
                item.name.toLowerCase().includes(search.toLowerCase()),
              )
              .map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="hover:bg-accent min-h-11 rounded-none border px-4 py-3 text-left text-sm"
                  onClick={() => {
                    if (tab === "characters") {
                      if (convId)
                        updateBindings.mutate({
                          convId,
                          body: {
                            characters: [{ characterId: item.id }],
                            lorebookIds:
                              bindings?.lorebooks.map(
                                (book) => book.lorebookId,
                              ) ?? [],
                          },
                        });
                      else setLoadout({ ...loadout, characterIds: [item.id] });
                    } else if (convId)
                      updateSettings.mutate({
                        convId,
                        body: { presetId: item.id },
                      });
                    else setLoadout({ ...loadout, presetId: item.id });
                    onClose();
                  }}
                >
                  {item.name}
                </button>
              ))}
          </div>
          <button
            type="button"
            className="min-h-10 rounded-none border px-4 text-sm"
            onClick={() => setAdvanced(true)}
          >
            {t("CHAT.STUDIO.SETTINGS")}
          </button>
        </DialogContent>
      </Dialog>
      <Sheet open={advanced} onOpenChange={setAdvanced}>
        <SheetContent className="overflow-y-auto p-6">
          <SheetTitle>{t("CHAT.STUDIO.SETTINGS")}</SheetTitle>
          <ChatLoadout />
          <button
            type="button"
            className="mt-3 min-h-10 rounded-none border px-4 text-sm"
            onClick={() => { setAdvanced(false); setEditing(true); }}
          >
            {t("COMMON.EDIT")}
          </button>
        </SheetContent>
      </Sheet>
      {editing && <CharacterList open onOpenChange={() => setEditing(false)} />}
    </>
  );
}
