"use client";

import { usePricingBrowseQuery } from "@/hooks/models/pricing-hook";
import { useRankingsQuery } from "@/hooks/models/rankings-hook";
import { matchesModality } from "@/lib/api/model-modality";
import { effectivePrice, sortModels } from "@/lib/api/model-sort";
import {
  catalogHasExplicitPublicOffers,
  getAvailablePublicTiers,
  modelMatchesPublicTier,
  resolveModelPricing,
  type ModelWithPublicPricing,
} from "@/lib/api/pricing";
import { dayjs } from "@/lib/utils/format/date";
import type { PricingCatalogModel, RankedModel } from "@/openapi";
import {
  categoriesAtom,
  contextMinAtom,
  discountedOnlyAtom,
  effectiveSortKeysAtom,
  freeOnlyAtom,
  hideFreeAtom,
  inputModalitiesAtom,
  maxAgeDaysAtom,
  outputModalityAtom,
  outputPriceMaxAtom,
  PRICE_MAX,
  priceRangeAtom,
  searchAtom,
  selectedTierAtom,
  selectedVendorsAtom,
  seriesAtom,
  supportedParametersAtom,
  toolsOnlyAtom,
  viewModeAtom,
} from "@/store/models-store";
import { useAtom, useAtomValue } from "jotai";
import { useDeferredValue, useMemo } from "react";

export const NEW_MODEL_MS = 30 * 24 * 60 * 60 * 1000;

const FREE_KEYWORDS = [
  "gratis",
  "gratuit",
  "grátis",
  "مجاني",
  "חינם",
  "मुफ़्त",
  "無料",
  "무료",
  "za darmo",
  "бесплатно",
  "ücretsiz",
  "miễn phí",
  "免费",
  "免費",
];

function matchesFreeKeyword(query: string): boolean {
  if (query.length < 2) return false;
  return FREE_KEYWORDS.some((raw) => {
    const word = raw.toLowerCase();
    return word.startsWith(query) || query.includes(word);
  });
}

