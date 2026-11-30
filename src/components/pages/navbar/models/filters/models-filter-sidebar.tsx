"use client";

import { matchesModality } from "@/lib/api/model-modality";
import { isMultimodalModality } from "@/lib/api/multimodal-cover";
import {
  resolveModelPricing,
  showFreeSurfaces,
  type ModelWithPublicPricing,
} from "@/lib/api/pricing";
import type { PricingCatalogModel } from "@/openapi";
import {
  categoriesAtom,
  clearFiltersAtom,
  contextMinAtom,
  inputModalitiesAtom,
  isDirtyAtom,
  maxAgeDaysAtom,
  outputModalityAtom,
  outputPriceMaxAtom,
  priceRangeAtom,
  selectedVendorsAtom,
  seriesAtom,
  supportedParametersAtom,
  toolsOnlyAtom,
  discountedOnlyAtom,
  hideFreeAtom,
} from "@/store/models-store";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useTranslations } from "next-intl";
import {
  ContextGroup,
  InputModalitiesGroup,
  ModelAgeGroup,
  MultiSelectGroup,
  PriceGroup,
  ToolsGroup,
  PricingGroup,
  FilterSidebarShell,
} from "./filter-groups";

/**
 * The release-age filter only shows where it can narrow something: not on
 * image / video / audio tabs, and not while no model on the tab carries a
 * release date (it would filter everything out). An active value always
 * shows, so a URL that set it can still be cleared here.
 */
export function showAgeFilter(input: {
  models: readonly { release_ts: number; type: string; model_name: string }[];
  outputModality: Parameters<typeof matchesModality>[1];
  maxAgeDays: number;
}): boolean {
  if (input.maxAgeDays > 0) return true;
  if (isMultimodalModality(input.outputModality)) return false;
  return input.models.some(
    (m) => m.release_ts > 0 && matchesModality(m, input.outputModality),
  );
}

function uniqueSorted(values: string[]): string[] {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b));
}

export function ModelsFilterSidebar(props: { models: PricingCatalogModel[] }) {
  const t = useTranslations();

  const [inputModalities, setInputModalities] = useAtom(inputModalitiesAtom);
  const [contextMin, setContextMin] = useAtom(contextMinAtom);
  const [priceRange, setPriceRange] = useAtom(priceRangeAtom);
  const [outputPriceMax, setOutputPriceMax] = useAtom(outputPriceMaxAtom);
  const [maxAgeDays, setMaxAgeDays] = useAtom(maxAgeDaysAtom);
  const [series, setSeries] = useAtom(seriesAtom);
  const [categories, setCategories] = useAtom(categoriesAtom);
  const [supportedParameters, setSupportedParameters] = useAtom(
    supportedParametersAtom,
  );
  const [selectedVendors, setSelectedVendors] = useAtom(selectedVendorsAtom);
  const [toolsOnly, setToolsOnly] = useAtom(toolsOnlyAtom);
  const [hideFree, setHideFree] = useAtom(hideFreeAtom);
  const [discountedOnly, setDiscountedOnly] = useAtom(discountedOnlyAtom);
  const outputModality = useAtomValue(outputModalityAtom);
  const isDirty = useAtomValue(isDirtyAtom);
  const clearFilters = useSetAtom(clearFiltersAtom);

  const seriesOptions = uniqueSorted(
    props.models
      .map((m) => m.metadata?.series)
      .filter((s): s is string => Boolean(s)),
  );
  const typeTags = new Set(["text", "image", "video", "audio", "embedding"]);
  const categoryOptions = uniqueSorted(
    props.models.flatMap((m) =>
      m.metadata?.categories && m.metadata?.categories.length > 0
        ? m.metadata?.categories
        : m.tags.filter((tag) => !typeTags.has(tag.toLowerCase())),
    ),
  );
  const paramOptions = uniqueSorted(
    props.models.flatMap((m) => m.metadata?.supportedParametersAll ?? []),
  );
  const vendorOptions = uniqueSorted(props.models.map((m) => m.vendor));

  return (
    <FilterSidebarShell showReset={isDirty} onReset={() => clearFilters()}>
      {!isMultimodalModality(outputModality) && (
        <>
          <InputModalitiesGroup
            value={inputModalities}
            onChange={setInputModalities}
          />
          <ToolsGroup value={toolsOnly} onChange={setToolsOnly} />
        </>
      )}
      <PricingGroup
        value={hideFree}
        onChange={setHideFree}
        discountedOnly={discountedOnly}
        onDiscountedOnlyChange={setDiscountedOnly}
        showHideFree={showFreeSurfaces(
          props.models.filter((m) => m.is_free).length,
        )}
        showDiscounted={props.models.some(
          (m) =>
            !m.is_free &&
            resolveModelPricing(m as ModelWithPublicPricing).discountPct > 0,
        )}
      />
      {!isMultimodalModality(outputModality) && (
        <ContextGroup value={contextMin} onChange={setContextMin} />
      )}
      <PriceGroup
        label={t("MODELS.FILTER.PROMPT_PRICING")}
        value={priceRange[1]}
        onChange={(n) => setPriceRange([0, n])}
      />
      <PriceGroup
        label={t("MODELS.FILTER.OUTPUT_PRICING")}
        value={outputPriceMax}
        onChange={setOutputPriceMax}
      />
      {showAgeFilter({
        models: props.models,
        outputModality,
        maxAgeDays,
      }) && <ModelAgeGroup value={maxAgeDays} onChange={setMaxAgeDays} />}
      {!isMultimodalModality(outputModality) && (
        <>
          <MultiSelectGroup
            label={t("MODELS.FILTER.SERIES")}
            options={seriesOptions}
            value={series}
            onChange={setSeries}
          />
          <MultiSelectGroup
            label={t("MODELS.FILTER.CATEGORIES")}
            options={categoryOptions}
            value={categories}
            onChange={setCategories}
          />
          <MultiSelectGroup
            label={t("MODELS.FILTER.SUPPORTED_PARAMETERS")}
            options={paramOptions}
            value={supportedParameters}
            onChange={setSupportedParameters}
          />
        </>
      )}
      <MultiSelectGroup
        label={t("MODELS.FILTER.PROVIDERS")}
        options={vendorOptions}
        value={selectedVendors}
        onChange={setSelectedVendors}
      />
    </FilterSidebarShell>
  );
}
