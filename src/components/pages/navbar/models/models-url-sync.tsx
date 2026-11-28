"use client";

import { OUTPUT_MODALITIES } from "@/lib/api/model-modality";
import { PUBLIC_PRICING_TIERS } from "@/lib/api/pricing";
import {
  INITIAL_MODELS_STATE,
  modelsStoreAtom,
  PRICE_MAX,
  SORT_VALUES,
  type ModelsStoreState,
} from "@/store/models-store";
import { nonEmptyArray } from "@/lib/utils/base";
import { useStore } from "jotai";
import {
  parseAsArrayOf,
  parseAsBoolean,
  parseAsFloat,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
} from "nuqs";
import { useEffect, useEffectEvent } from "react";

const PARSERS = {
  input_modalities: parseAsArrayOf(parseAsString),
  arch: parseAsArrayOf(parseAsString),
  categories: parseAsArrayOf(parseAsString),
  supported_parameters: parseAsArrayOf(parseAsString),
  providers: parseAsArrayOf(parseAsString),
  vendor: parseAsArrayOf(parseAsString),
  context: parseAsInteger,
  max_price: parseAsFloat,
  max_output_price: parseAsFloat,
  max_age_days: parseAsInteger,
  modality: parseAsStringLiteral(OUTPUT_MODALITIES),
  group: parseAsStringLiteral(PUBLIC_PRICING_TIERS),
  order: parseAsArrayOf(parseAsStringLiteral(SORT_VALUES)),
  tools: parseAsBoolean,
  free: parseAsBoolean,
  paid: parseAsBoolean,
  discounted: parseAsBoolean,
  q: parseAsString,
  view: parseAsStringLiteral(["table", "list"] as const),
};

export function ModelsUrlSync() {
  const store = useStore();
  const [params, setParams] = useQueryStates(PARSERS);
  const readSeed = useEffectEvent(() => params);
  const pushParams = useEffectEvent(setParams);

  useEffect(() => {
    let seeding = false;
    let lastPushed = "";
    const writeback = () => {
      if (seeding) return;
      const s = store.get(modelsStoreAtom);
      const priceMax = Array.isArray(s.priceRange)
        ? (s.priceRange[1] ?? PRICE_MAX)
        : PRICE_MAX;
      const nextParams = {
        input_modalities: nonEmptyArray<string>(s.inputModalities),
        arch: nonEmptyArray<string>(s.series),
        categories: nonEmptyArray<string>(s.categories),
        supported_parameters: nonEmptyArray<string>(s.supportedParameters),
        providers: nonEmptyArray<string>(s.selectedVendors),
        vendor: null,
        context: s.contextMin > 0 ? s.contextMin : null,
        max_price: priceMax < PRICE_MAX ? priceMax : null,
        max_output_price:
          s.outputPriceMax < PRICE_MAX ? s.outputPriceMax : null,
        max_age_days: s.maxAgeDays > 0 ? s.maxAgeDays : null,
        modality: s.outputModality !== "all" ? s.outputModality : null,
        group: s.selectedTier !== "all" ? s.selectedTier : null,
        order: nonEmptyArray<string>(s.sortKeys)
          ? s.sortKeys
          : s.sortOrder !== "newest"
            ? [s.sortOrder]
            : null,
        tools: s.toolsOnly ? true : null,
        free: s.freeOnly ? true : null,
        paid: s.hideFree ? true : null,
        discounted: s.discountedOnly ? true : null,
        q: s.search ? s.search : null,
        view: s.viewMode !== "auto" ? s.viewMode : null,
      };
      const key = JSON.stringify(nextParams);
      if (key === lastPushed) return;
      lastPushed = key;
      void pushParams(nextParams);
    };
    const unsub = store.sub(modelsStoreAtom, writeback);

    const seed = readSeed();

    const timer = setTimeout(() => {
      const cur = store.get(modelsStoreAtom);
      const next: ModelsStoreState = { ...cur };
      if (seed.input_modalities?.length && !nonEmptyArray(cur.inputModalities))
        next.inputModalities = seed.input_modalities;
      if (seed.arch?.length && !nonEmptyArray(cur.series))
        next.series = seed.arch;
      if (seed.categories?.length && !nonEmptyArray(cur.categories))
        next.categories = seed.categories;
      if (
        seed.supported_parameters?.length &&
        !nonEmptyArray(cur.supportedParameters)
      )
        next.supportedParameters = seed.supported_parameters;
      const prov = seed.providers ?? seed.vendor;
      if (prov?.length && !nonEmptyArray(cur.selectedVendors))
        next.selectedVendors = prov;
      if (seed.context && seed.context > 0 && cur.contextMin === 0)
        next.contextMin = seed.context;
      const curMax = Array.isArray(cur.priceRange)
        ? (cur.priceRange[1] ?? PRICE_MAX)
        : PRICE_MAX;
      if (seed.max_price && seed.max_price > 0 && curMax >= PRICE_MAX)
        next.priceRange = [0, seed.max_price];
      if (
        seed.max_output_price &&
        seed.max_output_price > 0 &&
        (cur.outputPriceMax ?? PRICE_MAX) >= PRICE_MAX
      )
        next.outputPriceMax = seed.max_output_price;
      if (
        seed.max_age_days &&
        seed.max_age_days > 0 &&
        (cur.maxAgeDays ?? 0) === 0
      )
        next.maxAgeDays = seed.max_age_days;
      if (seed.modality && cur.outputModality === "all")
        next.outputModality = seed.modality;
      if (seed.group && cur.selectedTier === "all")
        next.selectedTier = seed.group;
      if (seed.order?.length && !nonEmptyArray(cur.sortKeys))
        next.sortKeys = seed.order;
      if (seed.tools && !cur.toolsOnly) next.toolsOnly = true;
      if (seed.free && !cur.freeOnly) {
        next.freeOnly = true;
        next.hideFree = false;
      }
      if (seed.paid && !cur.hideFree && !next.freeOnly) next.hideFree = true;
      if (seed.discounted && !cur.discountedOnly) next.discountedOnly = true;
      if (seed.q && !cur.search) next.search = seed.q;
      if (seed.view && cur.viewMode === "auto") next.viewMode = seed.view;

      seeding = true;
      try {
        if (JSON.stringify(next) !== JSON.stringify(INITIAL_MODELS_STATE)) {
          store.set(modelsStoreAtom, INITIAL_MODELS_STATE);
        }
        store.set(modelsStoreAtom, next);
      } finally {
        seeding = false;
      }
      writeback();
    }, 0);
    return () => {
      clearTimeout(timer);
      unsub();
    };
  }, [store]);

  return null;
}