export function useModelsFilter() {
  const data = usePricingBrowseQuery().data;
  const rankings = useRankingsQuery("week");

  const [search, setSearch] = useAtom(searchAtom);
  const deferredSearch = useDeferredValue(search);
  const [outputModality, setOutputModality] = useAtom(outputModalityAtom);
  const [selectedTier, setSelectedTier] = useAtom(selectedTierAtom);
  const [freeOnly, setFreeOnlyRaw] = useAtom(freeOnlyAtom);
  const [hideFree, setHideFreeRaw] = useAtom(hideFreeAtom);
  const [discountedOnly, setDiscountedOnly] = useAtom(discountedOnlyAtom);

  const selectedVendors = useAtomValue(selectedVendorsAtom);
  const viewMode = useAtomValue(viewModeAtom);
  const activeSortKeys = useAtomValue(effectiveSortKeysAtom);
  const inputModalities = useAtomValue(inputModalitiesAtom);
  const contextMin = useAtomValue(contextMinAtom);
  const priceRange = useAtomValue(priceRangeAtom);
  const outputPriceMax = useAtomValue(outputPriceMaxAtom);
  const maxAgeDays = useAtomValue(maxAgeDaysAtom);
  const series = useAtomValue(seriesAtom);
  const categories = useAtomValue(categoriesAtom);
  const supportedParameters = useAtomValue(supportedParametersAtom);
  const toolsOnly = useAtomValue(toolsOnlyAtom);

  const setFreeOnly = (next: boolean) => {
    setFreeOnlyRaw(next);
    if (next && hideFree) setHideFreeRaw(false);
  };

  const models = useMemo(
    () =>
      ((data?.models ??
        []) as ModelWithPublicPricing<PricingCatalogModel>[]),
    [data?.models],
  );

  const hasExplicitOffers = useMemo(
    () => catalogHasExplicitPublicOffers(models),
    [models],
  );

  const availableTiers = useMemo(
    () => getAvailablePublicTiers(models),
    [models],
  );

  const freeCount = useMemo(
    () => models.filter((m) => m.is_free).length,
    [models],
  );

  const discountedCount = useMemo(
    () =>
      models.filter(
        (m) =>
          !m.is_free && resolveModelPricing(m, selectedTier).discountPct > 0,
      ).length,
    [models, selectedTier],
  );

  const rankMap = useMemo(
    () =>
      new Map<string, RankedModel>(
        (rankings.data?.models ?? []).map((row) => [row.model_name, row]),
      ),
    [rankings.data?.models],
  );

  const query = deferredSearch.trim().toLowerCase();
  const ageCutoff =
    maxAgeDays > 0 ? dayjs().valueOf() - maxAgeDays * 86_400_000 : 0;

  const tabModels = useMemo(
    () =>
      models.filter((model) => {
        const matchesSearch =
          query.length === 0 ||
          model.model_name.toLowerCase().includes(query) ||
          (model.vendor?.toLowerCase().includes(query) ?? false) ||
          (model.is_free && matchesFreeKeyword(query));
        const matchesVendor =
          selectedVendors.length === 0 ||
          selectedVendors.includes(model.vendor);
        const modelInputs = model.metadata?.inputModalities ?? [];
        const matchesInputModalities =
          inputModalities.length === 0 ||
          inputModalities.every((mod) => modelInputs.includes(mod));
        const ctx =
          model.metadata?.contextWindow ?? model.metadata?.maxInputTokens ?? 0;
        const matchesContext = contextMin === 0 || ctx >= contextMin;
        const resolved = resolveModelPricing(model, selectedTier);
        const price = resolved.hasExplicitOffers
          ? resolved.fixed > 0
            ? resolved.fixed
            : resolved.input
          : effectivePrice(model);
        const matchesPrice =
          price >= priceRange[0] &&
          (priceRange[1] >= PRICE_MAX || price <= priceRange[1]);
        const outputVal = resolved.hasExplicitOffers
          ? resolved.output
          : model.output_price;
        const matchesOutputPrice =
          outputPriceMax >= PRICE_MAX || outputVal <= outputPriceMax;
        const ts = model.release_ts;
        const matchesAge = ageCutoff === 0 || (ts > 0 && ts >= ageCutoff);
        const modelCats = model.metadata?.categories ?? model.tags;
        const matchesCategories =
          categories.length === 0 ||
          categories.some((c) => modelCats.includes(c));
        const matchesSeries =
          series.length === 0 ||
          (model.metadata?.series
            ? series.includes(model.metadata?.series)
            : false);
        const modelParams = model.metadata?.supportedParametersAll ?? [];
        const matchesParams =
          supportedParameters.length === 0 ||
          supportedParameters.every((p) => modelParams.includes(p));
        const matchesTools =
          !toolsOnly || model.metadata?.supportsTools === true;
        const matchesTier = modelMatchesPublicTier(
          model,
          selectedTier,
          hasExplicitOffers,
        );
        const matchesFree = !freeOnly || model.is_free;
        const matchesPaid = !hideFree || !model.is_free;
        const matchesDiscount =
          !discountedOnly || (!model.is_free && resolved.discountPct > 0);
        return (
          matchesSearch &&
          matchesVendor &&
          matchesInputModalities &&
          matchesContext &&
          matchesPrice &&
          matchesOutputPrice &&
          matchesAge &&
          matchesSeries &&
          matchesCategories &&
          matchesParams &&
          matchesTools &&
          matchesTier &&
          matchesFree &&
          matchesPaid &&
          matchesDiscount
        );
      }),
    [
      models,
      query,
      selectedVendors,
      inputModalities,
      contextMin,
      selectedTier,
      priceRange,
      outputPriceMax,
      ageCutoff,
      categories,
      series,
      supportedParameters,
      toolsOnly,
      hasExplicitOffers,
      freeOnly,
      hideFree,
      discountedOnly,
    ],
  );

  const filtered = useMemo(
    () =>
      sortModels(
        tabModels.filter((model) => matchesModality(model, outputModality)),
        (m) => m,
        activeSortKeys,
        rankMap,
        selectedTier,
      ),
    [tabModels, outputModality, activeSortKeys, rankMap, selectedTier],
  );

  return {
    search,
    setSearch,
    outputModality,
    setOutputModality,
    selectedTier,
    setSelectedTier,
    freeOnly,
    setFreeOnly,
    discountedOnly,
    setDiscountedOnly,
    availableTiers,
    freeCount,
    discountedCount,
    viewMode,
    models,
    tabModels,
    filtered,
    rankMap,
  };
}
