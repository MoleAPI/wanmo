"use client";

import { Icon } from "@/components/ui/icon";
import type { IconName } from "@/lib/config/icon-map";
import { msg } from "@/lib/config/constants";
import {
  countByOutputModality,
  OUTPUT_MODALITIES,
  type OutputModality,
} from "@/lib/api/model-modality";
import type { PricingCatalogModel } from "@/openapi";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

const MODALITY_ICON: Record<OutputModality, IconName> = {
  all: "layout-grid",
  text: "type",
  image: "image",
  audio: "mic",
  video: "video",
  embeddings: "layers",
  decisions: "git-branch",
};

const MODALITY_LABEL_KEY = {
  all: msg("MODELS.MODALITY.ALL"),
  text: msg("MODELS.MODALITY.TEXT"),
  image: msg("MODELS.MODALITY.IMAGE"),
  audio: msg("MODELS.MODALITY.AUDIO"),
  video: msg("MODELS.MODALITY.VIDEO"),
  embeddings: msg("MODELS.MODALITY.EMBEDDINGS"),
  decisions: msg("MODELS.MODALITY.DECISIONS"),
} satisfies Record<OutputModality, ReturnType<typeof msg>>;

/**
 * The ONE category filter row on /models (critic v2 P1-2): All plus every
 * modality that has a model, then any capability shortcuts passed as
 * children, in the same scroll strip. An empty modality is hidden unless it
 * is the active one, so a hand-edited URL still shows what it selected.
 */
export function ModalityTabs(props: {
  models: PricingCatalogModel[];
  value: OutputModality;
  onChange: (value: OutputModality) => void;
  children?: ReactNode;
}) {
  const t = useTranslations();
  const counts = countByOutputModality(props.models);
  const countFor = (modality: OutputModality) =>
    modality === "all" ? props.models.length : counts[modality];
  const visible = OUTPUT_MODALITIES.filter(
    (modality) =>
      modality === "all" ||
      modality === props.value ||
      countFor(modality) > 0,
  );

  return (
    <div className="border-border flex min-w-0 flex-1 gap-1 overflow-x-auto border-b pb-px [scrollbar-width:none]">
      {visible.map((modality) => {
        const active = props.value === modality;
        return (
          <button
            key={modality}
            type="button"
            onClick={() => props.onChange(modality)}
            aria-pressed={active}
            className={cn(
              "flex shrink-0 items-center gap-1.5 border-b-2 px-1.5 py-2 sm:px-3 font-mono text-sm whitespace-nowrap transition-colors",
              active
                ? "border-primary text-foreground"
                : "text-muted-foreground hover:text-foreground border-transparent",
            )}
          >
            <Icon name={MODALITY_ICON[modality]} className="hidden h-4 w-4 sm:block" />
            <span>{t(MODALITY_LABEL_KEY[modality])}</span>
            <span className="text-muted-foreground text-xs">
              {countFor(modality)}
            </span>
          </button>
        );
      })}
      {props.children}
    </div>
  );
}
