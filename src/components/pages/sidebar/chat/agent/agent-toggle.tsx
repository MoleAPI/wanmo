"use client";

import { chatLoginRequiredAtom } from "../login-bar";
import {
  AGENT_TOOL_NAMES,
  modelSupportsTools,
} from "@/components/pages/sidebar/chat/runtime/tools/registry";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { useModelDetailQuery } from "@/hooks/models/pricing-hook";
import { useHydrated } from "@/hooks/ui/use-hydrated";
import { isCustomModelId } from "@/lib/ai/chat/custom-provider-id";
import { cn } from "@/lib/utils";
import {
  chatAgentModeAtom,
  chatModelAtom,
  setAgentModeAtom,
} from "@/store/chat-store";
import { useAtomValue, useSetAtom } from "jotai";
import { useTranslations } from "next-intl";

/** Whether the active chat model can run Agent Mode's tool loop. */
export function useAgentModeSupported(): boolean {
  const model = useAtomValue(chatModelAtom);
  const custom = !!model && isCustomModelId(model);
  // Same query key the transport's getModelInfo reads, so no extra request.
  const detail = useModelDetailQuery(model && !custom ? model : null);
  return custom || modelSupportsTools(detail.data);
}

// Agent Mode Phase 1: a preset over web search + the built-in tools. Signed-in
// only, like the tools it switches on.
export function ComposerAgentToggle() {
  const t = useTranslations();
  const hydrated = useHydrated();
  const authQuery = useAuthQuery();
  const agentMode = useAtomValue(chatAgentModeAtom);
  const setAgentMode = useSetAtom(setAgentModeAtom);
  const supported = useAgentModeSupported();
  const requireLogin = useSetAtom(chatLoginRequiredAtom);
  if (!hydrated) return null;

  // Turning it off always works, even after switching to a tool-less model.
  const blocked = !agentMode.on && !supported;
  const tooltip = blocked
    ? t("CHAT.AGENT.NEEDS_TOOLS")
    : agentMode.on
      ? t("CHAT.AGENT.ON")
      : t("CHAT.AGENT.OFF");

  return (
    <div className="bg-muted flex rounded-none p-0.5 text-xs">
      <button
        type="button"
        className={cn(
          "rounded-none px-2 py-1.5",
          !agentMode.on && "bg-background shadow-sm",
        )}
        aria-pressed={!agentMode.on}
        onClick={() =>
          setAgentMode({ on: false, agentTools: AGENT_TOOL_NAMES })
        }
      >
        {t("NAV.CHAT")}
      </button>
      <button
        type="button"
        title={tooltip}
        className={cn(
          "rounded-none px-2 py-1.5",
          agentMode.on && "bg-background shadow-sm",
        )}
        aria-pressed={agentMode.on}
        onClick={() => {
          if (!authQuery.data) {
            requireLogin(true);
            return;
          }
          if (blocked) return;
          setAgentMode({ on: true, agentTools: AGENT_TOOL_NAMES });
        }}
      >
        {t("CHAT.AGENT.TOGGLE")}
      </button>
    </div>
  );
}
