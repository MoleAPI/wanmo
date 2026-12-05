import { describe, expect, test } from "bun:test";
import { createStore } from "jotai";
import { createSerializer } from "nuqs";
import {
  activeFilterCountAtom,
  directoryVisibleAtom,
  effectiveFreeOnly,
  INITIAL_MODELS_STATE,
  modelsStoreAtom,
  pickModelsPrefs,
  type ModelsStoreState,
} from "@/store/models-store";
import {
  EMPTY_MODELS_URL_PARAMS,
  MODELS_URL_PARSERS,
  modelsStateFromParams,
  modelsStateToParams,
} from "./models-url-state";

const serialize = createSerializer(MODELS_URL_PARSERS);
const PREFS: Pick<ModelsStoreState, "viewMode" | "collapsedVendors"> = {
  viewMode: "auto",
  collapsedVendors: [],
};

describe("bare /models (P0-1)", () => {
  test("bare URL seeds the unfiltered catalog and writes no free=true", () => {
    const state = modelsStateFromParams(
      { viewMode: "auto", collapsedVendors: [] },
      EMPTY_MODELS_URL_PARAMS,
    );
    expect(state).toEqual(INITIAL_MODELS_STATE);
    expect(state.freeOnly).toBe(false);
    const params = modelsStateToParams(state);
    expect(params.free).toBeNull();
    expect(serialize("/models", params)).toBe("/models");
  });

  test("a stale freeOnly in the store never survives a bare URL", () => {
    const stale: ModelsStoreState = {
      ...INITIAL_MODELS_STATE,
      freeOnly: true,
      search: "old query",
      outputModality: "image",
    };
    const state = modelsStateFromParams(stale, EMPTY_MODELS_URL_PARAMS);
    expect(state.freeOnly).toBe(false);
    expect(state.search).toBe("");
    expect(state.outputModality).toBe("all");
    expect(modelsStateToParams(state).free).toBeNull();
  });

  test("the cookie keeps only view preferences, never filters", () => {
    const cookie = {
      ...INITIAL_MODELS_STATE,
      freeOnly: true,
      hideFree: true,
      search: "gpt",
      viewMode: "list",
      collapsedVendors: ["openai", 42],
    };
    expect(pickModelsPrefs(cookie)).toEqual({
      viewMode: "list",
      collapsedVendors: ["openai"],
    });
    expect(pickModelsPrefs({ viewMode: "grid" })).toEqual({});
    expect(pickModelsPrefs("garbage")).toEqual({});
    expect(pickModelsPrefs(null)).toEqual({});
  });

  test("refresh is stable: state -> URL -> state round-trips", () => {
    const filtered: ModelsStoreState = {
      ...INITIAL_MODELS_STATE,
      search: "claude",
      outputModality: "image",
      selectedVendors: ["anthropic"],
      toolsOnly: true,
      contextMin: 128000,
    };
    const once = modelsStateFromParams(PREFS, modelsStateToParams(filtered));
    const twice = modelsStateFromParams(PREFS, modelsStateToParams(once));
    expect(once).toEqual(filtered);
    expect(twice).toEqual(once);

    const bare = modelsStateFromParams(PREFS, EMPTY_MODELS_URL_PARAMS);
    const reloaded = modelsStateFromParams(PREFS, modelsStateToParams(bare));
    expect(reloaded).toEqual(INITIAL_MODELS_STATE);
  });

  test("explicit ?free=true turns the free filter on", () => {
    const state = modelsStateFromParams(PREFS, {
      ...EMPTY_MODELS_URL_PARAMS,
      free: true,
      paid: true,
    });
    expect(state.freeOnly).toBe(true);
    // free wins over paid, the two never combine into an empty list
    expect(state.hideFree).toBe(false);
    expect(serialize("/models", modelsStateToParams(state))).toBe(
      "/models?free=true",
    );
  });

  test("a free-only flag is ignored when the catalog has no :free model", () => {
    expect(effectiveFreeOnly(true, 0)).toBe(false);
    expect(effectiveFreeOnly(true, 3)).toBe(true);
    expect(effectiveFreeOnly(false, 3)).toBe(false);
  });
});

describe("/models directory dedup (P1-3)", () => {
  test("directory shows on the unfiltered catalog only", () => {
    const store = createStore();
    store.set(modelsStoreAtom, INITIAL_MODELS_STATE);
    expect(store.get(activeFilterCountAtom)).toBe(0);
    expect(store.get(directoryVisibleAtom)).toBe(true);

    for (const patch of [
      { search: "gpt" },
      { outputModality: "video" },
      { selectedVendors: ["google"] },
      { categories: ["coding"] },
      { toolsOnly: true },
    ] satisfies Partial<ModelsStoreState>[]) {
      store.set(modelsStoreAtom, { ...INITIAL_MODELS_STATE, ...patch });
      expect(store.get(directoryVisibleAtom)).toBe(false);
    }
  });
});
