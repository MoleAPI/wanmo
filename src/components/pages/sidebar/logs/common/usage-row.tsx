import { useTranslations, useLocale } from "next-intl";
import { renderQuota } from "@/lib/config/constants";
import { bonusParts } from "./bonus";
import type { LogRow } from "./log-helpers";
export function UsageRow({ row }: { row: LogRow }) {
  const t = useTranslations();
  const locale = useLocale();
  const request = row.type === 2 || row.type === 5;
  const status = [
    t("LOGS.ENUM.SYSTEM"),
    t("LOGS.ENUM.TOPUP"),
    t("LOGS.TASK.STATUS_VALUES.SUCCESS"),
    t("LOGS.ENUM.MANAGE"),
    t("LOGS.ENUM.SYSTEM"),
    t("LOGS.ENUM.ERROR"),
    t("LOGS.ENUM.REFUND"),
  ][row.type];
  const parts = request ? [] : bonusParts(row.other);
  const summary = (
    <>
      <time className="text-muted-foreground text-xs">
        {new Intl.DateTimeFormat(locale, {
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }).format(row.created_at * 1000)}
      </time>
      <span className="font-medium break-all">
        {request
          ? row.model_name
          : parts
              .map((part) => t(part.label) + " " + part.amount)
              .join(" · ") || row.content}
      </span>
      <span className="tabular-nums">
        {request || row.type === 6 ? renderQuota(row.quota, 6) : null}
      </span>
      <span
        className={
          row.type === 5 ? "text-destructive" : "text-muted-foreground"
        }
      >
        {status}
      </span>
    </>
  );
  const grid =
    "grid grid-cols-2 items-center gap-2 whitespace-normal border-t px-2 py-3 text-sm md:grid-cols-4";
  return request ? (
    <details>
      <summary className={grid + " hover:bg-muted cursor-pointer"}>
        {summary}
      </summary>
      <p className="text-muted-foreground px-2 pb-3 text-xs break-all">
        Token · {row.prompt_tokens + row.completion_tokens} · {row.use_time}s{" "}
        {row.request_id}
      </p>
    </details>
  ) : (
    <div className={grid}>{summary}</div>
  );
}
