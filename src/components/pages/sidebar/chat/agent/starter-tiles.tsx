"use client";

import { Link } from "@/i18n/navigation";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { useLoginRedirect } from "@/hooks/auth/use-login-redirect";
import { AGENT_TOOL_NAMES } from "@/components/pages/sidebar/chat/runtime/tools/registry";
import { chatModelPickerOpenAtom, setAgentModeAtom } from "@/store/chat-store";
import { useSetAtom } from "jotai";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useAgentModeSupported } from "./agent-toggle";
import {
  STARTER_TILE_CLASS,
  STARTER_TILES,
  StarterTileContent,
} from "./starter-tile";

function focusComposer() {
  document.querySelector<HTMLTextAreaElement>(".aui-composer-input")?.focus();
}

// Empty-state starters for the AI Workspace.
export function WorkspaceStarterTiles() {
  const t = useTranslations();
  const signedIn = !!useAuthQuery().data;
  const loginRedirect = useLoginRedirect();
  const setAgentMode = useSetAtom(setAgentModeAtom);
  const openModelPicker = useSetAtom(chatModelPickerOpenAtom);
  const supported = useAgentModeSupported();

  const startAgent = () => {
    if (!signedIn) return loginRedirect("/chat");
    if (!supported) {
      toast.info(t("CHAT.AGENT.NEEDS_TOOLS"));
      openModelPicker(true);
      return;
    }
    setAgentMode({ on: true, agentTools: AGENT_TOOL_NAMES });
    focusComposer();
  };

  return (
    <div className="grid w-full max-w-[44rem] grid-cols-1 gap-2 @2xl:grid-cols-3">
      {STARTER_TILES.map((tile) =>
        tile.id === "import" ? (
          <Link
            key={tile.id}
            href="/chat/presets"
            className={STARTER_TILE_CLASS}
          >
            <StarterTileContent icon={tile.icon} label={t(tile.label)} />
          </Link>
        ) : (
          <button
            key={tile.id}
            type="button"
            className={STARTER_TILE_CLASS}
            onClick={
              tile.id === "agent" ? startAgent : () => openModelPicker(true)
            }
          >
            <StarterTileContent icon={tile.icon} label={t(tile.label)} />
          </button>
        ),
      )}
    </div>
  );
}
