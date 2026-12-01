"use client";

import dynamic from "next/dynamic";
import { useHydrated } from "@/hooks/ui/use-hydrated";
import { useTheme } from "next-themes";
import { silkRunMode, type SilkPalette } from "@/lib/theme/silk";

const SilkCanvas = dynamic(() => import("./silk-canvas"), { ssr: false });

export function SilkBackdrop({ palette = "home" }: { palette?: SilkPalette }) {
  const { resolvedTheme } = useTheme();
  const hydrated = useHydrated();
  if (!hydrated || silkRunMode(resolvedTheme, false, true, false) === "paused")
    return null;
  return <SilkCanvas palette={palette} />;
}
