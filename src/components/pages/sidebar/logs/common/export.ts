import { quotaToDollars } from "@/lib/utils/format/number";
import { parseOther, type LogRow } from "./log-helpers";
import { usageCounts } from "./usage-cost";

function field(value: unknown) {
  const raw = String(value ?? "");
  const text =
    typeof value === "string" && /^\s*[=+@-]|^[\t\r\n]/.test(raw)
      ? "'" + raw
      : raw;
  return '"' + text.replaceAll('"', '""') + '"';
}

export async function logsCsv(response: Response) {
  if (!response.ok || !response.body) throw Error();
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  const parts = [
    "\uFEFFtime_utc,type,model,key_name,input_tokens,output_tokens,cache_read,cache_write,cost_usd,duration_seconds,stream,group,request_id\r\n",
  ];
  let pending = "",
    done = false;
  try {
    while (true) {
      const chunk = await reader.read();
      const lines = (pending + (chunk.value ?? "")).split("\n");
      pending = chunk.done ? "" : lines.pop()!;
      for (const line of lines) {
        if (!line.trim()) continue;
        if (done) throw Error();
        const item = JSON.parse(line);
        if ("success" in item) {
          if (item.success !== true || item.data?.count !== parts.length - 1)
            throw Error();
          done = true;
          continue;
        }
        const row: LogRow = item;
        const { input, output, read, write } = usageCounts(
          row,
          parseOther(row.other),
        );
        parts.push(
          [
            new Date(row.created_at * 1000).toISOString(),
            row.type,
            row.model_name,
            row.token_name,
            input,
            output,
            read,
            write,
            quotaToDollars(row.quota),
            row.use_time,
            row.is_stream,
            row.group,
            row.request_id,
          ]
            .map(field)
            .join(",") + "\r\n",
        );
      }
      if (chunk.done) break;
    }
  } finally {
    await reader.cancel();
  }
  if (!done) throw Error();
  return new Blob(parts, { type: "text/csv;charset=utf-8" });
}
