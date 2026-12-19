"use client";

import {
  CTA_GHOST,
  FOCUS,
} from "@/components/pages/navbar/skills/skills-style";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

type State = "idle" | "copied" | "failed";

/**
 * The one-line copy control of a scenario card. The status is an
 * `aria-live` line. When the clipboard is refused, a read-only textarea
 * with the prompt opens under the button, selected, so the text can still
 * be copied by hand.
 */
export function CopyPromptButton(props: { text: string; label: string }) {
  const t = useTranslations();
  const [state, setState] = useState<State>("idle");
  const area = useRef<HTMLTextAreaElement>(null);

  function onCopy() {
    void Promise.resolve()
      .then(() => navigator.clipboard.writeText(props.text))
      .then(
        () => {
          setState("copied");
          setTimeout(() => setState("idle"), 2000);
        },
        () => {
          setState("failed");
          requestAnimationFrame(() => {
            area.current?.focus();
            area.current?.select();
          });
        },
      );
  }

  return (
    <div data-copy="scenario">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onCopy}
          className={cn(CTA_GHOST, FOCUS, "h-9 px-3")}
        >
          <Icon
            name={state === "copied" ? "check" : "copy"}
            className="size-4"
            aria-hidden
          />
          {props.label}
        </button>
        <span
          role="status"
          aria-live="polite"
          className={cn(
            "min-w-0 truncate text-sm",
            state === "failed" ? "text-(--wm-warn)" : "text-(--wm-ok)",
          )}
        >
          {state === "copied" && t("SKILLS.DETAIL.COPIED")}
          {state === "failed" && t("MCP.COPY_BLOCKED")}
        </span>
      </div>
      {state === "failed" && (
        <textarea
          ref={area}
          readOnly
          aria-label={props.label}
          value={props.text}
          rows={5}
          spellCheck={false}
          onFocus={(event) => event.currentTarget.select()}
          className={cn(
            FOCUS,
            "border-border bg-background text-foreground mt-2 block w-full resize-y border p-3 text-sm leading-relaxed",
          )}
        />
      )}
    </div>
  );
}
