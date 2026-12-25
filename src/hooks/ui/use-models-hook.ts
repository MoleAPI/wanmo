"use client";

import { usePricingBrowseQuery } from "@/hooks/models/pricing-hook";
import { useRankingsQuery } from "@/hooks/models/rankings-hook";
import { matchesModality } from "@/lib/api/model-modality";
import { withResolvedVendor } from "@/lib/api/model-vendor";
import { effectivePrice, sortModels } from "@/lib/api/model-sort";
import {
  resolveModelPricing,
  type ModelWithPublicPricing,
} from "@/lib/api/pricing";
import { dayjs } from "@/lib/utils/format/date";
import type { PricingCatalogModel, RankedModel } from "@/openapi";
import {
  categoriesAtom,
  contextMinAtom,
  discountedOnlyAtom,
  effectiveFreeOnly,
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
  selectedVendorsAtom,
  seriesAtom,
  supportedParametersAtom,
  toolsOnlyAtom,
  viewModeAtom,
  modelsStoreAtom,
  type ModelsStoreState,
} from "@/store/models-store";
import { useAtom, useAtomValue, useStore } from "jotai";
import { tierModel } from "@/lib/api/auto-tiers";
import { useDeferredValue, useMemo, useState } from "react";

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

export function discountedFilterState(
  state: ModelsStoreState,
  models: readonly ModelWithPublicPricing<PricingCatalogModel>[],
  next: boolean,
): ModelsStoreState {
  const discounts = models.filter(
    (model) => !model.is_free && resolveModelPricing(model).discountPct > 0,
  );
  return {
    ...state,
    discountedOnly: next,
    outputModality:
      next &&
      !state.discountedOnly &&
      state.outputModality !== "all" &&
      discounts.length > 0 &&
      !discounts.some((model) => matchesModality(model, state.outputModality))
        ? "all"
        : state.outputModality,
  };
}

export function useDiscountedFilter(
  models: readonly ModelWithPublicPricing<PricingCatalogModel>[],
) {
  const store = useStore();
  return (next: boolean) => {
    const previous = store.get(modelsStoreAtom);
    store.set(modelsStoreAtom, discountedFilterState(previous, models, next));
    if (!next || previous.discountedOnly) return;
    const list = document.querySelector('[data-tour="models-list"]');
    if (!list) return;
    const top = list.getBoundingClientRect().top + window.scrollY;
    if (window.scrollY > top)
      window.scrollTo({
        top: Math.max(0, top - 96),
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
  };
}

export function useModelsFilter() {
  const data = usePricingBrowseQuery().data;
  const rankings = useRankingsQuery("week");

  const [search, setSearch] = useAtom(searchAtom);
  const deferredSearch = useDeferredValue(search);
  const [outputModality, setOutputModality] = useAtom(outputModalityAtom);
  const [freeOnly, setFreeOnlyRaw] = useAtom(freeOnlyAtom);
  const [hideFree, setHideFreeRaw] = useAtom(hideFreeAtom);
  const discountedOnly = useAtomValue(discountedOnlyAtom);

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

  // An "Unknown" vendor is filled from the model id (veo-* -> Google) before
  // anything renders, filters or links on it.
  const [tier, setTier] = useState("");
  const allModels = useMemo(
    () =>
      (
        (data?.models ?? []) as ModelWithPublicPricing<PricingCatalogModel>[]
      ).map(withResolvedVendor),
    [data?.models],
  );

  const models = useMemo(
    () => (tier ? allModels.flatMap((m) => tierModel(m, tier)) : allModels),
    [allModels, tier],
  );
  const freeCount = useMemo(
    () => models.filter((m) => m.is_free).length,
    [models],
  );
  const setDiscountedOnly = useDiscountedFilter(models);
  const freeActive = effectiveFreeOnly(freeOnly, freeCount);

  // Only verified provider_official comparisons count as a discount.
  const discountedCount = useMemo(
    () =>
      models.filter((m) => !m.is_free && resolveModelPricing(m).discountPct > 0)
        .length,
    [models],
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
        const resolved = resolveModelPricing(model);
        // No single price: a price limit cannot vouch for it.
        const price = resolved.usageTiered
          ? Infinity
          : resolved.hasExplicitOffers
            ? resolved.fixed > 0
              ? resolved.fixed
              : resolved.input
            : effectivePrice(model);
        const matchesPrice =
          price >= priceRange[0] &&
          (priceRange[1] >= PRICE_MAX || price <= priceRange[1]);
        const outputVal = resolved.usageTiered
          ? Infinity
          : resolved.hasExplicitOffers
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
        const matchesFree = !freeActive || model.is_free;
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
      priceRange,
      outputPriceMax,
      ageCutoff,
      categories,
      series,
      supportedParameters,
      toolsOnly,
      freeActive,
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
      ),
    [tabModels, outputModality, activeSortKeys, rankMap],
  );

  return {
    tier,
    setTier,
    allModels,
    search,
    setSearch,
    outputModality,
    setOutputModality,
    freeOnly,
    setFreeOnly,
    discountedOnly,
    setDiscountedOnly,
    freeCount,
    discountedCount,
    viewMode,
    models,
    tabModels,
    filtered,
    rankMap,
  };
}
