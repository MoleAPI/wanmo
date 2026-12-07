"use client";

import {
  StatusBar,
  StatusBarSkeleton,
} from "@/components/ui/status/status-bar";
import { StatusBlocksI18n } from "@/components/pages/navbar/status/status-blocks-i18n";
import type { StatusBarData } from "@/components/ui/status/status.types";
import { useModelStatusBucketsQuery } from "@/hooks/models/model-status-hook";
import type { StatusBucket } from "@/lib/types";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { formatPct } from "@/lib/utils/format/number";
import { successIntent } from "@/lib/utils/format/math";
import { useLocale, useTranslations } from "next-intl";

type Props = {
  model: string;
  bucket?: StatusBucket;
  hours?: number;
  action?: ReactNode;
};

// A bucket dominated by "success" counts as up; "degraded" as half-up; "error"
// as down. Empty buckets (no probe) are excluded from the denominator.
function uptimeFromSeries(series: StatusBarData[]): number | null {
  let up = 0;
  let total = 0;
  for (const point of series) {
    const ok = point.bar.find((s) => s.status === "success")?.height ?? 0;
    const deg = point.bar.find((s) => s.status === "degraded")?.height ?? 0;
    const err = point.bar.find((s) => s.status === "error")?.height ?? 0;
    const measured = ok + deg + err;
    if (measured <= 0) continue;
    total += measured;
    up += ok + deg / 2;
  }
  return total > 0 ? (up * 100) / total : null;
}

export function UptimeSection(props: Props) {
  const t = useTranslations();
  const locale = useLocale();
  const query = useModelStatusBucketsQuery(
    props.model,
    props.bucket ?? "15m",
    props.hours ?? 24,
  );

  if (query.isLoading) {
    return <StatusBarSkeleton />;
  }

  const series = query.data ?? [];
  if (series.length === 0) {
    return null;
  }

  const uptime = uptimeFromSeries(series);
  const intent = uptime === null ? "default" : successIntent(uptime);

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="flex flex-wrap items-baseline gap-2"
          title={t("MODELS.DETAIL.STAT_UPTIME_HINT")}
        >
          <h3 className="text-sm font-semibold">
            {t("MODELS.DETAIL.STAT_UPTIME")}
          </h3>
          <span
            aria-label={t("MODELS.DETAIL.STAT_UPTIME_HINT")}
            className={cn(
              "font-mono font-semibold tabular-nums",
              intent === "success"
                ? "text-(--wm-ok)"
                : intent === "warning"
                  ? "text-(--wm-warn)"
                  : "text-foreground",
            )}
          >
            {uptime === null ? "-" : formatPct(uptime)}
          </span>
        </div>
        {props.action}
      </div>

      <div className="border-border rounded-md border p-3">
        <StatusBlocksI18n>
          <StatusBar
            data={series}
            ariaLabel={(point) =>
              new Intl.DateTimeFormat(locale, {
                dateStyle: "medium",
                timeStyle: "short",
              }).format(new Date(point.day))
            }
          />
        </StatusBlocksI18n>
      </div>
    </div>
  );
}
