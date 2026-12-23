"use client";

import { SidebarPageHeader } from "@/components/elements/content/sidebar-page-header";
import { PageContent } from "@/components/layout/sidebar/sidebar-layout";
import { Icon } from "@/components/ui/icon";
import { DataTable } from "@/components/elements/table/data-table";
import { DataTableGlobalFilter } from "@/components/elements/table/data-table-global-filter";
import { Button } from "@/components/ui/button";
import { useTokensQuery } from "@/hooks/billing/token-hook";
import { useLocale } from "next-intl";
import { useDashboardFlowQuery } from "@/hooks/billing/dashboard-hook";
import { dayjs } from "@/lib/utils/format/date";
import { renderQuota } from "@/lib/config/constants";
import { DataTableId } from "@/lib/types/enums";
import { createTableAtoms } from "@/store/data-table-store";
import type { ColumnDef } from "@tanstack/react-table";
import { type TableFeats } from "@/lib/config/table-features";
import { atom, useAtomValue, useSetAtom } from "jotai";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import {
  TokenActionCell,
  TokenEmptyState,
  TokenKeyCell,
  TokenQuotaCell,
  type TokenRow,
  TokenStatusCell,
} from "./token-columns";
import { TokenDialog } from "./token-dialog";
import { TokenEndpoint } from "./token-endpoint";

export const editingTokenAtom = atom<TokenRow | null>(null);

export function TokenList() {
  const t = useTranslations();
  const [createOpen, setCreateOpen] = useState(false);
  const editingToken = useAtomValue(editingTokenAtom);
  const setEditingToken = useSetAtom(editingTokenAtom);

  const tableAtoms = createTableAtoms(DataTableId.TOKENS);
  const store = useAtomValue(tableAtoms.baseAtom);

  const p = store.pagination.pageIndex + 1;
  const keyword = store.globalFilter || undefined;
  const tokensQuery = useTokensQuery({ p, keyword });

  const locale = useLocale();
  const now = dayjs();
  const monthly = useDashboardFlowQuery({
    start_timestamp: now.startOf("month").unix(),
    end_timestamp: now.endOf("day").unix(),
  });
  // flexRender treats a new cell function as a new component and closes row dialogs.
  const monthlyData = monthly.data;
  const columns = useMemo<ColumnDef<TableFeats, TokenRow>[]>(() => {
    const spent = new Map<number, number>();
    for (const row of monthlyData ?? []) {
      if (row.token_id)
        spent.set(
          row.token_id,
          (spent.get(row.token_id) ?? 0) + (row.quota ?? 0),
        );
    }
    return [
      {
        id: "summary",
        meta: { headerClassName: "max-lg:sr-only" },
        header: () => (
          <div className="grid grid-cols-[1fr_7rem_1fr_0.8fr_auto] items-center gap-2">
            <span>{t("TOKEN.TABLE.NAME")}</span>
            <span>{t("TOKEN.TABLE.KEY")}</span>
            <span>{t("DASHBOARD.PANEL.LAST_USED", { when: "" })}</span>
            <span>{t("CONSOLE.MONTH")}</span>
            <span className="w-64 text-right">{t("TOKEN.TABLE.ACTIONS")}</span>
          </div>
        ),
        enableHiding: false,
        enableSorting: false,
        cell: (props) => {
          const token = props.row.original;
          return (
            <div className="grid grid-cols-1 items-center gap-2 whitespace-normal lg:grid-cols-[1fr_7rem_1fr_0.8fr_auto]">
              <div className="font-medium break-all">
                {token.name}{" "}
                {token.status !== 1 && <TokenStatusCell {...props} />}
                {!token.unlimited_quota && <TokenQuotaCell {...props} />}
              </div>
              <TokenKeyCell {...props} />
              <span className="text-muted-foreground text-xs">
                {t("DASHBOARD.PANEL.LAST_USED", {
                  when: token.accessed_time
                    ? new Intl.DateTimeFormat(locale, {
                        dateStyle: "short",
                        timeStyle: "short",
                      }).format(token.accessed_time * 1000)
                    : "—",
                })}
              </span>
              <span>
                <span className="lg:hidden">{t("CONSOLE.MONTH")} · </span>
                {monthlyData ? renderQuota(spent.get(token.id) ?? 0, 6) : "—"}
              </span>
              <TokenActionCell {...props} />
            </div>
          );
        },
      },
    ];
  }, [locale, monthlyData, t]);

  return (
    <PageContent>
      <div className="mb-6 flex items-center justify-between">
        <SidebarPageHeader
          eyebrow={t("TOKEN.TITLE")}
          title={t("TOKEN.TABLE.KEY")}
        />
        <Button onClick={() => setCreateOpen(true)} size="sm">
          <Icon name="plus" data-icon="inline-start" className="h-4 w-4" />
          {t("TOKEN.CREATE")}
        </Button>
      </div>

      <TokenEndpoint />

      <DataTable
        id={DataTableId.TOKENS}
        data={tokensQuery.data?.items ?? []}
        columns={columns}
        total={tokensQuery.data?.total ?? 0}
        isLoading={tokensQuery.isLoading}
        filter={({ table }) => (
          <DataTableGlobalFilter
            table={table}
            placeholder={t("TOKEN.SEARCH_PLACEHOLDER")}
          />
        )}
        emptyState={<TokenEmptyState onCreate={() => setCreateOpen(true)} />}
      />

      <TokenDialog open={createOpen} onOpenChange={setCreateOpen} />

      <TokenDialog
        open={!!editingToken}
        onOpenChange={(open) => {
          if (!open) setEditingToken(null);
        }}
        token={editingToken}
      />
    </PageContent>
  );
}
