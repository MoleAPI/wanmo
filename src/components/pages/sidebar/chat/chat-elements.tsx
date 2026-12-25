"use client";

import { usePricingCatalogQuery } from "@/hooks/models/pricing-hook";
import { AutoTierPicker } from "@/components/elements/auto-tier-picker";
import { ModelSelector } from "@/components/elements/model/model-selector";
import { Icon } from "@/components/ui/icon";
import { useConversationQuery } from "@/hooks/ai/chat-hook";
import {
  useCharactersQuery,
  useCharacterQuery,
} from "@/hooks/ai/rp/characters";
import {
  useChatBindingsQuery,
  useChatSettingsQuery,
  useUpdateChatBindingsMutation,
  useUpdateChatSettingsMutation,
} from "@/hooks/ai/rp/conversations";
import { usePresetsQuery } from "@/hooks/ai/rp/presets";
import { useMediaFocal, useMediaSrc } from "@/hooks/ai/use-media-src";
import { useApiKey } from "@/hooks/ui/use-api-key";
import { NONE_VALUE } from "@/lib/config/constants";
import { formatUsdAmount } from "@/lib/utils/format/number";
import { BestDealDialog } from "@/components/pages/sidebar/chat/best-deal-dialog";
import {
  bestDealAtom,
  builtinLoadoutsAtom,
  chatAgentModeAtom,
  bestDealDialogOpenAtom,
  chatGroupAtom,
  chatModelAtom,
  chatModelPickerOpenAtom,
  chooseChatModelAtom,
  chatLoadoutAtom,
  showStatsCostAtom,
  showStatsMessagesAtom,
  showStatsTokensAtom,
} from "@/store/chat-store";
import { useAuiState } from "@assistant-ui/react";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useTranslations } from "next-intl";
import { Button } from "../../../ui/button";

export function ChatControls() {
  const chatModel = useAtomValue(chatModelAtom);
  const chooseChatModel = useSetAtom(chooseChatModelAtom);
  const bestDeal = useAtomValue(bestDealAtom);
  const [dealOpen, setDealOpen] = useAtom(bestDealDialogOpenAtom);
  const [chatGroup, setChatGroup] = useAtom(chatGroupAtom);
  const catalog = usePricingCatalogQuery();
  const [pickerOpen, setPickerOpen] = useAtom(chatModelPickerOpenAtom);
  return (
    <div className="flex min-w-0 flex-1 items-center gap-1.5">
      <div className="w-full min-w-0 sm:w-72">
        <ModelSelector
          value={chatModel}
          onChange={chooseChatModel}
          group={chatGroup}
          onGroupChange={setChatGroup}
          bestDeal={{
            active: bestDeal.enabled,
            onOpen: () => setDealOpen(true),
          }}
          open={pickerOpen}
          onOpenChange={setPickerOpen}
        />
      </div>
      <AutoTierPicker
        compact
        value={chatGroup ?? ""}
        models={(catalog.data?.models ?? []).filter(
          (m) => m.model_name === chatModel,
        )}
        onChange={(v) => {
          if (v && chatModel) chooseChatModel(chatModel);
          setChatGroup(v || null);
        }}
      />
      {dealOpen && (
        <BestDealDialog open={dealOpen} onOpenChange={setDealOpen} />
      )}
    </div>
  );
}

export function ActiveConfigBadge() {
  const t = useTranslations();
  const agent = useAtomValue(chatAgentModeAtom).on;
  const [builtins, setBuiltins] = useAtom(builtinLoadoutsAtom);
  const threadId = useAuiState((s) => s.threadListItem?.remoteId);
  const builtinKey = threadId ?? "draft";
  const selection = builtins[builtinKey] ?? {};
  const [loadout, setLoadout] = useAtom(chatLoadoutAtom);
  const settings = useChatSettingsQuery(threadId ?? undefined).data;
  const bindings = useChatBindingsQuery(threadId ?? undefined).data;
  const presets = usePresetsQuery().data;
  const characters = useCharactersQuery().data;
  const updateBindings = useUpdateChatBindingsMutation();
  const updateSettings = useUpdateChatSettingsMutation();
  const ids = selection.role
    ? []
    : threadId
      ? (bindings?.characters
          .filter((role) => role.isActive)
          .map((role) => role.characterId) ?? [])
      : loadout.characterIds;
  const preset = selection.preset
    ? null
    : threadId
      ? settings?.presetId
      : loadout.presetId;
  const chips = [
    ...(["role", "preset"] as const).flatMap((field) =>
      selection[field]
        ? [
            {
              id: selection[field]!,
              label: t(
                ("CHAT.LIBRARY." +
                  selection[
                    field
                  ]!.toUpperCase()) as import("@/lib/config/constants").TranslationKey,
              ),
              preset: field === "preset",
              builtin: field,
            },
          ]
        : [],
    ),
    ...ids.map((id) => ({
      id,
      label: characters?.find((role) => role.id === id)?.name,
      preset: false,
      builtin: undefined,
    })),
    ...(preset && preset !== NONE_VALUE
      ? [
          {
            id: preset,
            label: presets?.find((item) => item.id === preset)?.name,
            preset: true,
            builtin: undefined,
          },
        ]
      : []),
  ].filter((chip) => chip.label);
  if (agent || !chips.length) return null;
  return (
    <div className="mb-2 flex flex-wrap gap-2">
      {chips.map((chip) => (
        <button
          key={chip.id}
          type="button"
          className="bg-muted inline-flex items-center gap-2 rounded-none border px-3 py-1.5 text-xs"
          aria-label={`${t("COMMON.DELETE")}: ${chip.label}`}
          onClick={() => {
            if (chip.builtin) {
              setBuiltins({
                ...builtins,
                [builtinKey]: { ...selection, [chip.builtin]: undefined },
              });
            } else if (chip.preset) {
              if (threadId)
                updateSettings.mutate({
                  convId: threadId,
                  body: { presetId: NONE_VALUE },
                });
              else setLoadout({ ...loadout, presetId: null });
            } else if (threadId)
              updateBindings.mutate({
                convId: threadId,
                body: {
                  characters: (bindings?.characters ?? []).filter(
                    (role) => role.characterId !== chip.id,
                  ),
                  lorebookIds:
                    bindings?.lorebooks.map((book) => book.lorebookId) ?? [],
                },
              });
            else
              setLoadout({
                ...loadout,
                characterIds: ids.filter((id) => id !== chip.id),
              });
          }}
        >
          {chip.label}
          <Icon name="x" className="size-3" />
        </button>
      ))}
    </div>
  );
}

