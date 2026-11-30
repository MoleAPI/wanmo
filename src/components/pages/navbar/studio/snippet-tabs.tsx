"use client";

import { CopyButton } from "@/components/elements/code/copy-button";
import { cn } from "@/lib/utils";
import { useId, useRef, useState } from "react";
import { FOCUS } from "./studio-style";

export type SnippetTab = {
  id: string;
  label: string;
  /** Plain text, what the copy button copies. */
  code: string;
  /** Highlighted on the server. Absent: the plain text is shown. */
  html?: string;
};

/**
 * cURL / TypeScript / Python tabs. Every panel is in the server HTML (the
 * inactive ones are `hidden`), so all three samples are readable without
 * script and the copy button copies exactly the text shown.
 */
export function SnippetTabs(props: { tabs: SnippetTab[]; label: string }) {
  const uid = useId();
  const [active, setActive] = useState(props.tabs[0]?.id);
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const onKeyDown = (event: React.KeyboardEvent, index: number) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const step = event.key === "ArrowRight" ? 1 : -1;
    const next = (index + step + props.tabs.length) % props.tabs.length;
    setActive(props.tabs[next].id);
    refs.current[next]?.focus();
  };

  return (
    <div className="border-border bg-card border">
      <div className="border-border flex items-center border-b">
        <div
          role="tablist"
          aria-label={props.label}
          className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-2"
        >
          {props.tabs.map((tab, index) => {
            const selected = tab.id === active;
            return (
              <button
                key={tab.id}
                ref={(element) => {
                  refs.current[index] = element;
                }}
                type="button"
                role="tab"
                id={`${uid}-tab-${tab.id}`}
                aria-selected={selected}
                aria-controls={`${uid}-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActive(tab.id)}
                onKeyDown={(event) => onKeyDown(event, index)}
                className={cn(
                  "-mb-px h-10 shrink-0 border-b-2 px-3 text-sm font-medium transition-colors",
                  FOCUS,
                  selected
                    ? "text-foreground border-(--mx-accent)"
                    : "text-muted-foreground hover:text-foreground border-transparent",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        <CopyButton
          text={props.tabs.find((tab) => tab.id === active)?.code ?? ""}
          className="text-muted-foreground hover:bg-muted me-2 flex size-8 shrink-0 items-center justify-center"
        />
      </div>
      {props.tabs.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`${uid}-panel-${tab.id}`}
          aria-labelledby={`${uid}-tab-${tab.id}`}
          hidden={tab.id !== active}
          className="relative"
        >
          {tab.html ? (
            <div
              className="overflow-x-auto p-4 font-mono text-sm [&_code]:bg-transparent! [&_pre]:bg-transparent! [&_pre]:leading-relaxed"
              dangerouslySetInnerHTML={{ __html: tab.html }}
            />
          ) : (
            <pre className="overflow-x-auto p-4 font-mono text-sm leading-relaxed">
              <code>{tab.code}</code>
            </pre>
          )}
        </div>
      ))}
    </div>
  );
}
