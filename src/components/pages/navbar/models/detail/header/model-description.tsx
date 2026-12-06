"use client";

import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { useState } from "react";

export function ModelDescription(props: { text?: string | null }) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  if (!props.text?.trim()) return null;
  const collapsible = [...props.text].length > 600;
  return (
    <section aria-labelledby="model-description-heading">
      <h2
        id="model-description-heading"
        className="text-foreground mb-2 text-lg font-semibold"
      >
        {t("MODEL_PAGE.DESCRIPTION_TITLE")}
      </h2>
      <p
        lang="en"
        className={cn(
          "text-muted-foreground max-w-3xl text-sm leading-relaxed wrap-anywhere whitespace-pre-line",
          collapsible && !open ? "line-clamp-6" : "",
        )}
      >
        {props.text}
      </p>
      {collapsible && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="text-muted-foreground hover:text-foreground mt-1 text-xs transition-colors"
        >
          {open ? t("MODEL_PAGE.SHOW_LESS") : t("MODEL_PAGE.SHOW_MORE")}
        </button>
      )}
    </section>
  );
}
