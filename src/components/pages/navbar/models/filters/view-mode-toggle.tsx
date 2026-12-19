"use client";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { isMultimodalModality } from "@/lib/api/multimodal-cover";
import {
  viewModeAtom,
  outputModalityAtom,
  type ViewMode as ModelsViewMode,
} from "@/store/models-store";
import { useAtom, useAtomValue } from "jotai";
import { useTranslations } from "next-intl";

export type ViewMode = "table" | "list";

export function ViewModeToggle() {
  const [viewMode, setViewMode] = useAtom(viewModeAtom);
  const modality = useAtomValue(outputModalityAtom);
  if (isMultimodalModality(modality)) return null;
  return <ViewModeButtons value={viewMode} onChange={setViewMode} />;
}

export function ViewModeButtons(props: {
  value: ModelsViewMode;
  onChange: (next: ViewMode) => void;
}) {
  if (props.value === "auto")
    return (
      <>
        <div className="hidden md:block">
          <SelectedViewModeButtons {...props} value="table" />
        </div>
        <div className="md:hidden">
          <SelectedViewModeButtons {...props} value="list" />
        </div>
      </>
    );
  return <SelectedViewModeButtons {...props} />;
}

function SelectedViewModeButtons(props: {
  value: ModelsViewMode;
  onChange: (next: ViewMode) => void;
}) {
  const t = useTranslations();
  const viewMode = props.value;
  const setViewMode = props.onChange;

  return (
    <div className="border-border flex items-center gap-0.5 rounded-md border p-0.5 md:gap-1 md:p-1">
      <Button
        variant={viewMode === "table" ? "secondary" : "ghost"}
        size="icon-sm"
        onClick={() => setViewMode("table")}
        aria-label={t("MODELS.VIEW.TABLE")}
        aria-pressed={viewMode === "table"}
        title={t("MODELS.VIEW.TABLE")}
        className="h-7 w-7 rounded-md"
      >
        <Icon name="layout-dashboard" className="h-3.5 w-3.5 md:h-4 md:w-4" />
      </Button>
      <Button
        variant={viewMode === "list" ? "secondary" : "ghost"}
        size="icon-sm"
        onClick={() => setViewMode("list")}
        aria-label={t("MODELS.VIEW.LIST")}
        aria-pressed={viewMode === "list"}
        title={t("MODELS.VIEW.LIST")}
        className="h-7 w-7 rounded-md"
      >
        <Icon name="list" className="h-3.5 w-3.5 md:h-4 md:w-4" />
      </Button>
    </div>
  );
}
