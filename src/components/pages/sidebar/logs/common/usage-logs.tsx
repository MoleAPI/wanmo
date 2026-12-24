"use client";

import { useState } from "react";
import { useStatusQuery } from "@/hooks/ops/status-hook";
import { downloadBlob } from "@/lib/utils/client";
import { Button } from "@/components/ui/button";
import { logsCsv } from "./export";
import { DataTable } from "@/components/elements/table/data-table";
import { buildLogQueryFilters } from "@/components/pages/sidebar/logs/common/log-helpers";
import {
  useUsageLogsQuery,
  useUsageLogsStatQuery,
} from "@/hooks/ops/logs-hook";
import { renderQuota } from "@/lib/config/constants";
import { DataTableId } from "@/lib/types/enums";
import { useLogFilters } from "./use-log-filters";
import type { ColumnDef } from "@tanstack/react-table";
import { type TableFeats } from "@/lib/config/table-features";
import { useTranslations } from "next-intl";
import { UsageHeader, UsageRow } from "./usage-row";
import { LogFilters } from "./log-filters";
import { LogsEmptyState } from "./id-filter-bar";
import { type LogRow } from "./log-helpers";

function StatBadge(props: {
  label: string;
  value: string | number;
  accent: string;
}) {
  return (
    <span className="border-border/60 bg-muted/25 inline-flex h-7 items-center gap-2 rounded-md border px-2.5 text-xs shadow-xs">
      <span className={`h-3.5 w-0.5 rounded-full ${props.accent}`} />
      <span className="text-muted-foreground">{props.label}</span>
      <span className="text-foreground/85 font-mono font-semibold tabular-nums">
        {props.value}
      </span>
    </span>
  );
}

export function UsageLogs() {
  const t = useTranslations();
  const filters = useLogFilters(DataTableId.LOGS);
  const store = filters.store;

  const { filterValues, queryFilters, statFilters } = buildLogQueryFilters(
    store.columnFilters,
    store.pagination,
  );

  const logsQuery = useUsageLogsQuery(queryFilters);
  const statQuery = useUsageLogsStatQuery(statFilters);
  const stat = statQuery.data;
  const canExport = useStatusQuery().data?.log_export_enabled;
  const [exporting, setExporting] = useState(false);
  const [failed, setFailed] = useState(false);
  async function exportLogs() {
    setExporting(true);
    setFailed(false);
    try {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(queryFilters))
        if (key !== "p" && key !== "page_size" && value != null)
          params.set(key, String(value));
      const response = await fetch("/api/ops/logs/export?" + params, {
        cache: "no-store",
      });
      downloadBlob(
        await logsCsv(response),
        "wanmo-logs-" + new Date().toISOString().slice(0, 10) + ".csv",
      );
    } catch {
      setFailed(true);
    } finally {
      setExporting(false);
    }
  }

  const columns: ColumnDef<TableFeats, LogRow>[] = [
    {
      id: "request",
      meta: {
        headerClassName: "h-auto py-1",
        cellClassName: "py-0 whitespace-normal",
      },
      header: UsageHeader,
      enableHiding: false,
      enableSorting: false,
      cell: ({ row }) => <UsageRow row={row.original} />,
    },
  ];
  return (
    <>
      {(stat || canExport) && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {stat && (
            <StatBadge
              label={t("LOGS.STAT.USAGE")}
              value={renderQuota(stat.quota, 6)}
              accent="bg-sky-500/70"
            />
          )}
          {failed && (
            <span role="alert" className="text-destructive text-sm">
              {t("LOGS.EXPORT_FAILED")}
            </span>
          )}
          {canExport && (
            <Button
              type="button"
              className="ms-auto min-h-11"
              variant="outline"
              onClick={exportLogs}
              disabled={exporting || !logsQuery.data?.total}
              aria-busy={exporting}
            >
              {exporting ? t("SEARCH.LOADING") : t("LOGS.EXPORT_CSV")}
            </Button>
          )}
        </div>
      )}
      <DataTable
        id={DataTableId.LOGS}
        data={(logsQuery.data?.items ?? []).filter(
          (item): item is LogRow => item != null,
        )}
        columns={columns}
        total={logsQuery.data?.total ?? 0}
        isLoading={logsQuery.isLoading}
        filter={() => (
          <LogFilters
            filters={filterValues}
            onFilterChange={filters.handleFilterChange}
            onReset={filters.handleReset}
          />
        )}
        emptyState={<LogsEmptyState />}
      />
    </>
  );
}
