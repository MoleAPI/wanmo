"use client";

import { Button } from "@/components/ui/button";
import { useCreateCharacterMutation } from "@/hooks/ai/rp/characters";
import { useCreatePresetMutation } from "@/hooks/ai/rp/presets";
import {
  useChatBindingsQuery,
  useChatSettingsQuery,
  useUpdateChatBindingsMutation,
  useUpdateChatSettingsMutation,
} from "@/hooks/ai/rp/conversations";
import { generatedCards } from "@/lib/ai/rp/generated-preset";
import { downloadBlob } from "@/lib/utils/client";
import {
  builtinLoadoutsAtom,
  chatAgentModeAtom,
  chatLoadoutAtom,
} from "@/store/chat-store";
import { useAuiState } from "@assistant-ui/react";
import { useAtom, useAtomValue, useStore } from "jotai";
import { useTranslations } from "next-intl";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { enableGeneratedCard } from "./generated-card-enable";

function CardActions({
  card,
}: {
  card: ReturnType<typeof generatedCards>[number];
}) {
  const t = useTranslations();
  const createCharacter = useCreateCharacterMutation();
  const createPreset = useCreatePresetMutation();
  const updateBindings = useUpdateChatBindingsMutation();
  const updateSettings = useUpdateChatSettingsMutation();
  const convId = useAuiState((s) => s.threadListItem?.remoteId);
  const bindings = useChatBindingsQuery(convId ?? undefined);
  const store = useStore();
  const [loadout, setLoadout] = useAtom(chatLoadoutAtom);
  const settings = useChatSettingsQuery(convId ?? undefined);
  const [, setBuiltins] = useAtom(builtinLoadoutsAtom);
  const [savedId, setSavedId] = useState<string | null>(null);
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const active =
    !!savedId &&
    (card.kind === "character"
      ? convId
        ? !!bindings.data?.characters.some(
            (item) => item.characterId === savedId && item.isActive,
          )
        : loadout.characterIds.includes(savedId)
      : (convId ? settings.data?.presetId : loadout.presetId) === savedId);
  const save = async (enable: boolean) => {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    try {
      let id = savedId;
      if (!id) {
        const create =
          card.kind === "character" ? createCharacter : createPreset;
        id = (await create.mutateAsync({ body: card.body })).id;
        setSavedId(id);
      }
      if (enable) {
        await enableGeneratedCard(card.kind, id, {
          convId,
          setLoadout: (update) =>
            setLoadout(update(store.get(chatLoadoutAtom))),
          lorebookIds:
            bindings.data?.lorebooks.map((book) => book.lorebookId) ?? [],
          updateBindings: updateBindings.mutateAsync,
          updateSettings: updateSettings.mutateAsync,
          clearBuiltin: (field) =>
            setBuiltins((current) => ({
              ...current,
              [convId ?? "draft"]: {
                ...current[convId ?? "draft"],
                [field]: undefined,
              },
            })),
        });
        toast.success(t("CHAT.LIBRARY.ACTIVE"));
      }
    } catch {
      // Mutation hooks show the storage error; keep savedId so retry never duplicates it.
    } finally {
      busy.current = false;
      setPending(false);
    }
  };
  return (
    <div
      className="flex flex-wrap items-center gap-1"
      role="group"
      aria-label={String(card.body.name)}
    >
      <span className="text-muted-foreground mr-1 text-xs">
        {card.body.name}
      </span>
      <Button
        size="sm"
        variant={active ? "secondary" : "default"}
        disabled={
          active ||
          pending ||
          (!!convId && (bindings.isPending || bindings.isError))
        }
        onClick={() => void save(true)}
      >
        {t(active ? "CHAT.LIBRARY.ACTIVE" : "CHAT.LIBRARY.SAVE_ENABLE")}
      </Button>
      <Button
        size="sm"
        variant="outline"
        disabled={pending || !!savedId}
        onClick={() => void save(false)}
      >
        {t(savedId ? "COMMON.SAVED" : "CHAT.LIBRARY.SAVE_ONLY")}
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onClick={() =>
          downloadBlob(
            new Blob([card.json], { type: "application/json" }),
            card.kind === "character" ? "character.json" : "preset.json",
          )
        }
      >
        {t("CHAT.LIBRARY.EXPORT_JSON")}
      </Button>
    </div>
  );
}

export function GeneratedCardActions() {
  const agent = useAtomValue(chatAgentModeAtom).on;
  const text = useAuiState((s) =>
    s.message.content
      .flatMap((part) => (part.type === "text" ? [part.text] : []))
      .join("\n"),
  );
  const running = useAuiState((s) => s.message.status?.type === "running");
  const cards = useMemo(() => generatedCards(text), [text]);
  if (agent || running || !cards.length) return null;
  return (
    <div className="mx-4 flex flex-col gap-2">
      {cards.map((card, index) => (
        <CardActions key={index + card.json} card={card} />
      ))}
    </div>
  );
}
