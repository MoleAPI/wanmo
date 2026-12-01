"use client";

import { Button } from "@/components/ui/button";
import { useCreateCharacterMutation } from "@/hooks/ai/rp/characters";
import {
  generatedCharacterCards,
  parseGeneratedCharacterCard,
} from "@/lib/ai/rp/character-card";
import { downloadBlob } from "@/lib/utils/client";
import { chatAgentModeAtom } from "@/store/chat-store";
import { useAuiState } from "@assistant-ui/react";
import { useAtomValue } from "jotai";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { toast } from "sonner";

export function GeneratedCardActions() {
  const t = useTranslations();
  const agent = useAtomValue(chatAgentModeAtom).on;
  const text = useAuiState((s) =>
    s.message.content
      .flatMap((part) => (part.type === "text" ? [part.text] : []))
      .join("\n"),
  );
  const running = useAuiState((s) => s.message.status?.type === "running");
  const create = useCreateCharacterMutation();
  const cards = useMemo(() => generatedCharacterCards(text), [text]);
  if (agent || running || !cards.length) return null;
  return (
    <div className="mx-4 flex flex-wrap gap-2">
      {cards.map((card, index) => (
        <div key={index} className="flex flex-wrap gap-1">
          <Button
            size="sm"
            variant="outline"
            disabled={create.isPending}
            onClick={() => {
              const body = parseGeneratedCharacterCard(card.json);
              if (!body) {
                toast.error(t("ERRORS.CARD_FILE_INVALID"));
                return;
              }
              create.mutate(
                { body },
                { onError: () => toast.error(t("ERRORS.CARD_FILE_INVALID")) },
              );
            }}
          >
            {t("CHAT.LIBRARY.IMPORT_GENERATED")}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() =>
              downloadBlob(
                new Blob([card.json], { type: "application/json" }),
                "character.json",
              )
            }
          >
            {t("CHAT.LIBRARY.EXPORT_JSON")}
          </Button>
        </div>
      ))}
    </div>
  );
}
