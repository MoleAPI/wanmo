"use client";

import { useImportCharacterCardMutation } from "@/hooks/ai/rp/characters";
import { useImportPresetMutation } from "@/hooks/ai/rp/presets";
import { readJsonFile } from "@/hooks/ai/rp/factory";
import { useImportCardFromFileMutation } from "@/hooks/ai/rp/cards";
import { roleImportKind } from "./role-import-kind";
import { chatAgentModeAtom, chatStore } from "@/store/chat-store";
import { rec } from "@/lib/utils/base";
import { handleError, pickFile } from "@/lib/utils/client";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useEffect, useEffectEvent } from "react";

export function useRoleImport() {
  const t = useTranslations();
  const character = useImportCharacterCardMutation();
  const preset = useImportPresetMutation();
  const card = useImportCardFromFileMutation();
  const importFile = async (file: File) => {
    if (chatStore.get(chatAgentModeAtom).on) return;
    if (file.size > 20 * 1024 * 1024) {
      toast.error(t("ERRORS.CARD_FILE_INVALID"));
      return;
    }
    let data: Record<string, unknown> | null = null;
    if (/\.json$/i.test(file.name)) {
      try {
        data =
          rec(await readJsonFile(file, t("ERRORS.CARD_FILE_INVALID"))) ?? null;
      } catch (error) {
        handleError(error, t);
        return;
      }
    }
    const success = () => toast.success(t("COMMON.SAVED"));
    if (roleImportKind(data) === "card")
      card.mutate(file, { onSuccess: success });
    else if (roleImportKind(data) === "preset")
      preset.mutate(file, { onSuccess: success });
    else character.mutate(file);
  };
  return {
    importFile,
    pick: () =>
      pickFile(".json,.png,.webp,.charx", (file) => void importFile(file)),
  };
}

export function RoleDropImport() {
  const importer = useRoleImport();
  const importFile = useEffectEvent(importer.importFile);
  useEffect(() => {
    const over = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
    };
    const drop = (event: DragEvent) => {
      if (!event.dataTransfer?.files.length) return;
      const files = [...event.dataTransfer.files];
      if (
        (event.target as Element).closest(".aui-composer-root") &&
        !files.every((file) => /\.(json|charx)$/i.test(file.name))
      ) return;
      event.stopPropagation();
      event.preventDefault();
      for (const file of event.dataTransfer.files) void importFile(file);
    };
    window.addEventListener("dragover", over);
    window.addEventListener("drop", drop, true);
    return () => {
      window.removeEventListener("dragover", over);
      window.removeEventListener("drop", drop, true);
    };
  }, []);
  return null;
}
