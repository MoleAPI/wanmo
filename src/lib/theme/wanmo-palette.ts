"use client";

import {
  WANMO_PALETTE_KEY,
  normalizeWanmoPalette,
  type WanmoPalette,
} from "@/lib/theme/theme-types";
import { useSyncExternalStore } from "react";

export { WANMO_PALETTE_KEY, normalizeWanmoPalette, type WanmoPalette };

const PALETTE_EVENT = "wanmo-palette-change";

export function readDomWanmoPalette(): WanmoPalette {
  if (typeof document === "undefined") return "mono";
  const attr = document.documentElement.dataset.wanmoPalette;
  if (attr === "blue" || attr === "green" || attr === "mono") return attr;
  try {
    return normalizeWanmoPalette(localStorage.getItem(WANMO_PALETTE_KEY));
  } catch {
    return "mono";
  }
}

export function applyWanmoPalette(palette: WanmoPalette): void {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.wanmoPalette = palette;
  try {
    localStorage.setItem(WANMO_PALETTE_KEY, palette);
    document.cookie = `${WANMO_PALETTE_KEY}=${encodeURIComponent(JSON.stringify(palette))}; path=/; max-age=31536000; SameSite=Lax`;
  } catch {
    // Storage unavailable; keep active DOM attribute for the current session.
  }
  window.dispatchEvent(
    new CustomEvent<WanmoPalette>(PALETTE_EVENT, { detail: palette }),
  );
}

function subscribe(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === WANMO_PALETTE_KEY) {
      document.documentElement.dataset.wanmoPalette = normalizeWanmoPalette(
        e.newValue,
      );
      onStoreChange();
    }
  };
  window.addEventListener(PALETTE_EVENT, onStoreChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(PALETTE_EVENT, onStoreChange);
    window.removeEventListener("storage", onStorage);
  };
}

export function useWanmoPalette(): [
  WanmoPalette,
  (next: WanmoPalette) => void,
] {
  const palette = useSyncExternalStore(
    subscribe,
    readDomWanmoPalette,
    () => "mono" as WanmoPalette,
  );
  return [palette, applyWanmoPalette];
}
