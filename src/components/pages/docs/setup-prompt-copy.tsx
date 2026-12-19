"use client";

import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

/**
 * Writes the prompt and reports whether it landed. A missing clipboard (an
 * insecure origin, an embedded webview) is a refusal like any other, so the
 * caller opens the preview instead of pretending the copy worked.
 */
export async function copyPromptText(
  prompt: string,
  clipboard: Pick<Clipboard, "writeText"> | undefined,
): Promise<boolean> {
  try {
    if (!clipboard) return false;
    await clipboard.writeText(prompt);
    return true;
  } catch {
    return false;
  }
}

/**
 * What a finished copy attempt does to the card: a success flips the label,
 * a refusal opens the preview so the prompt can be selected by hand.
 */
export function settleCopy(
  ok: boolean,
  preview: { open: boolean } | null,
  onCopied: () => void,
): void {
  if (ok) onCopied();
  else if (preview) preview.open = true;
}

/** Copy state shared by the in-page card and the sticky one under the TOC. */
export function useSetupPromptCopy(prompt: string) {
  const [copied, setCopied] = useState(false);
  const preview = useRef<HTMLDetailsElement>(null);

  function onCopy() {
    void copyPromptText(prompt, navigator.clipboard).then((ok) =>
      settleCopy(ok, preview.current, () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }),
    );
  }

  return { copied, preview, onCopy };
}

/*
 * The one coloured surface on a docs page: brand blue by day, phosphor green
 * at night. Literal hexes on purpose, the same two the shell registry uses,
 * so the card keeps its colour on a docs page that carries a user theme.
 */
export const AI_SETUP_SURFACE =
  "rounded-lg border border-[#005efa]/45 bg-[#005efa]/[0.06] dark:border-[#00ff88]/45 dark:bg-[#00ff88]/[0.08]";
export const AI_SETUP_INK = "text-[#005efa] dark:text-[#00ff88]";
export const AI_SETUP_BUTTON =
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md bg-[#005efa] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#004fd6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005efa] dark:bg-[#00ff88] dark:text-[#02140a] dark:hover:bg-[#33ffa0] dark:focus-visible:outline-[#00ff88]";

/**
 * "Copy for AI Setup": one prompt built on the server from the guide's public
 * fields only (client, protocol, address, guide and pricing URLs). It never
 * contains a key. When the clipboard is refused the preview opens so the text
 * can be selected by hand. This is the copy every viewport reaches; from `lg`
 * up the TOC column repeats it as a sticky card (`TocAiSetupCard`).
 */
export function SetupPromptCopy(props: { prompt: string }) {
  const t = useTranslations();
  const { copied, preview, onCopy } = useSetupPromptCopy(props.prompt);

  return (
    <div className={AI_SETUP_SURFACE} data-ai-setup="inline">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-5 py-4">
        <div className="min-w-0 space-y-1">
          <p
            className={cn(
              "flex items-center gap-1.5 text-xs font-semibold",
              AI_SETUP_INK,
            )}
          >
            <Icon name="sparkles" className="size-3.5 shrink-0" />
            {t("DOCS.SETUP_GUIDE.AI_COPY_BADGE")}
          </p>
          <p className="text-foreground text-base font-semibold">
            {t("DOCS.SETUP_GUIDE.AI_COPY_TITLE")}
          </p>
          <p className="text-muted-foreground text-sm">
            {t("DOCS.SETUP_GUIDE.AI_COPY_SUBTITLE")}
          </p>
        </div>
        <button
          type="button"
          onClick={onCopy}
          className={cn(AI_SETUP_BUTTON, "h-11")}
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
