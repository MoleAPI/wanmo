"use client";

import { modelsStoreAtom } from "@/store/models-store";
import { useStore } from "jotai";
import { useSearchParams } from "next/navigation";
import { createLoader, createSerializer } from "nuqs";
import { useLayoutEffect, useRef } from "react";
import {
  MODELS_URL_PARSERS,
  modelsStateFromParams,
  modelsStateToParams,
} from "./models-url-state";

const load = createLoader(MODELS_URL_PARSERS);
const serialize = createSerializer(MODELS_URL_PARSERS);

export function bindModelsUrl(
  store: ReturnType<typeof useStore>,
  browser: Pick<
    Window,
    "location" | "history" | "addEventListener" | "removeEventListener"
  >,
) {
  let applying = false;
  let lastSearch: string | undefined;
  let initial = true;
  const read = () => {
    const search = browser.location.search;
    if (search === lastSearch) return;
    lastSearch = search;
    applying = true;
    try {
      const current = store.get(modelsStoreAtom);
      store.set(
        modelsStoreAtom,
        modelsStateFromParams(
          { ...current, viewMode: initial ? current.viewMode : "auto" },
          load(search),
        ),
      );
      initial = false;
    } finally {
      applying = false;
    }
  };
  // Subscribe first so persisted preferences mount before the URL is applied.
  const unsubscribe = store.sub(modelsStoreAtom, () => {
    if (applying || initial) return;
    const url = serialize(
      browser.location.href,
      modelsStateToParams(store.get(modelsStoreAtom)),
    );
    lastSearch = new URL(url).search;
    if (url !== browser.location.href)
      browser.history.replaceState(browser.history.state, "", url);
  });
  read();
  browser.addEventListener("popstate", read);
  return {
    read,
    dispose() {
      unsubscribe();
      browser.removeEventListener("popstate", read);
    },
  };
}

export function ModelsUrlSync() {
  const store = useStore();
  const params = useSearchParams();
  const binding = useRef<ReturnType<typeof bindModelsUrl> | null>(null);
  useLayoutEffect(() => {
    const sync = bindModelsUrl(store, window);
    binding.current = sync;
    return () => {
      sync.dispose();
      binding.current = null;
    };
  }, [store]);
  useLayoutEffect(() => {
    binding.current?.read();
  }, [params]);
  return null;
}
