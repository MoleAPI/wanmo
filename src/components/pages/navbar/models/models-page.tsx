"use client";

import { ModelCard } from "@/components/elements/model/model-card";

import { DataTable } from "@/components/elements/table/data-table";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { useModelsFilter } from "@/hooks/ui/use-models-hook";
import { resolveModelPricing } from "@/lib/api/pricing";
import { isMultimodalModality } from "@/lib/api/multimodal-cover";
import { useRouter } from "@/i18n/navigation";
import { DataTableId } from "@/lib/types/enums";
import { modelHref } from "@/lib/utils/base";
import { createTableAtoms } from "@/store/data-table-store";
import {
  activeFilterCountAtom,
  clearFiltersAtom,
  isDirtyAtom,
  toolsOnlyAtom,
} from "@/store/models-store";
import type { OutputModality } from "@/lib/api/model-modality";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { buildModelColumns } from "./browse/model-columns";
import { ModelsEmpty } from "./browse/models-empty";
import {
  ModelsQuickFilterBar,
  ModelsToolbar,
  SearchBox,
} from "./browse/models-toolbar";
import { CapabilityShortcuts } from "./filters/capability-shortcuts";
import { ModalityTabs } from "./filters/modality-tabs";
import { ModelsFilterSidebar } from "./filters/models-filter-sidebar";
import { ModelsUrlSync } from "./models-url-sync";

const modelsTableAtoms = createTableAtoms(DataTableId.MODELS);

export function ModelsPage() {
  const t = useTranslations();
  const m = useModelsFilter();
  const router = useRouter();
  const clearFilters = useSetAtom(clearFiltersAtom);
  const isDirty = useAtomValue(isDirtyAtom);
  const activeFilterCount = useAtomValue(activeFilterCountAtom);
  const columnSorting = useAtomValue(modelsTableAtoms.sortingAtom);
  const setColumnSorting = useSetAtom(modelsTableAtoms.sortingAtom);
  const [toolsOnly, setToolsOnly] = useAtom(toolsOnlyAtom);
  const showReset = isDirty || columnSorting.length > 0;

  // Function calling only narrows text models; carried onto an image, video
  // or audio tab it would empty the grid.
  function selectModality(next: OutputModality) {
    if (isMultimodalModality(next) && toolsOnly) setToolsOnly(false);
    m.setOutputModality(next);
  }

  function resetAll() {
    clearFilters();
    setColumnSorting([]);
  }

  const columns = useMemo(
    () =>
      buildModelColumns({
        rankMap: m.rankMap,
        offLabel: (pct) => t("MODELS.TABLE.OFF", { pct }),
        freeLabel: t("MODELS.TABLE.FREE"),
        flatNoParamsLabel: t("MODELS.TABLE.FLAT_NO_PARAMS"),
        badgeSlot: m.discountedCount > 0,
      }).filter((column) => {
        switch (column.id) {
          case "topWeekly":
            return m.filtered.some(
              (model) =>
                (m.rankMap.get(model.model_name)?.total_tokens ?? 0) > 0,
            );
          case "cacheRead":
            return m.filtered.some(
              (model) => (resolveModelPricing(model).cacheRead ?? 0) > 0,
            );
          case "context":
            return m.filtered.some(
              (model) =>
                (model.metadata?.contextWindow ??
                  model.metadata?.maxInputTokens ??
                  0) > 0,
            );
          case "success":
            return m.filtered.some((model) => model.success_rate != null);
          case "latency":
            return m.filtered.some((model) => model.avg_latency_ms != null);
          case "released":
            return m.filtered.some((model) => model.release_ts > 0);
          case "uptime":
            return (
              new Set(
                m.filtered
                  .map((model) => model.uptime_24h)
                  .filter((value) => value != null),
              ).size > 1
            );
          default:
            return true;
        }
      }),
    [m.rankMap, m.filtered, m.discountedCount, t],
  );

  const renderCardList = () => (
    <div className="space-y-3">
      {m.filtered.map((model) => (
        <ModelCard key={model.model_name} model={model} />
      ))}
    </div>
  );

  // Image / video / audio get the visual cover grid; text stays table / list.
  const renderMultimodalGrid = () => (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 @4xl:grid-cols-3 @6xl:grid-cols-4">
      {m.filtered.map((model) => (
        <li key={model.model_name}>
          <ModelCard model={model} />
        </li>
      ))}
    </ul>
  );

  const renderTable = () => (
    <DataTable
      id={DataTableId.MODELS}
      data={m.filtered}
      columns={columns}
      localSorting
      windowVirtual
      stickyHeaderTop="calc(3.5rem + 2.4375rem)"
      onRowClick={(model) =>
        router.push(modelHref(model.model_name, model.vendor))
      }
    />
  );

  return (
    <div className="w-full pt-20 pb-16">
      <ModelsUrlSync />
      <SidebarProvider
        defaultOpen
        className="relative h-auto min-h-0 overflow-visible"
      >
        <ModelsFilterSidebar models={m.models} />

        <SidebarInset className="@container max-h-none! min-w-0 overflow-visible bg-transparent px-4 md:px-6">
          <ModelsToolbar
            showReset={showReset}
            activeFilterCount={activeFilterCount}
            onReset={resetAll}
          />

          {/* Tabs + table header stick together as one unit under the navbar
              so the column labels stay flush below the tab row. h pinned to avoid CLS. */}
          <div className="scroll-surface sticky top-14 z-20 flex h-9.75 items-center gap-2 overflow-hidden">
            <SidebarTrigger
              aria-label={t("MODELS.FILTER.TITLE")}
              className="size-8 shrink-0 rounded-md border"
            />
            <ModalityTabs
              models={m.tabModels}
              value={m.outputModality}
              onChange={selectModality}
            >
              <CapabilityShortcuts />
            </ModalityTabs>
          </div>

          <SearchBox className="relative mt-3 w-full lg:hidden" />

          {/* Free only (:free) and Discounted chips, each hidden when it would match nothing */}
          <ModelsQuickFilterBar />

          {/* min-h reserves space pre-hydration. In "auto" mode we use pure CSS
              breakpoints (md:hidden cards + hidden md:block table) so SSR and
              client hydration match identically with zero React #418 jump. */}
          <div className="mt-4 min-h-svh">
            {m.filtered.length === 0 ? (
              <ModelsEmpty filtered={showReset} onReset={resetAll} />
            ) : isMultimodalModality(m.outputModality) ? (
              renderMultimodalGrid()
            ) : m.viewMode === "list" ? (
              renderCardList()
            ) : m.viewMode === "table" ? (
              <div className="overflow-x-auto">{renderTable()}</div>
            ) : (
              <>
                <div className="hidden md:block">{renderTable()}</div>
                <div className="md:hidden">{renderCardList()}</div>
              </>
            )}
          </div>
        </SidebarInset>
      </SidebarProvider>
    </div>
  );
}
