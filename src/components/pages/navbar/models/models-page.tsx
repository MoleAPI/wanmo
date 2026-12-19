"use client";

import { FirstUseGuide } from "@/components/elements/onboarding/first-use-guide";

import { DataTable } from "@/components/elements/table/data-table";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { useModelsFilter } from "@/hooks/ui/use-models-hook";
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
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useTranslations } from "next-intl";
import { useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { buildModelColumns } from "./browse/model-columns";
import { ModelListCard } from "./browse/model-list-card";
import { ModelsEmpty } from "./browse/models-empty";
import { MultimodalModelCard } from "./browse/multimodal-model-card";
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
const INITIAL_CARD_COUNT = 16;

function subscribeDesktopMq(cb: () => void) {
  const mq = window.matchMedia("(min-width: 768px)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

function isDesktopViewport() {
  return window.matchMedia("(min-width: 768px)").matches;
}

function VirtualModelCardList(props: {
  models: ReturnType<typeof useModelsFilter>["filtered"];
  rankMap: ReturnType<typeof useModelsFilter>["rankMap"];
  badgeSlot: boolean;
  /** In auto mode this container is md:hidden; skip mounting hidden desktop cards after hydration. */
  mobileOnly?: boolean;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const [documentTop, setDocumentTop] = useState(0);
  const isDesktop = useSyncExternalStore(
    subscribeDesktopMq,
    isDesktopViewport,
    () => false,
  );
  const hiddenOnDesktop = !!props.mobileOnly && isDesktop;

  useLayoutEffect(() => {
    if (hiddenOnDesktop) return;
    const el = listRef.current;
    if (!el) return;
    setDocumentTop(el.getBoundingClientRect().top + window.scrollY);
  }, [hiddenOnDesktop, props.models.length]);

  const activeCount = hiddenOnDesktop ? 0 : props.models.length;
  const virtualizer = useWindowVirtualizer({
    count: activeCount,
    estimateSize: () => 188,
    overscan: 6,
    scrollMargin: documentTop,
  });
  const items = virtualizer.getVirtualItems();

  if (hiddenOnDesktop) return <div ref={listRef} />;

  return (
    <div ref={listRef}>
      {items.length > 0 ? (
        <div
          className="relative w-full"
          style={{ height: virtualizer.getTotalSize() }}
        >
          {items.map((item) => {
            const model = props.models[item.index];
            return (
              <div
                key={model.model_name}
                data-index={item.index}
                ref={virtualizer.measureElement}
                className="pb-3"
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  transform: `translateY(${item.start - virtualizer.options.scrollMargin}px)`,
                }}
              >
                <ModelListCard
                  model={model}
                  rank={props.rankMap.get(model.model_name)}
                  badgeSlot={props.badgeSlot}
                />
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">
          {props.models.slice(0, INITIAL_CARD_COUNT).map((model) => (
            <ModelListCard
              key={model.model_name}
              model={model}
              rank={props.rankMap.get(model.model_name)}
              badgeSlot={props.badgeSlot}
            />
          ))}
        </div>
      )}
    </div>
  );
}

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
        fromRatioLabel: (ratio) => t("MODELS.PRICE.FROM_RATIO", { ratio }),
        badgeSlot: m.discountedCount > 0,
      }),
    [m.rankMap, m.discountedCount, t],
  );

  const renderCardList = (mobileOnly = false) => (
    <VirtualModelCardList
      models={m.filtered}
      rankMap={m.rankMap}
      badgeSlot={m.discountedCount > 0}
      mobileOnly={mobileOnly}
    />
  );

  // Image / video / audio get the visual cover grid; text stays table / list.
  const renderMultimodalGrid = () => (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 @4xl:grid-cols-3 @6xl:grid-cols-4">
      {m.filtered.map((model) => (
        <li key={model.model_name}>
          <MultimodalModelCard model={model} />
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
          <FirstUseGuide surfaceId="models" />
          <div data-tour="models-filters">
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
          </div>

          {/* min-h reserves space pre-hydration. In "auto" mode we use pure CSS
              breakpoints (md:hidden cards + hidden md:block table) so SSR and
              client hydration match identically with zero React #418 jump. */}
          <div data-tour="models-list" className="mt-4 min-h-svh">
            {m.filtered.length === 0 ? (
              <ModelsEmpty filtered={showReset} onReset={resetAll} />
            ) : isMultimodalModality(m.outputModality) ? (
              renderMultimodalGrid()
            ) : m.viewMode === "list" ? (
              renderCardList()
            ) : m.viewMode === "table" ? (
              renderTable()
            ) : (
              <>
                <div className="hidden md:block">{renderTable()}</div>
                <div className="md:hidden">{renderCardList(true)}</div>
              </>
            )}
          </div>
        </SidebarInset>
      </SidebarProvider>
    </div>
  );
}
