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

type ChipId = "llm" | "image" | "video" | "audio" | "code" | "reasoning";

const CHIPS: readonly { id: ChipId; icon: IconName; label: TranslationKey }[] =
  [
    { id: "llm", icon: "type", label: "MODELS.MARKET.CHIP_LLM" },
    { id: "image", icon: "image", label: "MODELS.MARKET.CHIP_IMAGE" },
    { id: "video", icon: "video", label: "MODELS.MARKET.CHIP_VIDEO" },
    { id: "audio", icon: "mic", label: "MODELS.MARKET.CHIP_AUDIO" },
    { id: "code", icon: "code", label: "MODELS.MARKET.CHIP_CODE" },
    { id: "reasoning", icon: "brain", label: "MODELS.MARKET.CHIP_REASONING" },
  ];

const REASONING_PARAM = "reasoning";

/** What each chip filters on, against a catalog row. */
export function chipMatches(id: ChipId, m: PricingCatalogModel): boolean {
  const modality = deriveOutputModality(m);
  switch (id) {
    case "llm":
      return modality === "text";
    case "image":
    case "video":
    case "audio":
      return modality === id;
    case "code":
      return modality === "text" && m.metadata?.supportsTools === true;
    case "reasoning":
      return (m.metadata?.supportedParametersAll ?? []).includes(
        REASONING_PARAM,
      );
  }
}

/** Quick category entry points. They drive the same jotai filter atoms as the
 *  modality tabs and sidebar, so nuqs keeps owning the URL. A chip with no
 *  matching model is not shown. */
export function CategoryChips() {
  const t = useTranslations();
  const m = useModelsFilter();
  const [toolsOnly, setToolsOnly] = useAtom(toolsOnlyAtom);
  const [params, setParams] = useAtom(supportedParametersAtom);
  const reasoningOn = params.includes(REASONING_PARAM);

  const active = (id: ChipId) => {
    switch (id) {
      case "llm":
        return m.outputModality === "text" && !toolsOnly;
      case "image":
      case "video":
      case "audio":
        return m.outputModality === id;
      case "code":
        return m.outputModality === "text" && toolsOnly;
      case "reasoning":
        return reasoningOn;
    }
  };

  function toggle(id: ChipId) {
    const on = active(id);
    if (id === "reasoning") {
      setParams(
        on
          ? params.filter((p) => p !== REASONING_PARAM)
          : [...params, REASONING_PARAM],
      );
      return;
    }
    if (id === "code") {
      setToolsOnly(!on);
      m.setOutputModality(on ? "all" : "text");
      return;
    }
    if (toolsOnly) setToolsOnly(false);
    const modality = id === "llm" ? "text" : id;
    m.setOutputModality(on ? "all" : modality);
  }

  const chips = CHIPS.map((chip) => ({
    ...chip,
    count: m.models.filter((model) => chipMatches(chip.id, model)).length,
  })).filter((chip) => chip.count > 0);
  if (chips.length === 0) return null;

  return (
    <nav
      aria-label={t("MODELS.MARKET.BROWSE_LABEL")}
      className="mb-3 flex items-center gap-2 overflow-x-auto pb-1"
    >
      <span className="text-muted-foreground shrink-0 font-mono text-[10px] tracking-[0.14em] uppercase">
        {t("MODELS.MARKET.BROWSE_LABEL")}
      </span>
      {chips.map((chip) => {
        const on = active(chip.id);
        return (
          <button
            key={chip.id}
            type="button"
            aria-pressed={on}
            onClick={() => toggle(chip.id)}
            className={cn(
              "inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-[2px] border px-2.5 py-1 font-mono text-[11px] transition-colors",
              on
                ? "border-(--mx-accent) bg-(--mx-soft) font-semibold text-(--mx-accent)"
                : "border-border bg-card hover:text-foreground text-(--wm-text-secondary) hover:border-(--mx-line-strong)",
            )}
          >
            <Icon name={chip.icon} className="h-3.5 w-3.5 shrink-0" />
            <span>{t(chip.label)}</span>
            <span className="text-[10px] tabular-nums opacity-70">
              {chip.count}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
