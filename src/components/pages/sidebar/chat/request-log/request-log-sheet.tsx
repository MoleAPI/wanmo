"use client";

import { CopyButton } from "@/components/elements/code/copy-button";
import { Highlight } from "@/components/elements/code/highlight";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useUsageLogsQuery } from "@/hooks/ops/logs-hook";
import { reportedUsage } from "../../logs/common/usage-cost";
import { parseOther } from "../../logs/common/log-helpers";
import { env } from "@/lib/config/env";
import { API_ENDPOINTS } from "@/lib/ai/endpoints";
import { quotaToDollars } from "@/lib/utils/format/number";
import type { RequestLogRow } from "@/lib/db/schema/rows";
import { useIsMobile } from "@/hooks/ui/use-mobile";
import {
  buildRequestLogCurl,
  readLocalRequestLog,
} from "@/lib/db/client/data/chat/request-log";
import { queryKeys } from "@/lib/react-query/keys";
import { formatJson, rec } from "@/lib/utils/base";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";

function UsageBadges({ row }: { row: RequestLogRow }) {
  const t = useTranslations();
  const local = {
    input: row.inputTokens,
    read: row.cachedInputTokens,
    write: null,
  };
  const id =
    row.url === env.apiUrl + API_ENDPOINTS.chatCompletions
      ? row.requestId
      : null;
  const { data } = useUsageLogsQuery(
    { request_id: id ?? "", type: 2, page_size: 1 },
    true,
    !!id,
  );
  const entry = data?.items?.find((item) => item?.request_id === id);
  // A tool loop can aggregate several charges into one local message.
  const totals =
    entry &&
    entry.completion_tokens === row.outputTokens &&
    quotaToDollars(entry.quota) === row.cost
      ? reportedUsage(entry, parseOther(entry.other))
      : local;
  return (
    <>
      {totals.input != null && (
        <Badge variant="outline">
          {t("CHAT.REQUEST_LOG.BADGE_IN")}: {totals.input}
        </Badge>
      )}
      {totals.read != null && (
        <Badge variant="outline">
          {t("LOGS.DETAIL.CACHE_READ")}: {totals.read}
        </Badge>
      )}
      {totals.write != null && (
        <Badge variant="outline">
          {t("LOGS.DETAIL.CACHE_WRITE")}: {totals.write}
        </Badge>
      )}
    </>
  );
}

