"use client";

import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import {
  useCharactersQuery,
  useCreateCharacterMutation,
} from "@/hooks/ai/rp/characters";
import {
  usePresetsQuery,
  useCreatePresetMutation,
} from "@/hooks/ai/rp/presets";
import {
  useChatBindingsQuery,
  useUpdateChatBindingsMutation,
  useUpdateChatSettingsMutation,
} from "@/hooks/ai/rp/conversations";
import {
  builtinLoadoutsAtom,
  chatLoadoutAtom,
  chatAgentModeAtom,
} from "@/store/chat-store";
import { useAui, useAuiState } from "@assistant-ui/react";
import { useAtom, useAtomValue } from "jotai";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { TranslationKey } from "@/lib/config/constants";
import { CharacterList } from "./rp/character/list";
import { PresetsPage } from "./rp/preset/page";
import { BUILTIN_PRESETS, BUILTIN_ROLES } from "./builtin-loadout";
import { useRoleImport } from "./role-import";
import { CharacterEditor } from "./rp/character/editor";
import { PresetForm } from "./rp/preset/form";

export function RoleLibrary({
  onClose,
  initialTab = "characters",
}: {
  onClose: () => void;
  initialTab?: "characters" | "presets";
}) {
  const t = useTranslations();
  const aui = useAui();
  const agent = useAtomValue(chatAgentModeAtom).on;
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tab, setTab] = useState<"characters" | "presets">(initialTab);
  const [editing, setEditing] = useState(false);
  const [search, setSearch] = useState("");
  const chars = useCharactersQuery().data ?? [];
  const presets = usePresetsQuery().data ?? [];
  const [loadout, setLoadout] = useAtom(chatLoadoutAtom);
  const [builtins, setBuiltins] = useAtom(builtinLoadoutsAtom);
  const convId = useAuiState((s) => s.threadListItem?.remoteId);
  const key = convId ?? "draft";
  const selected = builtins[key] ?? {};
  const bindings = useChatBindingsQuery(convId ?? undefined).data;
  const updateBindings = useUpdateChatBindingsMutation();
  const updateSettings = useUpdateChatSettingsMutation();
  const createCharacter = useCreateCharacterMutation();
  const createPreset = useCreatePresetMutation();
  const importer = useRoleImport();
  const field = tab === "characters" ? "role" : "preset";
  const copyBusy = createCharacter.isPending || createPreset.isPending;
  return (
    <>
      <Dialog
        open={!editing && !editingId}
        onOpenChange={(open) => {
          if (!open && !editing && !editingId) onClose();
        }}
      >
        <DialogContent className="flex max-h-[85dvh] flex-col overflow-y-auto rounded-none sm:max-w-2xl">
          <DialogTitle>{t("CHAT.LIBRARY.TITLE")}</DialogTitle>
          <DialogDescription>{t("CHAT.LIBRARY.INTRO")}</DialogDescription>
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="flex gap-2"
              role="tablist"
              aria-label={t("CHAT.LIBRARY.TITLE")}
            >
              {(["characters", "presets"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={value === tab}
                  className="aria-selected:bg-primary aria-selected:text-primary-foreground min-h-10 rounded-none border px-4"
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
            <Button
              variant="outline"
              className="ml-auto rounded-none"
              onClick={() => setEditing(true)}
            >
              <Icon name="settings" className="size-4" />
              {t("CHAT.LIBRARY.MANAGE")}
            </Button>
            <Button
              variant="outline"
              className="rounded-none"
              onClick={importer.pick}
            >
              <Icon name="upload" className="size-4" />
              {t(
                tab === "characters"
                  ? "RP.CHARACTERS_IMPORT"
                  : "RP.PRESETS_IMPORT",
              )}
            </Button>
          </div>
          {!agent && (
            <Button
              variant="outline"
              onClick={() => {
                aui
                  .composer()
                  .setText(
                    t(
                      tab === "characters"
                        ? "CHAT.LIBRARY.GENERATE_PROMPT"
                        : "CHAT.LIBRARY.GENERATE_PRESET_PROMPT",
                    ),
                  );
                onClose();
              }}
            >
              <Icon name="sparkles" className="size-4" />
              {t(
                tab === "characters"
                  ? "CHAT.LIBRARY.GENERATE"
                  : "CHAT.LIBRARY.GENERATE_PRESET",
              )}
            </Button>
          )}
          <input
            aria-label={t("COMMON.SEARCH")}
            placeholder={t("COMMON.SEARCH")}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="bg-background min-h-10 rounded-none border px-3"
          />
          <div className="flex flex-col gap-2" role="tabpanel">
            {(tab === "characters" ? BUILTIN_ROLES : BUILTIN_PRESETS).map(
              (item) => {
                const name = t(
                  ("CHAT.LIBRARY." + item.id.toUpperCase()) as TranslationKey,
                );
                const description = t(
                  ("CHAT.LIBRARY." +
                    item.id.toUpperCase() +
                    "_DESC") as TranslationKey,
                );
                if (
                  !(name + description)
                    .toLocaleLowerCase()
                    .includes(search.toLocaleLowerCase())
                )
                  return null;
                const active = selected[field] === item.id;
                return (
                  <article
                    key={item.id}
                    className="space-y-1 rounded-none border px-3 py-2"
                  >
                    <div className="flex items-center gap-2">
                      <h3 className="min-w-0 truncate text-sm font-medium">
                        {name}
                      </h3>
                      <span className="text-primary bg-primary/5 border-primary/25 shrink-0 border px-2 py-0.5 text-xs">
                        {t("CHAT.LIBRARY.BUILTIN")}
                      </span>
                      <div className="ml-auto flex shrink-0 gap-1">
                        <Button
                          className="rounded-none"
                          size="sm"
                          variant={active ? "outline" : "default"}
                          aria-pressed={active}
                          onClick={() => {
                            setBuiltins({
                              ...builtins,
                              [key]: { ...selected, [field]: item.id },
                            });
                          }}
                        >
                          {t(
                            active
                              ? "CHAT.LIBRARY.ACTIVE"
                              : "CHAT.LIBRARY.ENABLE",
                          )}
                        </Button>
                        <Button
                          className="rounded-none"
                          size="sm"
                          variant="ghost"
                          disabled={copyBusy}
                          onClick={() => {
                            const body = {
                              name,
                              description,
                              ...(tab === "characters"
                                ? { systemPrompt: item.prompt }
                                : { mainPrompt: item.prompt }),
                              ...(tab === "presets"
                                ? {
                                    ...("temperature" in item
                                      ? {
                                          temperature: item.temperature,
                                          topP: item.topP,
                                        }
                                      : {}),
                                  }
                                : {}),
                            };
                            if (tab === "characters")
                              createCharacter.mutate({ body });
                            else createPreset.mutate({ body });
                          }}
                        >
                          {t("COMMON.COPY")}
                        </Button>
                      </div>
                    </div>
                    <p
                      className="text-muted-foreground line-clamp-1 text-sm"
                      title={description}
                    >
                      {description}
                    </p>
                  </article>
                );
              },
            )}
            {(tab === "characters" ? chars : presets)
              .filter((item) =>
                item.name
                  .toLocaleLowerCase()
                  .includes(search.toLocaleLowerCase()),
              )
              .map((item) => (
                <article
                  key={item.id}
                  className="space-y-1 rounded-none border px-3 py-2"
                >
                  <div className="flex items-center gap-2">
                    <h3 className="min-w-0 truncate text-sm font-medium">
                      {item.name}
                    </h3>
                    <span className="text-muted-foreground shrink-0 border px-2 py-0.5 text-xs">
                      {t("CHAT.LIBRARY.CUSTOM")}
                    </span>
                    <div className="ml-auto flex shrink-0 gap-1">
                      <Button
                        size="sm"
                        onClick={() => {
                          setBuiltins({
                            ...builtins,
                            [key]: { ...selected, [field]: undefined },
                          });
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
                            else
                              setLoadout({
                                ...loadout,
                                characterIds: [item.id],
                              });
                          } else if (convId)
                            updateSettings.mutate({
                              convId,
                              body: { presetId: item.id },
                            });
                          else setLoadout({ ...loadout, presetId: item.id });
                          onClose();
                        }}
                      >
                        {t("CHAT.LIBRARY.ENABLE")}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditingId(item.id)}
                      >
                        {t("COMMON.EDIT")}
                      </Button>
                    </div>
                  </div>
                  <p
                    className="text-muted-foreground line-clamp-1 text-sm"
                    title={
                      ("description" in item
                        ? item.description
                        : item.mainPrompt) ?? ""
                    }
                  >
                    {("description" in item
                      ? item.description
                      : item.mainPrompt) || item.name}
                  </p>
                </article>
              ))}
          </div>
        </DialogContent>
      </Dialog>
      {editingId && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setEditingId(null);
          }}
        >
          <DialogContent className="max-h-[85dvh] overflow-y-auto rounded-none sm:max-w-3xl">
            <DialogTitle>{t("COMMON.EDIT")}</DialogTitle>
            {tab === "characters" ? (
              <CharacterEditor
                characterId={editingId}
                onSaved={() => setEditingId(null)}
              />
            ) : (
              <PresetForm
                editingId={editingId}
                onDone={() => setEditingId(null)}
              />
            )}
          </DialogContent>
        </Dialog>
      )}
      {editing &&
        (tab === "characters" ? (
          <CharacterList open onOpenChange={() => setEditing(false)} />
        ) : (
          <Dialog open onOpenChange={() => setEditing(false)}>
            <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-3xl">
              <DialogTitle>{t("RP.SIDEBAR_TAB_PRESETS")}</DialogTitle>
              <PresetsPage />
            </DialogContent>
          </Dialog>
        ))}
    </>
  );
}
