"use client";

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
import { UsageRow } from "./usage-row";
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

  const columns: ColumnDef<TableFeats, LogRow>[] = [
    {
      id: "request",
      meta: { headerClassName: "max-md:sr-only" },
      header: () => (
        <div className="grid grid-cols-4">
          {[
            t("LOGS.TABLE.TIME"),
            t("LOGS.TABLE.MODEL"),
            t("LOGS.TABLE.SPEND"),
            t("TOKEN.TABLE.STATUS"),
          ].map((x) => (
            <span key={x}>{x}</span>
          ))}
        </div>
      ),
      enableHiding: false,
      enableSorting: false,
      cell: ({ row }) => <UsageRow row={row.original} />,
    },
  ];
  return (
    <>
      {stat && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <StatBadge
            label={t("LOGS.STAT.USAGE")}
            value={renderQuota(stat.quota, 6)}
            accent="bg-sky-500/70"
          />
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
