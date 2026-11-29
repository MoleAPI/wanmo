"use client";

import { directoryVisibleAtom } from "@/store/models-store";
import { useAtomValue } from "jotai";
import type { ReactNode } from "react";

/** Hides the server-rendered directory while any filter or search is active,
 *  so filtered results never compete with duplicate "popular" cards. The
 *  unfiltered first paint (what crawlers get) always carries it. */
export function DirectoryVisibility(props: { children: ReactNode }) {
  const visible = useAtomValue(directoryVisibleAtom);
  return visible ? props.children : null;
}
