"use client";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

/**
 * "Copy for your AI": one prompt built on the server from the guide's public
 * fields only (client, protocol, address, guide and pricing URLs). It never
 * contains a key. When the clipboard is refused the preview opens so the text
 * can be selected by hand.
 */
export function SetupPromptCopy(props: { prompt: string }) {
  const t = useTranslations();
  const [copied, setCopied] = useState(false);
  const preview = useRef<HTMLDetailsElement>(null);

  function onCopy() {
    void Promise.resolve()
      .then(() => navigator.clipboard.writeText(props.prompt))
      .then(
        () => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        },
        () => {
          if (preview.current) preview.current.open = true;
        },
      );
  }

  return (
    <div className="border-border bg-card rounded-lg border">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <p className="text-foreground text-sm font-medium">
          {t("DOCS.SETUP_GUIDE.AI_COPY_TITLE")}
        </p>
        <Button variant="outline" size="sm" onClick={onCopy}>
          <Icon name={copied ? "check" : "copy"} />
          <span aria-live="polite">
            {copied
              ? t("DOCS.SETUP_GUIDE.AI_COPY_DONE")
              : t("DOCS.SETUP_GUIDE.AI_COPY_BUTTON")}
          </span>
        </Button>
      </div>
      <details ref={preview} className="group border-border border-t">
        <summary className="text-muted-foreground hover:text-foreground flex h-11 cursor-pointer list-none items-center gap-1.5 px-5 text-sm transition-colors [&::-webkit-details-marker]:hidden">
          <Icon
            name="chevron-right"
            className="size-4 shrink-0 transition-transform group-open:rotate-90"
          />
          {t("DOCS.SETUP_GUIDE.AI_COPY_PREVIEW")}
        </summary>
        <p className="text-foreground px-5 pb-4 text-sm leading-relaxed break-words select-all">
          {props.prompt}
        </p>
      </details>
    </div>
  );
}
