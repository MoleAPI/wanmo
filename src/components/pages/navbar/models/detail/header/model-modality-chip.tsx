"use client";

import { Icon } from "@/components/ui/icon";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { ModelMetadata } from "@/openapi";
import { useTranslations } from "next-intl";

import { MODALITY_INFO, normalizedModalities } from "./capability-helpers";

// Preserve the legacy lookup used by the comparison table.
export const MODALITY: typeof MODALITY_INFO = {
  ...MODALITY_INFO,
  pdf: MODALITY_INFO.file,
};

function ModalityIcon(props: { modality: string; sideLabel: string }) {
  const t = useTranslations();
  const entry = MODALITY[props.modality.toLowerCase()];
  if (!entry) return null;
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span className="inline-flex min-w-0 items-center gap-1.5 wrap-anywhere" />
        }
        aria-label={`${props.sideLabel}: ${t(entry.label)}`}
      >
        <Icon name={entry.icon} className="size-3 shrink-0" />
        <span>
          {props.sideLabel}: {t(entry.label)}
        </span>
      </TooltipTrigger>
      <TooltipContent>
        {props.sideLabel}: {t(entry.label)}
      </TooltipContent>
    </Tooltip>
  );
}

export function ModelModalityChip(props: { metadata: ModelMetadata }) {
  const t = useTranslations();
  const inputs = normalizedModalities(props.metadata, "input");
  const outputs = normalizedModalities(props.metadata, "output");
  if (inputs.length === 0 && outputs.length === 0) return null;

  const inputLabel = t("MODELS.DETAIL.INPUT");
  const outputLabel = t("MODELS.DETAIL.OUTPUT");

  return (
    <span className="border-border/60 bg-muted/40 text-foreground inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs">
      {inputs.map((mod) => (
        <ModalityIcon key={`in-${mod}`} modality={mod} sideLabel={inputLabel} />
      ))}
      {inputs.length > 0 && outputs.length > 0 && (
        <Icon
          name="arrow-right"
          className="text-muted-foreground h-3 w-3 shrink-0"
        />
      )}
      {outputs.map((mod) => (
        <ModalityIcon
          key={`out-${mod}`}
          modality={mod}
          sideLabel={outputLabel}
        />
      ))}
    </span>
  );
}
