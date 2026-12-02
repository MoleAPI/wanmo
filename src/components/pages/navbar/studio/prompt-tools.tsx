"use client";

import type { StudioMediaType } from "@/lib/studio/demo-manifest";
import type { StudioCatalogModel } from "@/lib/studio/studio-params";
import {
  appendPromptTerm,
  PromptExpansion,
  selectExpansionModel,
} from "@/lib/studio/prompt-tools";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { FOCUS } from "./studio-style";
import { cn } from "@/lib/utils";

const TERMS = {
  image: ["PHOTO", "COMMERCE", "CINEMA", "NEON", "RENDER", "FILM"],
  video: ["PUSH", "AERIAL", "TAKE", "SLOW", "DEPTH"],
} as const;

export function PromptTools(props: {
  prompt: string;
  mediaType: StudioMediaType;
  signedIn: boolean;
  models: readonly StudioCatalogModel[];
  onPrompt: (prompt: string) => void;
  onLogin: () => void;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const model = selectExpansionModel(props.models);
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
    const active = new AbortController();
    controller.current = active;
    setBusy(true);
    try {
      const result = await expansion.expand(
        { ...props, model: model?.model_name ?? null, locale },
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
    } finally {
      controller.current = null;
      setBusy(false);
    }
  };

  return (
    <div className="mt-2 space-y-2">
      <div
        className="flex flex-wrap gap-1.5"
        role="group"
        aria-label={t("STUDIO.PROMPT_TOOLS.TERMS")}
      >
        {TERMS[props.mediaType].map((key) => (
          <button
            key={key}
            type="button"
            disabled={busy}
            className={cn(
              "border-border hover:bg-muted min-h-8 border px-2.5 text-xs",
              FOCUS,
            )}
            onClick={() =>
              props.onPrompt(
                appendPromptTerm(
                  props.prompt,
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
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <button
          type="button"
          disabled={busy || !model || !props.prompt.trim()}
          aria-busy={busy}
          onClick={expand}
          className={cn(
            "min-h-8 font-semibold hover:underline disabled:opacity-50",
            FOCUS,
          )}
        >
          {t(
            busy
              ? "STUDIO.PROMPT_TOOLS.EXPANDING"
              : "STUDIO.PROMPT_TOOLS.EXPAND",
          )}
        </button>
        {canUndo && (
          <button
            type="button"
            disabled={busy}
            className={cn("min-h-8 hover:underline", FOCUS)}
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
      {!model && (
        <p className="text-muted-foreground text-xs">
          {t("STUDIO.PROMPT_TOOLS.NO_MODEL")}
        </p>
      )}
    </div>
  );
}
