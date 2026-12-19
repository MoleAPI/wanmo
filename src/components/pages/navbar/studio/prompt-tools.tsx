"use client";

import type { StudioMediaType } from "@/lib/studio/demo-manifest";
import type { StudioCatalogModel } from "@/lib/studio/studio-params";
import {
  appendPromptTerm,
  PromptExpansion,
  selectExpansionModel,
  promptModels,
  supportsPromptImages,
  preparePromptImages,
} from "@/lib/studio/prompt-tools";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { FOCUS } from "./studio-style";
import { cn } from "@/lib/utils";

const TERMS = {
  image: ["PHOTO", "COMMERCE", "CINEMA", "RENDER", "NEON", "FILM"],
  video: ["PUSH", "AERIAL", "TAKE", "SLOW", "DEPTH"],
} as const;

export function PromptTools(props: {
  prompt: string;
  mediaType: StudioMediaType;
  signedIn: boolean;
  models: readonly StudioCatalogModel[];
  references?: readonly string[];
  onPrompt: (prompt: string) => void;
  onLogin: () => void;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"direction" | "idea" | null>(null);
  const [direction, setDirection] = useState("");
  const [style, setStyle] = useState("");
  const [selected, setSelected] = useState("");
  const [withReferences, setWithReferences] = useState(true);
  const hasReferences = !!props.references?.length;
  const defaultModel =
    selectExpansionModel(props.models, hasReferences && withReferences) ??
    selectExpansionModel(props.models);
  const models = promptModels(props.models);
  const model =
    models.find((item) => item.model_name === selected) ?? defaultModel;
  const vision = !!model && supportsPromptImages(model);
  const inspiration = mode ? mode === "idea" : props.prompt.trim().length < 12;
  const [expansion] = useState(() => new PromptExpansion());
  const [busy, setBusy] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const current = useRef(props.prompt);
  useEffect(() => {
    current.current = props.prompt;
  }, [props.prompt]);
  useEffect(() => () => controller.current?.abort(), []);

  const expand = async () => {
    if (controller.current) return;
    if (!props.signedIn) {
      props.onLogin();
      return;
    }
    const active = new AbortController();
    controller.current = active;
    setBusy(true);
    try {
      const images =
        withReferences && vision && props.references?.length
          ? await preparePromptImages(props.references)
          : undefined;
      if (active.signal.aborted) return;
      const result = await expansion.expand(
        {
          ...props,
          model: model?.model_name ?? null,
          locale,
          direction,
          style: inspiration ? style : undefined,
          inspiration,
          images,
        },
        active.signal,
      );
      if (active.signal.aborted) return;
      if (result.state === "login")
        toast.info(t("STUDIO.CREATE.SUBMIT_LOGIN"), {
          action: { label: t("NAV.LOG_IN"), onClick: props.onLogin },
        });
      else if (result.state === "done" && current.current === props.prompt) {
        props.onPrompt(result.text);
        setCanUndo(true);
      } else if (result.state === "failed")
        toast.error(t("STUDIO.PROMPT_TOOLS.FAILED"));
    } catch {
      if (!active.signal.aborted) toast.error(t("STUDIO.PROMPT_TOOLS.FAILED"));
    } finally {
      controller.current = null;
      setBusy(false);
    }
  };
  const button = cn(
    "min-h-8 rounded border px-2 text-xs hover:bg-muted disabled:opacity-50",
    FOCUS,
  );
  return (
    <div className="mt-2 space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <button
          type="button"
          className={cn(button, "font-semibold")}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {t("STUDIO.V2.OPTIMIZE")}
        </button>
        {canUndo && (
          <button
            type="button"
            className={button}
            disabled={busy}
            onClick={() => {
              const original = expansion.undo();
              if (original !== null) props.onPrompt(original);
              setCanUndo(false);
            }}
          >
            {t("STUDIO.PROMPT_TOOLS.UNDO")}
          </button>
        )}
        <span className="text-muted-foreground">
          {t("STUDIO.PROMPT_TOOLS.BILLING")}
        </span>
      </div>
      {open && (
        <div
          className="bg-muted/30 space-y-2 rounded border p-3"
          data-prompt-optimize
        >
          <div
            className="flex flex-wrap gap-1"
            role="group"
            aria-label={t("STUDIO.V2.OPTIMIZE")}
          >
            <button
              type="button"
              className={cn(
                button,
                !inspiration && "border-primary bg-primary/10",
              )}
              aria-pressed={!inspiration}
              onClick={() => setMode("direction")}
            >
              {t("STUDIO.V2.DIRECTION")}
            </button>
            <button
              type="button"
              className={cn(
                button,
                inspiration && "border-primary bg-primary/10",
              )}
              aria-pressed={inspiration}
              onClick={() => setMode("idea")}
            >
              {t("STUDIO.V2.IDEA")}
            </button>
          </div>
          {inspiration && (
            <div
              className="flex flex-wrap gap-1"
              role="group"
              aria-label={t("STUDIO.PROMPT_TOOLS.TERMS")}
            >
              {TERMS[props.mediaType].map((key) => (
                <button
                  key={key}
                  type="button"
                  className={cn(
                    button,
                    style.includes(t(`STUDIO.PROMPT_TOOLS.${key}`)) &&
                      "border-primary",
                  )}
                  onClick={() =>
                    setStyle(
                      appendPromptTerm(
                        style,
                        t(`STUDIO.PROMPT_TOOLS.${key}`),
                        t("STUDIO.PROMPT_TOOLS.SEPARATOR"),
                      ),
                    )
                  }
                >
                  {t(`STUDIO.PROMPT_TOOLS.${key}`)}
                </button>
              ))}
            </div>
          )}
          <input
            className="bg-background h-9 w-full min-w-0 rounded border px-2 text-sm"
            aria-label={t(
              inspiration ? "STUDIO.V2.TYPE" : "STUDIO.V2.DIRECTION",
            )}
            placeholder={t(
              inspiration ? "STUDIO.V2.TYPE" : "STUDIO.V2.DIRECTION",
            )}
            value={inspiration ? style : direction}
            onChange={(e) =>
              inspiration
                ? setStyle(e.target.value)
                : setDirection(e.target.value)
            }
          />
          <label className="grid min-w-0 gap-1 text-xs">
            {t("STUDIO.COMMON.MODEL")}
            <select
              className="bg-background h-9 w-full min-w-0 rounded border px-2 text-sm"
              value={model?.model_name ?? ""}
              onChange={(e) => setSelected(e.target.value)}
            >
              {models.map((item) => (
                <option key={item.model_name} value={item.model_name}>
                  {item.model_name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-start gap-2 text-xs">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={withReferences}
              disabled={!hasReferences}
              onChange={(e) => setWithReferences(e.target.checked)}
            />
            {t("STUDIO.V2.WITH_REFS")} ·{" "}
            {Math.min(3, props.references?.length ?? 0)}/3
          </label>
          {withReferences && !vision && (
            <p role="status" className="text-muted-foreground text-xs">
              {t("STUDIO.V2.TEXT_ONLY")}
            </p>
          )}
          <button
            type="button"
            disabled={busy || !model}
            aria-busy={busy}
            onClick={expand}
            className={cn(
              button,
              "bg-primary text-primary-foreground hover:bg-primary/90 w-full",
            )}
          >
            {t(busy ? "STUDIO.PROMPT_TOOLS.EXPANDING" : "STUDIO.V2.GENERATE")}
          </button>
          {!model && (
            <p className="text-muted-foreground text-xs">
              {t("STUDIO.PROMPT_TOOLS.NO_MODEL")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
