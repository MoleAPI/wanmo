"use client";

import { modelsStoreAtom } from "@/store/models-store";
import { useStore } from "jotai";
import { useQueryStates } from "nuqs";
import { useEffect, useEffectEvent } from "react";
import {
  MODELS_URL_PARSERS,
  modelsStateFromParams,
  modelsStateToParams,
} from "./models-url-state";

// The URL owns every filter. The cookie keeps only view preferences
// (models-store storage), so nothing a past visit left behind can be written
// back into a bare /models URL.
export function ModelsUrlSync() {
  const store = useStore();
  const [params, setParams] = useQueryStates(MODELS_URL_PARSERS);
  const readSeed = useEffectEvent(() => params);
  const pushParams = useEffectEvent(setParams);

  useEffect(() => {
    let seeding = false;
    let lastPushed = "";
    const writeback = () => {
      if (seeding) return;
      const nextParams = modelsStateToParams(store.get(modelsStoreAtom));
      const key = JSON.stringify(nextParams);
      if (key === lastPushed) return;
      lastPushed = key;
      void pushParams(nextParams);
    };
    const unsub = store.sub(modelsStoreAtom, writeback);

    const seed = readSeed();

    const timer = setTimeout(() => {
      const next = modelsStateFromParams(store.get(modelsStoreAtom), seed);
      seeding = true;
      try {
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