export function RequestLogSheet(props: {
  msgId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations();
  const isMobile = useIsMobile();

  const log = useQuery({
    queryKey: queryKeys.requestLog(props.msgId),
    queryFn: () => readLocalRequestLog(props.msgId),
    enabled: props.open,
  });

  const row = log.data;

  // Retention EMPTIES the heavy columns rather than deleting the row, so an old
  // log opens with every payload as `[]` and no other signal that it was trimmed.
  const trimmedNote = !!row &&
    (row.finalMessages == null ||
      (Array.isArray(row.finalMessages) && row.finalMessages.length === 0)) && (
      <p className="text-muted-foreground mb-2 text-xs italic">
        {t("CHAT.REQUEST_LOG.TRIMMED")}
      </p>
    );

  const sent = rec(row?.sent);
  const sentReasoning = rec(sent?.providerOptions)?.reasoningEffort;

  const upstreamBody = row
    ? {
        model: rec(row.requestBody)?.model,
        ...(row.assembledSystem ? { system: row.assembledSystem } : {}),
        messages: row.finalMessages,
      }
    : null;

  return (
    <Sheet open={props.open} onOpenChange={props.onOpenChange}>
      <SheetContent
        side={isMobile ? "bottom" : "right"}
        className="w-[min(90vw,56rem)]! max-w-4xl! overflow-hidden max-md:h-[90dvh]! max-md:w-full!"
      >
        <SheetHeader>
          <SheetTitle>{t("CHAT.REQUEST_LOG.TITLE")}</SheetTitle>
          <SheetDescription>{props.msgId}</SheetDescription>
          {row && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {row.requestId && (
                <Badge variant="outline">
                  {t("CHAT.REQUEST_LOG.BADGE_REQ")}: {row.requestId}
                </Badge>
              )}
              <UsageBadges row={row} />
              {row.outputTokens != null && (
                <Badge variant="outline">
                  {t("CHAT.REQUEST_LOG.BADGE_OUT")}: {row.outputTokens}
                </Badge>
              )}
              {row.cost != null && (
                <Badge variant="outline">${row.cost.toFixed(6)}</Badge>
              )}
              {row.durationMs != null && (
                <Badge variant="outline">
                  {row.durationMs}
                  {t("CHAT.REQUEST_LOG.UNIT_MS")}
                </Badge>
              )}
              {row.tokensPerSecond != null && (
                <Badge variant="outline">
                  {row.tokensPerSecond.toFixed(1)}{" "}
                  {t("CHAT.REQUEST_LOG.UNIT_TOK_PER_S")}
                </Badge>
              )}
              {typeof sentReasoning === "string" && (
                <Badge variant="outline">
                  {t("CHAT.REQUEST_LOG.BADGE_REASONING")}: {sentReasoning}
                </Badge>
              )}
              {row.droppedParams && (
                <Badge variant="destructive">
                  {t("CHAT.REQUEST_LOG.BADGE_DROPPED")}: {row.droppedParams}
                </Badge>
              )}
            </div>
          )}
          {row && (
            <div className="mt-2 flex gap-2">
              <CopyButton
                text={buildRequestLogCurl(row)}
                label={t("CHAT.REQUEST_LOG.COPY_CURL")}
              />
              <CopyButton
                text={formatJson(row)}
                label={t("CHAT.REQUEST_LOG.COPY_JSON")}
              />
            </div>
          )}
        </SheetHeader>

        {!row ? (
          <div className="text-muted-foreground p-4 text-sm">
            {t("CHAT.REQUEST_LOG.NO_LOG")}
          </div>
        ) : (
          <Tabs
            defaultValue="upstream"
            className="flex min-h-0 flex-1 flex-col px-4 pb-4"
          >
            <TabsList className="w-full scrollbar-none justify-start overflow-x-auto overflow-y-hidden">
              <TabsTrigger value="upstream">
                {t("CHAT.REQUEST_LOG.TAB_UPSTREAM")}
              </TabsTrigger>
              <TabsTrigger value="system">
                {t("CHAT.REQUEST_LOG.TAB_SYSTEM")}
              </TabsTrigger>
              <TabsTrigger value="final">
                {t("CHAT.REQUEST_LOG.TAB_FINAL")}
              </TabsTrigger>
              <TabsTrigger value="headers">
                {t("CHAT.REQUEST_LOG.TAB_HEADERS")}
              </TabsTrigger>
              <TabsTrigger value="request">
                {t("CHAT.REQUEST_LOG.TAB_REQUEST")}
              </TabsTrigger>
              <TabsTrigger value="sent">
                {t("CHAT.REQUEST_LOG.TAB_SENT")}
              </TabsTrigger>
            </TabsList>
            <TabsContent value="upstream" className="min-h-0 overflow-auto">
              <p className="text-muted-foreground mb-2 text-xs">
                {t("CHAT.REQUEST_LOG.TAB_UPSTREAM_HINT")}
              </p>
              {trimmedNote}
              <Highlight code={formatJson(upstreamBody)} />
            </TabsContent>
            <TabsContent value="system" className="min-h-0 overflow-auto">
              <p className="text-muted-foreground mb-2 text-xs">
                {t("CHAT.REQUEST_LOG.TAB_SYSTEM_HINT")}
              </p>
              {trimmedNote}
              <Highlight code={row.assembledSystem ?? ""} language="markdown" />
            </TabsContent>
            <TabsContent value="final" className="min-h-0 overflow-auto">
              <p className="text-muted-foreground mb-2 text-xs">
                {t("CHAT.REQUEST_LOG.TAB_FINAL_HINT")}
              </p>
              {trimmedNote}
              <Highlight code={formatJson(row.finalMessages)} />
            </TabsContent>
            <TabsContent value="headers" className="min-h-0 overflow-auto">
              <Highlight code={formatJson(row.responseHeaders)} />
            </TabsContent>
            <TabsContent value="request" className="min-h-0 overflow-auto">
              <p className="text-muted-foreground mb-2 text-xs">
                {t("CHAT.REQUEST_LOG.TAB_REQUEST_HINT")}
              </p>
              <Highlight code={formatJson(row.requestBody)} />
            </TabsContent>
            <TabsContent value="sent" className="min-h-0 overflow-auto">
              <p className="text-muted-foreground mb-2 text-xs">
                {t("CHAT.REQUEST_LOG.TAB_SENT_HINT")}
              </p>
              <Highlight code={formatJson(row.sent)} />
            </TabsContent>
          </Tabs>
        )}
      </SheetContent>
    </Sheet>
  );
}
