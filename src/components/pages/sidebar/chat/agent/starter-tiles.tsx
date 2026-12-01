"use client";

import { useAui } from "@assistant-ui/react";
import { useTranslations } from "next-intl";
import { useSetAtom } from "jotai";
import { chatModelPickerOpenAtom } from "@/store/chat-store";
import { useRoleImport } from "../role-import";
import { chatLoginRequiredAtom } from "../login-bar";
import { useAuthQuery } from "@/hooks/auth/auth-hook";

export function WorkspaceStarterTiles() {
  const t = useTranslations();
  const aui = useAui();
  const picker = useSetAtom(chatModelPickerOpenAtom);
  const importer = useRoleImport();
  const requireLogin = useSetAtom(chatLoginRequiredAtom);
  const auth = useAuthQuery();
  return (
    <div className="w-full max-w-xl">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {(["1", "2", "3", "4", "5", "6"] as const).map((key) => (
          <button
            key={key}
            type="button"
            className="hover:bg-accent min-h-11 rounded-none border px-3 py-2 text-sm"
            onClick={() => {
              aui.composer().setText(t(`CHAT.SHORTCUTS.${key}`));
              document
                .querySelector<HTMLTextAreaElement>(".aui-composer-input")
                ?.focus();
              if (!auth.data) requireLogin(true);
            }}
          >
            {t(`CHAT.SHORTCUTS.${key}`)}
          </button>
        ))}
      </div>
      <div className="text-muted-foreground mt-4 flex justify-center gap-4 text-xs">
        <button
          type="button"
          className="hover:underline"
          onClick={() => picker(true)}
        >
          {t("CHAT.WELCOME.COMPARE")}
        </button>
        <button
          type="button"
          className="hover:underline"
          onClick={importer.pick}
        >
          {t("RP.CHARACTERS_IMPORT")}
        </button>
      </div>
    </div>
  );
}
