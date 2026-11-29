import type { OutputModality } from "@/lib/api/model-modality";
import { jotaiCookieStorage, storeFieldAtom } from "@/lib/config/table-storage";
import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";

export type ViewMode = "auto" | "table" | "list";
export type SortOrder =
  | "newest"
  | "popular"
  | "topWeekly"
  | "name"
  | "priceAsc"
  | "priceDesc"
  | "contextDesc"
  | "uptimeDesc"
  | "successDesc"
  | "discountDesc";

export const SORT_VALUES: readonly SortOrder[] = [
  "popular",
  "newest",
  "topWeekly",
  "priceAsc",
  "priceDesc",
  "contextDesc",
  "discountDesc",
  "uptimeDesc",
  "successDesc",
  "name",
];

export type ModelsStoreState = {
  search: string;
  outputModality: OutputModality;
  selectedVendors: string[];
  viewMode: ViewMode;
  // Index 0 is primary, later keys break its ties; empty falls back to sortOrder.
  sortKeys: SortOrder[];
  sortOrder: SortOrder;
  collapsedVendors: string[];
  inputModalities: string[];
  contextMin: number;
  priceRange: [number, number];
  outputPriceMax: number;
  maxAgeDays: number;
  series: string[];
  categories: string[];
  supportedParameters: string[];
  toolsOnly: boolean;
  freeOnly: boolean;
  hideFree: boolean;
  discountedOnly: boolean;
};

const MODELS_STORE_KEY = "models-store";

export const PRICE_MAX = 100;

export const INITIAL_MODELS_STATE: ModelsStoreState = {
  search: "",
  outputModality: "all",
  selectedVendors: [],
  viewMode: "auto",
  sortKeys: [],
  sortOrder: "newest",
  collapsedVendors: [],
  inputModalities: [],
  contextMin: 0,
  priceRange: [0, PRICE_MAX],
  outputPriceMax: PRICE_MAX,
  maxAgeDays: 0,
  series: [],
  categories: [],
  supportedParameters: [],
  toolsOnly: false,
  freeOnly: false,
  hideFree: false,
  discountedOnly: false,
};

const isViewMode = (v: unknown): v is ViewMode =>
  v === "auto" || v === "table" || v === "list";

/** The only fields that outlive a visit. Filters belong to the URL (nuqs, see
 *  models-url-sync): a persisted `freeOnly` once rewrote every bare /models
 *  visit to `?free=true` and showed zero models. */
export function pickModelsPrefs(
  raw: unknown,
): Partial<Pick<ModelsStoreState, "viewMode" | "collapsedVendors">> {
  if (!raw || typeof raw !== "object") return {};
  const out: Partial<Pick<ModelsStoreState, "viewMode" | "collapsedVendors">> =
    {};
  if ("viewMode" in raw && isViewMode(raw.viewMode))
    out.viewMode = raw.viewMode;
  if ("collapsedVendors" in raw && Array.isArray(raw.collapsedVendors))
    out.collapsedVendors = raw.collapsedVendors.filter(
      (v): v is string => typeof v === "string",
    );
  return out;
}

const modelsPrefsStorage = {
  getItem(key: string, initialValue: ModelsStoreState): ModelsStoreState {
    return {
      ...initialValue,
      ...pickModelsPrefs(jotaiCookieStorage.getItem<unknown>(key, null)),
    };
  },
  setItem(key: string, value: ModelsStoreState) {
    jotaiCookieStorage.setItem(key, pickModelsPrefs(value));
  },
  removeItem(key: string) {
    jotaiCookieStorage.removeItem(key);
  },
};

export const modelsStoreAtom = atomWithStorage<ModelsStoreState>(
  MODELS_STORE_KEY,
  INITIAL_MODELS_STATE,
  modelsPrefsStorage,
);

const arr = (val: unknown): string[] => (Array.isArray(val) ? val : []);

