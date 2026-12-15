"use client";

import {
  AI_SETUP_BUTTON,
  AI_SETUP_INK,
  AI_SETUP_SURFACE,
  useSetupPromptCopy,
} from "@/components/pages/docs/setup-prompt-copy";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

/**
 * The sticky card under the page's table of contents. It receives the prompt
 * as a finished string from the server page (built with the request origin),
 * so the first client render repeats the server's markup and never reads
 * `window.location` (#418). The same prompt sits in the article itself for
 * viewports below `lg`, where this column is hidden.
 */
export function TocAiSetupCard(props: { prompt: string; className?: string }) {
  const t = useTranslations();
  const { copied, preview, onCopy } = useSetupPromptCopy(props.prompt);

  return (
    <section
      aria-label={t("DOCS.SETUP_GUIDE.AI_COPY_TITLE")}
      data-ai-setup="toc"
      className={cn(AI_SETUP_SURFACE, "shrink-0", props.className)}
    >
      <div className="space-y-2 p-3">
        <p
          className={cn(
            "flex items-center gap-1.5 text-xs font-semibold",
            AI_SETUP_INK,
          )}
        >
          <Icon name="sparkles" className="size-3.5 shrink-0" />
          {t("DOCS.SETUP_GUIDE.AI_COPY_BADGE")}
        </p>
        <p className="text-foreground text-sm font-semibold">
          {t("DOCS.SETUP_GUIDE.AI_COPY_TITLE")}
        </p>
        <p className="text-muted-foreground text-xs leading-relaxed">
          {t("DOCS.SETUP_GUIDE.AI_COPY_SUBTITLE")}
        </p>
        <button
          type="button"
          onClick={onCopy}
          className={cn(AI_SETUP_BUTTON, "h-9 w-full px-3")}
        >
          <Icon name={copied ? "check" : "copy"} className="size-4" />
          <span aria-live="polite">
            {copied
              ? t("DOCS.SETUP_GUIDE.AI_COPY_DONE")
              : t("DOCS.SETUP_GUIDE.AI_COPY_BUTTON")}
          </span>
        </button>
      </div>
      <details
        ref={preview}
        className="group border-t border-[#005efa]/20 dark:border-[#00ff88]/20"
      >
        <summary className="text-muted-foreground hover:text-foreground flex h-9 cursor-pointer list-none items-center gap-1.5 px-3 text-xs transition-colors [&::-webkit-details-marker]:hidden">
          <Icon
            name="chevron-right"
            className="size-3.5 shrink-0 transition-transform group-open:rotate-90"
          />
          {t("DOCS.SETUP_GUIDE.AI_COPY_PREVIEW")}
        </summary>
        <p className="text-foreground max-h-40 overflow-y-auto px-3 pb-3 text-xs leading-relaxed break-words select-all">
          {props.prompt}
        </p>
      </details>
    </section>
  );
}
