"use client";

import { Icon } from "@/components/ui/icon";
import {
  AGENT_TOOL_NAMES,
  modelSupportsTools,
} from "@/components/pages/sidebar/chat/runtime/tools/registry";
import {
  usePricingBrowseQuery,
  useModelDetailQuery,
} from "@/hooks/models/pricing-hook";
import { useHydrated } from "@/hooks/ui/use-hydrated";
import { isCustomModelId } from "@/lib/ai/chat/custom-provider-id";
import { cn } from "@/lib/utils";
import {
  chatAgentModeAtom,
  chatModelAtom,
  chooseChatModelAtom,
  setAgentModeAtom,
} from "@/store/chat-store";
import { useAtomValue, useSetAtom } from "jotai";
import { useTranslations } from "next-intl";
import { useState } from "react";

/** Whether the active chat model can run Agent Mode's tool loop. */
export function useAgentModeSupported(): boolean {
  const model = useAtomValue(chatModelAtom);
  const custom = !!model && isCustomModelId(model);
  // Same query key the transport's getModelInfo reads, so no extra request.
  const detail = useModelDetailQuery(model && !custom ? model : null);
  return (
    custom ||
    detail.isPending ||
    detail.isError ||
    modelSupportsTools(detail.data)
  );
}

// Mode selection is available before sign-in; requests keep their tool access checks.
export function ComposerAgentToggle() {
  const t = useTranslations();
  const hydrated = useHydrated();
  const agentMode = useAtomValue(chatAgentModeAtom);
  const setAgentMode = useSetAtom(setAgentModeAtom);
  const supported = useAgentModeSupported();
  if (!hydrated) return null;

  const blocked = !agentMode.on && !supported;
  const tooltip = blocked
    ? t("CHAT.AGENT.NEEDS_TOOLS")
    : agentMode.on
      ? t("CHAT.AGENT.ON")
      : t("CHAT.AGENT.OFF");

  return (
    <div className="space-y-2">
      <div className="flex w-full gap-1 rounded-none border p-1 text-sm group-data-[collapsible=icon]:flex-col">
        <button
          type="button"
          className={cn(
            "flex min-h-9 flex-1 items-center justify-center gap-2 rounded-none px-2 py-1.5",
            !agentMode.on && "bg-primary text-primary-foreground",
          )}
          aria-label={t("NAV.CHAT")}
          aria-pressed={!agentMode.on}
          onClick={() =>
            setAgentMode({ on: false, agentTools: AGENT_TOOL_NAMES })
          }
        >
          <Icon name="message-circle" className="size-4 shrink-0" />
          <span className="group-data-[collapsible=icon]:hidden">
            {t("NAV.CHAT")}
          </span>
        </button>
        <button
          type="button"
          title={tooltip}
          className={cn(
            "flex min-h-9 flex-1 items-center justify-center gap-2 rounded-none px-2 py-1.5",
            agentMode.on && "bg-primary text-primary-foreground",
          )}
          aria-label={t("CHAT.AGENT.TOGGLE")}
          aria-pressed={agentMode.on}
          onClick={() => {
            setAgentMode({ on: true, agentTools: AGENT_TOOL_NAMES });
          }}
        >
          <Icon name="wrench" className="size-4 shrink-0" />
          <span className="group-data-[collapsible=icon]:hidden">
            {t("CHAT.AGENT.TOGGLE")}
          </span>
        </button>
      </div>
    </div>
  );
}

export function AgentToolsUnsupportedBanner() {
  const hydrated = useHydrated();
  const on = useAtomValue(chatAgentModeAtom).on;
  const model = useAtomValue(chatModelAtom);
  const supported = useAgentModeSupported();
  if (!hydrated || !on || supported) return null;
  // Remount on model changes; leaving Agent mode also clears dismissal.
  return <UnsupportedBanner key={model} />;
}

function UnsupportedBanner() {
  const t = useTranslations();
  const [dismissed, setDismissed] = useState(false);
  const chooseModel = useSetAtom(chooseChatModelAtom);
  const candidates = usePricingBrowseQuery(true);
  const fallback = candidates.data?.models?.find(
    (model) => model.chat && modelSupportsTools(model),
  );
  if (dismissed) return null;
  return (
    <div
      role="status"
      className="border-border bg-muted/40 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1 mb-2 flex flex-wrap items-center gap-2 rounded-none border px-3 py-2 text-xs motion-safe:duration-200"
    >
      <Icon name="info" className="size-4 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">{t("CHAT.AGENT.NEEDS_TOOLS")}</span>
      {fallback && (
        <button
          type="button"
          className="min-h-8 max-w-full text-left break-all underline"
          onClick={() => chooseModel(fallback.model_name)}
        >
          {t("CHAT.EXTENSIONS.SELECT_MODEL")} · {fallback.model_name}
        </button>
      )}
      <button
        type="button"
        className="hover:bg-accent flex size-8 shrink-0 items-center justify-center"
        aria-label={t("COMMON.CLOSE")}
        onClick={() => setDismissed(true)}
      >
        <Icon name="x" className="size-4" aria-hidden />
      </button>
    </div>
  );
}