const field = <K extends keyof ModelsStoreState>(
  key: K,
  normalize?: (v: ModelsStoreState[K]) => ModelsStoreState[K],
) => storeFieldAtom(modelsStoreAtom, INITIAL_MODELS_STATE, key, normalize);

export const searchAtom = field("search");
export const selectedVendorsAtom = field("selectedVendors", arr);
export const outputModalityAtom = field("outputModality");
export const viewModeAtom = field("viewMode", (v) =>
  isViewMode(v) ? v : "auto",
);
const sortOrderAtom = field("sortOrder");
export const sortKeysAtom = field("sortKeys", (v) =>
  Array.isArray(v) ? v.filter((k) => SORT_VALUES.includes(k)) : [],
);
export const effectiveSortKeysAtom = atom<SortOrder[]>((get) => {
  const keys = get(sortKeysAtom);
  return keys.length > 0 ? keys : [get(sortOrderAtom)];
});
export const inputModalitiesAtom = field("inputModalities", arr);
export const contextMinAtom = field("contextMin");
export const priceRangeAtom = field("priceRange", (v) =>
  Array.isArray(v) && v.length === 2 ? [v[0], v[1]] : [0, PRICE_MAX],
);
export const outputPriceMaxAtom = field("outputPriceMax");
export const maxAgeDaysAtom = field("maxAgeDays");
export const seriesAtom = field("series", arr);
export const categoriesAtom = field("categories", arr);
export const supportedParametersAtom = field("supportedParameters", arr);
export const toolsOnlyAtom = field("toolsOnly", (v) => v === true);
export const freeOnlyAtom = field("freeOnly", (v) => v === true);
export const hideFreeAtom = field("hideFree", (v) => v === true);
export const discountedOnlyAtom = field("discountedOnly", (v) => v === true);
export const collapsedVendorsAtom = field("collapsedVendors", arr);

export const toggleVendorCollapsedAtom = atom(
  null,
  (get, set, vendor: string) => {
    const current = get(collapsedVendorsAtom);
    set(
      collapsedVendorsAtom,
      current.includes(vendor)
        ? current.filter((v) => v !== vendor)
        : [...current, vendor],
    );
  },
);

export const clearFiltersAtom = atom(null, (get, set) => {
  const s = get(modelsStoreAtom);
  set(modelsStoreAtom, {
    ...INITIAL_MODELS_STATE,
    collapsedVendors: arr(s.collapsedVendors),
  });
});

export const activeFilterCountAtom = atom((get) => {
  let n = 0;
  if (get(searchAtom).trim().length > 0) n++;
  if (get(outputModalityAtom) !== "all") n++;
  n += get(selectedVendorsAtom).length;
  n += get(inputModalitiesAtom).length;
  n += get(seriesAtom).length;
  n += get(categoriesAtom).length;
  n += get(supportedParametersAtom).length;
  if (get(toolsOnlyAtom)) n++;
  if (get(freeOnlyAtom)) n++;
  if (get(hideFreeAtom)) n++;
  if (get(discountedOnlyAtom)) n++;
  if (get(contextMinAtom) > 0) n++;
  if (get(priceRangeAtom)[1] < PRICE_MAX) n++;
  if (get(outputPriceMaxAtom) < PRICE_MAX) n++;
  if (get(maxAgeDaysAtom) > 0) n++;
  return n;
});

export const isDirtyAtom = atom(
  (get) =>
    get(activeFilterCountAtom) > 0 ||
    get(sortKeysAtom).length > 0 ||
    get(sortOrderAtom) !== "newest" ||
    get(viewModeAtom) !== "auto",
);

/** The SSR "popular by modality" directory competes with filtered results, so
 *  it shows only on the unfiltered catalog. */
export const directoryVisibleAtom = atom(
  (get) => get(activeFilterCountAtom) === 0,
);

/** A free-only filter over a catalog with no `:free` model would hide every
 *  model (and its chip is not rendered), so it is ignored until a free model
 *  exists. */
export function effectiveFreeOnly(freeOnly: boolean, freeCount: number) {
  return freeOnly && freeCount > 0;
}
