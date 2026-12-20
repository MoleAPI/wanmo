"use client";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PAGE_SIZE_OPTIONS } from "@/lib/config/constants";
import type { ReactTable, RowData } from "@tanstack/react-table";
import type { TableFeats } from "@/lib/config/table-features";
import { useTranslations } from "next-intl";

interface DataTablePaginationProps<TData extends RowData> {
  table: ReactTable<TableFeats, TData>;
  total?: number;
}

export function DataTablePagination<TData extends RowData>(
  props: DataTablePaginationProps<TData>,
) {
  const t = useTranslations();

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-2 text-xs">
      <div className="text-muted-foreground me-auto font-mono whitespace-nowrap">
        {t("COMMON.TOTAL_COUNT", { count: props.total ?? 0 })}
      </div>
      <div className="flex items-center gap-2">
        <span className="text-muted-foreground whitespace-nowrap">
          {t("COMMON.ROWS")}
        </span>
        <Select
          value={`${props.table.state.pagination.pageSize}`}
          onValueChange={(value) => props.table.setPageSize(Number(value))}
        >
          <SelectTrigger aria-label={t("COMMON.ROWS")} className="h-8 w-17.5">
            <SelectValue placeholder={props.table.state.pagination.pageSize} />
          </SelectTrigger>
          <SelectContent side="top">
            {PAGE_SIZE_OPTIONS.map((size) => (
              <SelectItem key={size} value={`${size}`}>
                {size}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex items-center gap-4 whitespace-nowrap max-sm:w-full max-sm:justify-between">
        <span className="text-muted-foreground font-mono">
          {props.table.state.pagination.pageIndex + 1} /{" "}
          {props.table.getPageCount()}
        </span>
        <div className="flex items-center gap-1">
          <Button
            aria-label={t("COMMON.FIRST_PAGE")}
            variant="outline"
            size="icon-sm"
            className="hidden lg:flex"
            onClick={() => props.table.setPageIndex(0)}
            disabled={!props.table.getCanPreviousPage()}
          >
            <Icon name="chevrons-left" className="h-4 w-4" />
          </Button>
          <Button
            aria-label={t("MODEL_TESTER.RANKINGS.PREV")}
            variant="outline"
            size="icon-sm"
            onClick={() => props.table.previousPage()}
            disabled={!props.table.getCanPreviousPage()}
          >
            <Icon name="chevron-left" className="h-4 w-4" />
          </Button>
          <Button
            aria-label={t("MODEL_TESTER.RANKINGS.NEXT")}
            variant="outline"
            size="icon-sm"
            onClick={() => props.table.nextPage()}
            disabled={!props.table.getCanNextPage()}
          >
            <Icon name="chevron-right" className="h-4 w-4" />
          </Button>
          <Button
            aria-label={t("COMMON.LAST_PAGE")}
            variant="outline"
            size="icon-sm"
            className="hidden lg:flex"
            onClick={() =>
              props.table.setPageIndex(props.table.getPageCount() - 1)
            }
            disabled={!props.table.getCanNextPage()}
          >
            <Icon name="chevrons-right" className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