export function ConversationStats(props: { convId?: string }) {
  const t = useTranslations();
  const convQuery = useConversationQuery(props.convId);
  const showTokens = useAtomValue(showStatsTokensAtom);
  const showCost = useAtomValue(showStatsCostAtom);
  const showMessages = useAtomValue(showStatsMessagesAtom);
  const messageCount = useAuiState((s) => s.thread.messages.length);
  const data = convQuery.data;
  if (!props.convId || !data) return null;
  if (data.totalInputTokens <= 0 && data.totalOutputTokens <= 0) return null;
  const renderCost = showCost && data.totalCost > 0;
  const renderMessages = showMessages && messageCount > 0;
  if (!renderCost && !showTokens && !renderMessages) return null;
  return (
    <div className="text-muted-foreground pointer-events-none flex items-center justify-start gap-2 px-1 pb-1 text-[11px] tabular-nums">
      <span className="text-foreground/60 font-medium">
        {t("CHAT.CHAT_TOTAL")}
      </span>
      {renderCost && (
        <span className="text-foreground/70 font-medium">
          ${formatUsdAmount(data.totalCost)}
        </span>
      )}
      {renderMessages && (
        <span>
          {messageCount.toLocaleString()} {t("CHAT.MESSAGES_COUNT")}
        </span>
      )}
      {showTokens && (
        <>
          <span>
            {data.totalInputTokens.toLocaleString()} {t("CHAT.TOKENS_IN")}
          </span>
          <span>
            {data.totalOutputTokens.toLocaleString()} {t("CHAT.TOKENS_OUT")}
          </span>
        </>
      )}
    </div>
  );
}

export function CharacterBackground(props: { convId?: string }) {
  const bindings = useChatBindingsQuery(props.convId);
  const primary = (bindings.data?.characters ?? [])
    .filter((c) => c.isActive)
    .sort((a, b) => a.orderIndex - b.orderIndex)[0];
  const character = useCharacterQuery(primary?.characterId);
  const src = useMediaSrc(character.data?.backgroundMediaId);
  const backgroundPosition = useMediaFocal(character.data?.backgroundMediaId);
  if (!src) return null;
  return (
    <>
      <div
        className="absolute inset-0 -z-10 bg-cover"
        style={{ backgroundImage: `url(${src})`, backgroundPosition }}
      />
      <div className="bg-background/55 absolute inset-0 -z-10" />
      <style>{".aui-thread-root{background-color:transparent}"}</style>
    </>
  );
}

export function NeedsTokenGate() {
  const t = useTranslations();
  const token = useApiKey();

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8">
      <div className="bg-muted flex h-16 w-16 items-center justify-center rounded-full">
        <Icon name="key" className="text-muted-foreground h-8 w-8" />
      </div>
      <div className="text-center">
        <h2 className="text-foreground text-lg font-medium">
          {t("CHAT.GATE.NEEDS_TOKEN_TITLE")}
        </h2>
        <p className="text-muted-foreground mt-1 text-sm">
          {t("CHAT.GATE.NEEDS_TOKEN_DESC")}
        </p>
      </div>
      <Button
        size="sm"
        className="gap-1.5"
        onClick={token.createToken}
        disabled={token.isLoading}
      >
        {token.isLoading ? (
          <Icon name="loader" className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Icon name="plus" className="h-3.5 w-3.5" />
        )}
        {t("DOCS.GENERATE_API_KEY")}
      </Button>
    </div>
  );
}
