"use client";

import { Icon } from "@/components/ui/icon";
import { StudioEntryLink } from "./studio-entry-link";
import { defaultStudioModel, selectStudioModels } from "@/lib/studio/catalog";
import { type StudioMediaType } from "@/lib/studio/demo-manifest";
import {
  baseCapabilities,
  defaultStudioParams,
  STUDIO_PROMPT_MAX,
  studioCapabilities,
  writeStudioDraft,
} from "@/lib/studio/studio-params";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { LivePrice, useStudioCatalog } from "./studio-shared";
import { CTA, FOCUS } from "./studio-style";

const FIELD =
  "border-border bg-background text-foreground h-10 border px-3 text-sm";

/**
 * The hero's short path into the workspace: a prompt, a model from the live
 * catalog, a ratio and (for video) a length. Pressing the button only saves
 * those values in this tab and opens /create with the model selected. No
 * request is made from here and nothing is charged.
 */
export function QuickPromptBar(props: { mediaType: StudioMediaType }) {
  const t = useTranslations();
  const id = useId();
  const catalog = useStudioCatalog();
  const models = selectStudioModels(catalog.models, props.mediaType);
  const fallback = defaultStudioModel(catalog.models, props.mediaType);

  const [picked, setPicked] = useState<string | null>(null);
  const [prompt, setPrompt] = useState("");
  const [ratio, setRatio] = useState<string | null>(null);
  const [seconds, setSeconds] = useState<number | null>(null);

  const model = models.find((entry) => entry.model_name === picked) ?? fallback;
  const caps =
    (model && studioCapabilities(model)) ?? baseCapabilities(props.mediaType);
  const defaults = defaultStudioParams(caps);
  const ratios = caps.aspectRatios ?? [];
  const aspectRatio =
    ratio && ratios.includes(ratio) ? ratio : defaults.aspectRatio;
  const durationSeconds =
    seconds && caps.durations.includes(seconds)
      ? seconds
      : defaults.durationSeconds;

  const saveDraft = () =>
    writeStudioDraft({
      mediaType: props.mediaType,
      model: model?.model_name ?? null,
      mode: defaults.mode,
      prompt: prompt.trim(),
      aspectRatio,
      resolution: defaults.resolution,
      durationSeconds,
      templateId: null,
    });

  const choice = <T extends string | number>(
    label: string,
    options: readonly T[],
    value: T | null,
    onPick: (next: T) => void,
    print: (option: T) => string,
  ) =>
    options.length > 0 && (
      <div role="group" aria-label={label} className="flex items-center gap-1">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={option === value}
            onClick={() => onPick(option)}
            className={cn(
              "h-10 min-w-11 border px-2.5 font-mono text-sm transition-colors",
              FOCUS,
              option === value
                ? "text-foreground border-(--mx-accent) bg-(--mx-soft)"
                : "border-border hover:text-foreground text-(--wm-text-secondary)",
            )}
          >
            {print(option)}
          </button>
        ))}
      </div>
    );

  return (
    <div className="border-border bg-card border p-3 sm:p-4">
      <label htmlFor={`${id}-prompt`} className="sr-only">
        {t("STUDIO.LANDING.QUICK_LABEL")}
      </label>
      <input
        id={`${id}-prompt`}
        type="text"
        name="prompt"
        autoComplete="off"
        value={prompt}
        maxLength={STUDIO_PROMPT_MAX}
        onChange={(event) => setPrompt(event.target.value)}
        placeholder={t(
          props.mediaType === "image"
            ? "STUDIO.AI_IMAGE.QUICK_PLACEHOLDER"
            : "STUDIO.AI_VIDEO.QUICK_PLACEHOLDER",
        )}
        className={cn(
          FIELD,
          FOCUS,
          "placeholder:text-muted-foreground h-12 w-full text-base",
        )}
      />

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label htmlFor={`${id}-model`} className="sr-only">
          {t("STUDIO.COMMON.MODEL")}
        </label>
        <select
          id={`${id}-model`}
          value={model?.model_name ?? ""}
          onChange={(event) => setPicked(event.target.value)}
          disabled={models.length === 0}
          aria-busy={catalog.status === "loading"}
          className={cn(FIELD, FOCUS, "max-w-full min-w-48 font-mono")}
        >
          {models.length === 0 && (
            <option value="">
              {t(
                catalog.status === "loading"
                  ? "STUDIO.COMMON.PRICE_LOADING"
                  : "STUDIO.CREATE.NO_MODELS",
              )}
            </option>
          )}
          {models.map((entry) => (
            <option key={entry.model_name} value={entry.model_name}>
              {entry.model_name}
            </option>
          ))}
        </select>

        {choice(
          t("STUDIO.COMMON.ASPECT"),
          ratios,
          aspectRatio,
          setRatio,
          (option) => option,
        )}
        {choice(
          t("STUDIO.COMMON.DURATION"),
          caps.durations,
          durationSeconds,
          setSeconds,
          (option) => `${option}s`,
        )}

        {model && <LivePrice modelId={model.model_name} className="ms-1" />}

        <StudioEntryLink
          data={{
            kind: props.mediaType,
            model: model?.model_name,
            prompt: prompt.trim(),
          }}
          saveDraft={saveDraft}
          className={cn(CTA, "ms-auto w-full sm:w-auto")}
        >
          {t("STUDIO.COMMON.OPEN_IN_STUDIO")}
          <Icon name="arrow-right" className="size-4" aria-hidden />
        </StudioEntryLink>
      </div>

      <p className="text-muted-foreground mt-3 flex items-center gap-1.5 text-sm">
        <Icon name="shield-check" className="size-4 shrink-0" aria-hidden />
        {t("STUDIO.LANDING.QUICK_NOTE")}
      </p>
    </div>
  );
}
