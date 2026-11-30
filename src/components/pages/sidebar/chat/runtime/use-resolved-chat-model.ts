"use client";

import { useConversationQuery } from "@/hooks/ai/chat-hook";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { usePricingCatalogQuery } from "@/hooks/models/pricing-hook";
import { useHydrated } from "@/hooks/ui/use-hydrated";
import {
  conversationStore,
  updateLocalConversationSettings,
} from "@/lib/db/client/data/chat/chat";
import { invalidateAndBroadcast } from "@/lib/react-query/cross-tab-invalidate";
import { queryKeys } from "@/lib/react-query/keys";
import { dayjs } from "@/lib/utils/format/date";
import { isCustomModelId } from "@/lib/ai/chat/custom-provider-id";
import { resolveModelPricing } from "@/lib/api/pricing";
import { deriveOutputModality } from "@/lib/api/model-modality";
import { pickBestDeal } from "@/lib/ai/chat/best-deal";
import {
  bestDealAtom,
  chatModelAtom,
  chatStore,
  convIdAtom,
} from "@/store/chat-store";
import { useQueryClient } from "@tanstack/react-query";
import { useAtomValue, useSetAtom } from "jotai";
import { useEffect } from "react";

// Single owner of chatModelAtom. Gated on hydration: writing before it clobbers the
// cookie-backed pick during the null hydration window.
export function useResolvedChatModel(
  remoteId: string | null | undefined,
  isMain: boolean,
) {
  const hydrated = useHydrated();
  const setChatModel = useSetAtom(chatModelAtom);
  const queryClient = useQueryClient();
  const pricingQuery = usePricingCatalogQuery();
  const authQuery = useAuthQuery();
  const conversationQuery = useConversationQuery(remoteId ?? undefined);
  const serverModel = conversationQuery.data?.defaultModel ?? null;

  const authSettled = authQuery.isSuccess;

  const pricingReady = pricingQuery.isSuccess;
  const firstFreeModel =
    pricingQuery.data?.models.find(
      (model) =>
        model.online &&
        deriveOutputModality(model) === "text" &&
        !model.own_purpose?.trains_or_retains &&
        resolveModelPricing(model).trainingPolicy !== "may_train",
    )?.model_name ?? null;
  const bestDeal = useAtomValue(bestDealAtom);
  const dealPick = bestDeal.enabled
    ? (pickBestDeal(pricingQuery.data?.models, bestDeal.pool)?.model_name ??
      null)
    : null;

  useEffect(() => {
    if (!hydrated || !isMain) return;
    const current = chatStore.get(chatModelAtom);

    if (remoteId && serverModel) {
      if (current !== serverModel) setChatModel(serverModel);
      return;
    }

    // Only the new chat screen: an open chat keeps the model it started with.
    if (!remoteId && dealPick) {
      if (current !== dealPick) setChatModel(dealPick);
      return;
    }

    if (
      current &&
      (!pricingReady ||
        isCustomModelId(current) ||
        pricingQuery.data?.models.some((model) => model.model_name === current))
    )
      return;

    if (!pricingReady || !authSettled || !firstFreeModel) return;
    setChatModel(firstFreeModel);
  }, [
    hydrated,
    isMain,
    remoteId,
    serverModel,
    pricingReady,
    pricingQuery.data,
    firstFreeModel,
    authSettled,
    dealPick,
    setChatModel,
  ]);

  useEffect(() => {
    if (!isMain) return;
    return chatStore.sub(chatModelAtom, () => {
      const id = chatStore.get(convIdAtom);
      const newModel = chatStore.get(chatModelAtom);
      if (!id || !newModel) return;
      const cached = queryClient.getQueryData<{ defaultModel?: string | null }>(
        queryKeys.chatMeta(id),
      );
      if (cached?.defaultModel === newModel) return;
      void (async () => {
        const conv = await conversationStore.get(id);
        if (!conv) return;
        await updateLocalConversationSettings({
          convId: id,
          defaultModel: newModel,
          updatedAt: dayjs().toDate(),
        });
        invalidateAndBroadcast(queryClient, [queryKeys.chatMeta(id)]);
      })();
    });
  }, [queryClient, isMain]);
}
