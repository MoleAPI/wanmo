"use client";

import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { useState } from "react";

export function ModelDescription(props: { text?: string | null; lang?: "en" }) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  if (!props.text?.trim()) return null;
  const collapsible = [...props.text].length > 600;
  return (
    <div>
      <p
        lang={props.lang}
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
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring mt-1 rounded-sm text-xs transition-colors focus-visible:ring-2"
        >
          {open ? t("MODEL_PAGE.SHOW_LESS") : t("MODEL_PAGE.SHOW_MORE")}
        </button>
      )}
    </div>
  );
}
