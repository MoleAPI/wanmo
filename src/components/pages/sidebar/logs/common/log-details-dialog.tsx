"use client";
import { RequestError } from "@/components/elements/content/request-error";
import { LOG_TYPE_ERROR } from "./log-helpers";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { renderQuota } from "@/lib/config/constants";
import { formatTimestamp } from "@/lib/utils/format/date";
import { formatUsdAmount, quotaToDollars } from "@/lib/utils/format/number";
import { copyText } from "@/lib/utils/client";
import { useTranslations } from "next-intl";
import {
  reportedUsage,
  usageCounts,
  usageCosts,
  roundingAdjustment,
  cacheHitPercent,
} from "./usage-cost";
import { parseOther, type LogRow } from "./log-helpers";

export function LogDetailsDialog(props: {
  log: LogRow;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations();
  const log = props.log;
  const other = parseOther(log.other);
  const error =
    log.type === LOG_TYPE_ERROR ? (
      <RequestError
        message={log.content || ""}
        hideRawMessage
        requestId={log.request_id}
        code={other?.error_code?.toString().match(/^[a-zA-Z0-9_]{1,48}$/)?.[0]}
        status={Number(other?.status_code) || undefined}
      />
    ) : null;
  const counts = reportedUsage(log, other);
  const costs = usageCosts(log, usageCounts(log, other), other);
  const adjustment = roundingAdjustment(log.quota, costs);
  const first = log.is_stream && other?.frt && other.frt > 0 ? other.frt : null;
  const seconds = log.use_time - (first ?? 0) / 1000;
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto whitespace-normal sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("LOGS.DETAILS_DIALOG.TITLE")}</DialogTitle>
          <DialogDescription>
            {formatTimestamp(log.created_at)}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3 text-sm">
          {error}
          {log.request_id && (
            <DetailRow
              label={t("LOGS.DETAIL.REQUEST_ID")}
              value={log.request_id}
              copyable
            />
          )}
          {log.model_name && (
            <DetailRow
              label={t("LOGS.TABLE.MODEL")}
              value={log.model_name}
              copyable
            />
          )}
          {log.token_name && (
            <DetailRow label={t("LOGS.TABLE.TOKEN")} value={log.token_name} />
          )}
          <div className="bg-muted/50 grid grid-cols-2 gap-2 rounded-lg p-3">
            {(["INPUT", "OUTPUT", "CACHE_READ", "CACHE_WRITE"] as const).map(
              (name, i) => (
                <div key={name}>
                  <div className="text-muted-foreground text-xs">
                    {t(`LOGS.DETAIL.${name}`)}
                  </div>
                  <span className="tabular-nums">
                    {[counts.input, counts.output, counts.read, counts.write][
                      i
                    ]?.toLocaleString() ?? "—"}
                  </span>
                </div>
              ),
            )}
          </div>
          {counts.input > 0 &&
            counts.read != null &&
            counts.read <= counts.input && (
              <DetailRow
                label={t("MODELS.DETAIL.CACHE_HIT")}
                value={cacheHitPercent(counts.read, counts.input)}
              />
            )}
          <DetailRow
            label={t("LOGS.DURATION")}
            value={log.use_time ? log.use_time + "s" : "<1s"}
          />
          {first != null && (
            <DetailRow label={t("LOGS.FIRST_TOKEN")} value={first + " ms"} />
          )}
          {seconds > 0 && counts.output > 0 && (
            <DetailRow
              label={t("MODELS.DETAIL.STAT_TPS")}
              value={"≈ " + (counts.output / seconds).toFixed(1) + " tokens/s"}
            />
          )}
          <div className="space-y-2 border-t pt-3">
            {costs
              ? costs.map(({ label, count, period, rate, quota }) => (
                  <div key={label + period}>
                    <PriceRow
                      label={t(`LOGS.DETAIL.${label}`) + " " + period}
                      value={"≈ $" + formatUsdAmount(quotaToDollars(quota))}
                    />
                    <span className="text-muted-foreground text-xs">
                      {count.toLocaleString()} × ${formatUsdAmount(rate)}{" "}
                      {t("LOGS.PRICING.PER_M")}
                    </span>
                  </div>
                ))
              : !error && (
                  <span className="text-muted-foreground text-xs">
                    {t("LOGS.DETAILS_DIALOG.NO_PRICING")}
                  </span>
                )}
            {adjustment !== 0 && (
              <PriceRow
                label={t("LOGS.DETAILS_DIALOG.ROUNDING")}
                value={
                  (adjustment > 0 ? "+$" : "−$") +
                  formatUsdAmount(Math.abs(adjustment))
                }
              />
            )}
            <div className="flex justify-between font-medium">
              <span>{t("LOGS.TABLE.SPEND")}</span>
              <span>{renderQuota(log.quota, 6)}</span>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function DetailRow(props: {
  label: string;
  value: string;
  copyable?: boolean;
}) {
  const t = useTranslations();
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-muted-foreground text-xs">{props.label}</span>
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="text-foreground font-mono text-xs break-all">
          {props.value}
        </span>
        {props.copyable && (
          <button
            aria-label={t("COMMON.COPY")}
            type="button"
            className="text-muted-foreground hover:text-foreground grid size-8 shrink-0 place-items-center"
            onClick={() => {
              void copyText(t, props.value, t("COMMON.COPIED_CLIPBOARD"));
            }}
          >
            <Icon name="copy" className="size-3" />
          </button>
        )}
      </div>
    </div>
  );
}

function PriceRow(props: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="text-muted-foreground">{props.label}</span>
      <span className="text-foreground font-mono tabular-nums">
        {props.value}
      </span>
    </div>
  );
}
