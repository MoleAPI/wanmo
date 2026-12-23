import { useTranslations, useLocale } from "next-intl";
import { renderQuota } from "@/lib/config/constants";
import { bonusParts } from "./bonus";
import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { LogDetailsDialog } from "./log-details-dialog";
import { usageCounts } from "./usage-cost";
import { parseOther, type LogRow } from "./log-helpers";
const grid =
  "items-center gap-x-2 gap-y-1 whitespace-normal text-left tabular-nums @min-[860px]:grid-cols-[92px_minmax(0,1fr)_repeat(4,86px)_60px_98px_78px]";
const labels = [
  "LOGS.TABLE.INPUT",
  "LOGS.TABLE.OUTPUT",
  "LOGS.DETAIL.CACHE_READ",
  "LOGS.DETAIL.CACHE_WRITE",
] as const;

export function UsageHeader() {
  const t = useTranslations();
  return (
    <div className="@container">
      <div
        className={
          grid + " hidden text-xs tracking-normal normal-case @min-[860px]:grid"
        }
      >
        {(
          [
            "LOGS.TABLE.TIME",
            "LOGS.TABLE.MODEL",
            ...labels,
            "LOGS.TABLE.TIME_FIRST",
            "LOGS.TABLE.SPEND",
            "TOKEN.TABLE.STATUS",
          ] as const
        ).map((key, i) => (
          <span className={i >= 2 ? "text-right" : ""} key={key}>
            {t(key)}
          </span>
        ))}
      </div>
    </div>
  );
}
export function UsageRow({ row }: { row: LogRow }) {
  const t = useTranslations();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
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
  const time = new Intl.DateTimeFormat(locale, {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).format(row.created_at * 1000);
  const counts = usageCounts(row, parseOther(row.other));
  const values = [counts.input, counts.output, counts.read, counts.write];
  const summary = (
    <>
      <time className="text-muted-foreground col-span-2 text-xs @min-[860px]:col-auto">
        {time}
      </time>
      <span className="col-span-3 row-start-2 font-medium break-all @min-[860px]:col-auto @min-[860px]:row-auto">
        {request
          ? row.model_name
          : parts
              .map((part) => t(part.label) + " " + part.amount)
              .join(" · ") || row.content}
      </span>
      {request ? (
        labels.map((key, i) => (
          <span
            key={key}
            className="row-start-3 min-w-0 text-xs break-all @min-[860px]:row-auto @min-[860px]:text-right @min-[860px]:text-sm"
          >
            <span className="text-muted-foreground block break-normal @min-[860px]:hidden">
              {t(key)}
            </span>
            {i >= 2 && !values[i] ? "—" : values[i].toLocaleString(locale)}
          </span>
        ))
      ) : (
        <span className="hidden @min-[860px]:col-span-4 @min-[860px]:block" />
      )}
      <span className="col-start-3 row-start-1 text-right text-xs @min-[860px]:col-auto @min-[860px]:row-auto">
        {request ? (row.use_time === 0 ? "<1s" : row.use_time + "s") : null}
      </span>
      <span className="col-start-4 row-start-2 text-right text-xs font-medium @min-[860px]:col-auto @min-[860px]:row-auto">
        {request || row.type === 6 ? renderQuota(row.quota, 6) : null}
      </span>
      <span
        className={
          "col-start-4 row-start-1 flex items-center justify-end gap-1 text-xs @min-[860px]:col-auto @min-[860px]:row-auto " +
          (row.type === 5 ? "text-destructive" : "text-muted-foreground")
        }
      >
        {status}
        {request && <Icon name="chevron-right" className="size-4 shrink-0" />}
      </span>
    </>
  );
  const layout =
    grid + " grid w-full grid-cols-[1fr_1fr_1fr_minmax(78px,1fr)] py-2 text-sm";
  return (
    <div className="@container">
      {request ? (
        <>
          <button
            type="button"
            aria-haspopup="dialog"
            className={
              layout +
              " hover:bg-muted cursor-pointer rounded-sm focus-visible:ring-2 focus-visible:ring-inset"
            }
            onClick={() => setOpen(true)}
          >
            {summary}
          </button>
          {open && (
            <LogDetailsDialog log={row} open={open} onOpenChange={setOpen} />
          )}
        </>
      ) : (
        <div className={layout}>{summary}</div>
      )}
    </div>
  );
}
