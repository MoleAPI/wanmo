import {
  byRequestQuery,
  byRequestResponse,
  logsQuery,
  logsStatQuery,
  logsPerfQuery,
} from "@/lib/api/typebox/logs";
import { taskLogsQuery } from "@/lib/api/typebox/task";
import { unwrap } from "@/lib/utils/base";
import {
  getLogByRequest,
  getLogsSelfStat,
  getSelfPerfMetrics,
  getUserLogs,
  getUserTask,
} from "@/openapi";
import { deriveUpstream, upstreamApiUrl } from "@/server/constants";
import { Value } from "@sinclair/typebox/value";
import { Elysia } from "elysia";

export const logsRoute = new Elysia({ prefix: "/logs" })
  .derive(deriveUpstream)

  .get(
    "/",
    async ({ query, upstream }) => unwrap(await getUserLogs(query, upstream)),
    { query: logsQuery },
  )

  .get(
    "/export",
    async ({ query, upstream, request }) => {
      const url = new URL("/api/log/self/export", upstreamApiUrl);
      for (const [key, value] of Object.entries(query)) {
        if (key !== "p" && key !== "page_size" && value != null)
          url.searchParams.set(key, String(value));
      }
      const response = await fetch(url, {
        headers: upstream.headers,
        signal: request.signal,
        cache: "no-store",
        redirect: "error",
      });
      return new Response(response.body, {
        status: response.status,
        headers: {
          "Cache-Control": "no-store",
          "Content-Type": "application/x-ndjson",
        },
      });
    },
    { query: logsQuery },
  )

  .get(
    "/by-request",
    async ({ query, upstream }) => {
      // The gateway answers only the caller's own row, so the session must go along.
      const res = await getLogByRequest(query, upstream);
      const row = unwrap(res)?.data;
      if (!row?.model_name) return Value.Create(byRequestResponse);
      return {
        channel: row.channel?.trim() || null,
        quota: row.quota ?? null,
        promptTokens: row.prompt_tokens ?? null,
        completionTokens: row.completion_tokens ?? null,
        useTime: row.use_time ?? null,
        modelName: row.model_name ?? null,
        group: row.group ?? null,
      };
    },
    { query: byRequestQuery, response: byRequestResponse },
  )

  .get(
    "/stat",
    async ({ query, upstream }) =>
      unwrap(await getLogsSelfStat(query, upstream)),
    { query: logsStatQuery },
  )

  .get(
    "/perf",
    async ({ query, upstream }) =>
      unwrap(await getSelfPerfMetrics(query, upstream)),
    { query: logsPerfQuery },
  )

  .get(
    "/task",
    async ({ query, upstream }) => unwrap(await getUserTask(query, upstream)),
    { query: taskLogsQuery },
  );
