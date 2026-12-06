"use client";

import { Icon } from "@/components/ui/icon";
import type { IconName } from "@/lib/config/icon-map";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { CTA, CTA_GHOST, FOCUS } from "./skills-style";

type State = "idle" | "copied" | "failed";

/**
 * A copy button with the text it copies kept in a read-only textarea below
 * it. The textarea is in the server HTML, so the text is readable and
 * selectable without script. When the clipboard is refused, the preview
 * opens with the text selected and the status line says to copy it by hand.
 * The status line is `aria-live="polite"`; it is empty until a copy is tried.
 */
export function CopyField(props: {
  /** Exactly what lands on the clipboard. Null: nothing to copy, button off. */
  text: string | null;
  label: string;
  /** Said instead of the button's action when `text` is null. */
  unavailable?: string;
  icon?: IconName;
  primary?: boolean;
  mono?: boolean;
  /** Start with the text visible (short commands) rather than folded. */
  open?: boolean;
  preview: string;
  kind: string;
}) {
  const t = useTranslations();
  const [state, setState] = useState<State>("idle");
  const details = useRef<HTMLDetailsElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const text = props.text;

  function onCopy() {
    if (text === null) return;
    void Promise.resolve()
      .then(() => navigator.clipboard.writeText(text))
      .then(
        () => {
          setState("copied");
          setTimeout(() => setState("idle"), 2000);
        },
        () => {
          setState("failed");
          if (details.current) details.current.open = true;
          area.current?.focus();
          area.current?.select();
        },
      );
  }

  return (
    <div data-copy={props.kind}>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onCopy}
          disabled={text === null}
          className={cn(
            props.primary ? CTA : CTA_GHOST,
            FOCUS,
            "disabled:cursor-not-allowed disabled:opacity-50",
          )}
        >
          <Icon
            name={state === "copied" ? "check" : (props.icon ?? "copy")}
            className="size-4"
            aria-hidden
          />
          {props.label}
        </button>
        <p
          role="status"
          aria-live="polite"
          className={cn(
            "min-h-5 text-sm",
            state === "failed" ? "text-(--wm-warn)" : "text-(--wm-ok)",
          )}
        >
          {state === "copied" && t("SKILLS.DETAIL.COPIED")}
          {state === "failed" && t("SKILLS.DETAIL.COPY_FAILED")}
        </p>
      </div>
      {text === null ? (
        <p className="text-muted-foreground mt-2 text-sm">
          {props.unavailable}
        </p>
      ) : (
        <details ref={details} open={props.open} className="group mt-2">
          <summary
            className={cn(
              FOCUS,
              "text-muted-foreground hover:text-foreground flex h-9 w-fit cursor-pointer list-none items-center gap-1.5 text-sm transition-colors [&::-webkit-details-marker]:hidden",
            )}
          >
            <Icon
              name="chevron-right"
              className="size-4 shrink-0 transition-transform group-open:rotate-90"
              aria-hidden
            />
            {props.preview}
          </summary>
          <textarea
            ref={area}
            readOnly
            aria-label={props.preview}
            value={text}
            rows={Math.min(12, text.split("\n").length + 1)}
            wrap={props.mono ? "off" : "soft"}
            spellCheck={false}
            onFocus={(event) => event.currentTarget.select()}
            className={cn(
              FOCUS,
              "border-border bg-background text-foreground block w-full resize-y border p-3 text-sm leading-relaxed",
              props.mono && "font-mono",
            )}
          />
        </details>
      )}
    </div>
  );
}
