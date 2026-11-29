"use client";

import { Icon } from "@/components/ui/icon";
import { useModelsFilter } from "@/hooks/ui/use-models-hook";
import { deriveOutputModality } from "@/lib/api/model-modality";
import type { TranslationKey } from "@/lib/config/constants";
import type { IconName } from "@/lib/config/icon-map";
import { cn } from "@/lib/utils";
import type { PricingCatalogModel } from "@/openapi";
import { supportedParametersAtom, toolsOnlyAtom } from "@/store/models-store";
import { useAtom } from "jotai";
import { useTranslations } from "next-intl";

export type ShortcutId = "code" | "reasoning";

const SHORTCUTS: readonly {
  id: ShortcutId;
  icon: IconName;
  label: TranslationKey;
}[] = [
  { id: "code", icon: "code", label: "MODELS.MARKET.CHIP_CODE" },
  { id: "reasoning", icon: "brain", label: "MODELS.MARKET.CHIP_REASONING" },
];

const REASONING_PARAM = "reasoning";

/** What each shortcut filters on, against a catalog row. */
export function shortcutMatches(
  id: ShortcutId,
  m: PricingCatalogModel,
): boolean {
  switch (id) {
    case "code":
      return (
        deriveOutputModality(m) === "text" && m.metadata?.supportsTools === true
      );
    case "reasoning":
      return (m.metadata?.supportedParametersAll ?? []).includes(
        REASONING_PARAM,
      );
  }
}

/**
 * Capability shortcuts that live in the modality tab row (critic v2 P1-2: one
 * filter layer, no second row repeating the modality tabs). They toggle the
 * same jotai atoms as the sidebar, so nuqs keeps owning the URL. A shortcut
 * with no matching model is not shown.
 */
export function CapabilityShortcuts() {
  const t = useTranslations();
  const m = useModelsFilter();
  const [toolsOnly, setToolsOnly] = useAtom(toolsOnlyAtom);
  const [params, setParams] = useAtom(supportedParametersAtom);
  const reasoningOn = params.includes(REASONING_PARAM);

  const active = (id: ShortcutId) =>
    id === "code" ? m.outputModality === "text" && toolsOnly : reasoningOn;

  function toggle(id: ShortcutId) {
    const on = active(id);
    if (id === "reasoning") {
      setParams(
        on
          ? params.filter((p) => p !== REASONING_PARAM)
          : [...params, REASONING_PARAM],
      );
      return;
    }
    setToolsOnly(!on);
    m.setOutputModality(on ? "all" : "text");
  }

  const shortcuts = SHORTCUTS.map((s) => ({
    ...s,
    count: m.models.filter((model) => shortcutMatches(s.id, model)).length,
  })).filter((s) => s.count > 0);
  if (shortcuts.length === 0) return null;

  return (
    <>
      <span aria-hidden className="bg-border my-2 w-px shrink-0" />
      {shortcuts.map((s) => {
        const on = active(s.id);
        return (
          <button
            key={s.id}
            type="button"
            aria-pressed={on}
            onClick={() => toggle(s.id)}
            className={cn(
              "flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-sm whitespace-nowrap transition-colors",
              on
                ? "border-(--mx-accent) text-foreground"
                : "text-muted-foreground hover:text-foreground border-transparent",
            )}
          >
            <Icon name={s.icon} className="h-4 w-4" />
            <span>{t(s.label)}</span>
            <span className="text-muted-foreground text-xs tabular-nums">
              {s.count}
            </span>
          </button>
        );
      })}
    </>
  );
}
