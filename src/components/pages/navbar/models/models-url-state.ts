import { OUTPUT_MODALITIES } from "@/lib/api/model-modality";
import { nonEmptyArray } from "@/lib/utils/base";
import {
  INITIAL_MODELS_STATE,
  PRICE_MAX,
  SORT_VALUES,
  type ModelsStoreState,
} from "@/store/models-store";
import {
  parseAsArrayOf,
  parseAsBoolean,
  parseAsFloat,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  type inferParserType,
} from "nuqs";

export const MODELS_URL_PARSERS = {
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
  order: parseAsArrayOf(parseAsStringLiteral(SORT_VALUES)),
  tools: parseAsBoolean,
  free: parseAsBoolean,
  paid: parseAsBoolean,
  discounted: parseAsBoolean,
  q: parseAsString,
  view: parseAsStringLiteral(["table", "list"] as const),
};

export type ModelsUrlParams = inferParserType<typeof MODELS_URL_PARSERS>;

/** What a bare `/models` parses to. */
export const EMPTY_MODELS_URL_PARAMS: ModelsUrlParams = {
  input_modalities: null,
  arch: null,
  categories: null,
  supported_parameters: null,
  providers: null,
  vendor: null,
  context: null,
  max_price: null,
  max_output_price: null,
  max_age_days: null,
  modality: null,
  order: null,
  tools: null,
  free: null,
  paid: null,
  discounted: null,
  q: null,
  view: null,
};

/** Store -> URL. Default values map to null so they never appear in the URL. */
export function modelsStateToParams(s: ModelsStoreState): ModelsUrlParams {
  const priceMax = Array.isArray(s.priceRange)
    ? (s.priceRange[1] ?? PRICE_MAX)
    : PRICE_MAX;
  return {
    input_modalities: nonEmptyArray<string>(s.inputModalities),
    arch: nonEmptyArray<string>(s.series),
    categories: nonEmptyArray<string>(s.categories),
    supported_parameters: nonEmptyArray<string>(s.supportedParameters),
    providers: nonEmptyArray<string>(s.selectedVendors),
    vendor: null,
    context: s.contextMin > 0 ? s.contextMin : null,
    max_price: priceMax < PRICE_MAX ? priceMax : null,
    max_output_price: s.outputPriceMax < PRICE_MAX ? s.outputPriceMax : null,
    max_age_days: s.maxAgeDays > 0 ? s.maxAgeDays : null,
    modality: s.outputModality !== "all" ? s.outputModality : null,
    order: nonEmptyArray(s.sortKeys)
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
}

/** URL -> store. The URL is the ONLY source of filter state: a bare `/models`
 *  is the unfiltered catalog whatever an older cookie or a previous visit held.
 *  Only the view preferences (`viewMode`, `collapsedVendors`) carry over from
 *  `prefs`. A stale persisted `freeOnly` once turned every bare visit into
 *  `?free=true` with zero models. */
export function modelsStateFromParams(
  prefs: Pick<ModelsStoreState, "viewMode" | "collapsedVendors">,
  p: ModelsUrlParams,
): ModelsStoreState {
  const next: ModelsStoreState = {
    ...INITIAL_MODELS_STATE,
    viewMode: prefs.viewMode,
    collapsedVendors: prefs.collapsedVendors,
  };
  if (p.input_modalities?.length) next.inputModalities = p.input_modalities;
  if (p.arch?.length) next.series = p.arch;
  if (p.categories?.length) next.categories = p.categories;
  if (p.supported_parameters?.length)
    next.supportedParameters = p.supported_parameters;
  const prov = p.providers ?? p.vendor;
  if (prov?.length) next.selectedVendors = prov;
  if (p.context && p.context > 0) next.contextMin = p.context;
  if (p.max_price && p.max_price > 0) next.priceRange = [0, p.max_price];
  if (p.max_output_price && p.max_output_price > 0)
    next.outputPriceMax = p.max_output_price;
  if (p.max_age_days && p.max_age_days > 0) next.maxAgeDays = p.max_age_days;
  if (p.modality) next.outputModality = p.modality;
  if (p.order?.length) next.sortKeys = p.order;
  if (p.tools === true) next.toolsOnly = true;
  if (p.free === true) next.freeOnly = true;
  else if (p.paid === true) next.hideFree = true;
  if (p.discounted === true) next.discountedOnly = true;
  if (p.q) next.search = p.q;
  if (p.view) next.viewMode = p.view;
  return next;
}
