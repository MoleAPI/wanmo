"use client";

import {
  bumpLocalConversationTotals,
  messageStore,
  updateLocalMessage,
} from "@/lib/db/client/data/chat/chat";
import {
  patchLocalRequestLogUpstream,
  readLocalRequestLog,
} from "@/lib/db/client/data/chat/request-log";
import getQueryClient from "@/lib/react-query/client";
import { invalidateAndBroadcast } from "@/lib/react-query/cross-tab-invalidate";
import { queryKeys } from "@/lib/react-query/keys";
import { rpc } from "@/lib/rpc";
import type { QueryKey } from "@tanstack/react-query";
import { usageCounts } from "@/components/pages/sidebar/logs/common/usage-cost";
import { parseOther } from "@/components/pages/sidebar/logs/common/log-helpers";
import { handleElysia } from "@/lib/utils/base";
import { logChatDebug } from "@/lib/utils/chat-debug-log";
import { quotaToDollars } from "@/lib/utils/format/number";

const sumOf = (values: Array<number | null | undefined>) =>
  values.every((v) => v == null)
    ? undefined
    : values.reduce<number>((n, v) => n + (v ?? 0), 0);

export async function enrichRequestLogFromUpstream(
  msgId: string,
  requestIds: string[],
): Promise<void> {
  const rows = [];
  for (const requestId of requestIds) {
    const query = { request_id: requestId, type: 2, page_size: 1 };
    const result = handleElysia(await rpc.api.ops.logs.get({ query }));
    const row = result?.items?.find((item) => item?.request_id === requestId);
    if (!row) {
      logChatDebug("enrich.not_yet_logged", { msgId, requestId });
      throw new Error("upstream log not ready");
    }
    getQueryClient().setQueryData(queryKeys.usageLogs(query), result);
    const other = parseOther(row.other);
    rows.push({
      ...usageCounts(row, other),
      quota: row.quota,
      cached: other?.cache_tokens,
    });
  }
  logChatDebug("enrich.patched", { msgId, steps: rows.length });
  const before = await readLocalRequestLog(msgId);
  const quota = sumOf(rows.map((r) => r.quota));
  const patch = {
    cost: quota != null ? quotaToDollars(quota) : undefined,
    inputTokens: sumOf(rows.map((r) => r.input)),
    outputTokens: sumOf(rows.map((r) => r.output)),
  };
  await patchLocalRequestLogUpstream(msgId, {
    ...patch,
    cachedInputTokens: sumOf(rows.map((r) => r.cached)),
  });
  const keys: QueryKey[] = [queryKeys.requestLog(msgId)];
  // Apply only the difference, including for older logs with a saved estimate.
  if (before) {
    keys.push(queryKeys.requestLogList(before.convId));
    const delta = {
      inputTokens: (patch.inputTokens ?? 0) - (before.inputTokens ?? 0),
      outputTokens: (patch.outputTokens ?? 0) - (before.outputTokens ?? 0),
      cost: (patch.cost ?? 0) - (before.cost ?? 0),
    };
    if (delta.inputTokens || delta.outputTokens || delta.cost) {
      await bumpLocalConversationTotals(before.convId, delta);
      keys.push(queryKeys.chatMeta(before.convId), queryKeys.conversations());
      // A continued message already carries earlier turns' totals.
      const message = await messageStore.get(msgId);
      if (message) {
        await updateLocalMessage(msgId, {
          inputTokens: (message.inputTokens ?? 0) + delta.inputTokens || null,
          outputTokens:
            (message.outputTokens ?? 0) + delta.outputTokens || null,
          cost: (message.cost ?? 0) + delta.cost || null,
        });
        keys.push(queryKeys.chatMessages(before.convId));
      }
    }
  }
  invalidateAndBroadcast(getQueryClient(), keys);
}
