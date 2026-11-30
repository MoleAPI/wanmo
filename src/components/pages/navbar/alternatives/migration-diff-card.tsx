"use client";

import { CopyButton } from "@/components/elements/code/copy-button";
import { Icon } from "@/components/ui/icon";
import { trackEvent } from "@/lib/analytics";
import type {
  MigrationTab,
  ScopeChip,
  WorkflowDiff,
} from "@/lib/alternatives/types";
import type { AlternativeUi } from "@/lib/alternatives/ui";
import { cn } from "@/lib/utils";
import { useRef, useState } from "react";
import { CARD, Pill } from "./shared";
import type { PageRef } from "./tracking";

const LINE_STYLE = {
  same: "text-(--wm-text-secondary)",
  del: "bg-(--wm-down-bg) text-(--wm-down)",
  add: "bg-(--wm-ok-bg) text-(--wm-ok)",
} as const;
const LINE_MARK = { same: " ", del: "-", add: "+" } as const;

type CardUi = Pick<
  AlternativeUi,
  | "diffTitle"
  | "diffTabs"
  | "before"
  | "after"
  | "copyAfter"
  | "copied"
  | "quickstartNote"
>;

/**
 * C02. "See what changes in 3 seconds" is how fast the card reads, not how
 * long a migration takes, and nothing in it says otherwise.
 *
 * - `tabs` (OpenRouter): a real configuration diff, with the complete After
 *   program behind the copy button.
 * - `workflow` (fal.ai, Replicate): a protocol diff. Those SDKs are task
 *   flows, so there is nothing honest to put behind a one-line URL swap and
 *   no copy button.
 */
export function MigrationDiffCard(props: {
  page: PageRef;
  ui: CardUi;
  notes: ScopeChip[];
  tabs?: MigrationTab[];
  workflow?: WorkflowDiff;
}) {
  const { ui } = props;
  return (
    <div className={cn(CARD, "flex flex-col")}>
      <h2 className="border-border text-foreground flex items-center gap-2 border-b px-5 py-3 text-base font-semibold">
        <Icon name="arrow-right-left" className="size-4 text-(--mx-ink)" />
        {ui.diffTitle}
      </h2>
      {props.tabs && props.tabs.length > 0 && (
        <ConfigDiff page={props.page} ui={ui} tabs={props.tabs} />
      )}
      {props.workflow && <FlowDiff workflow={props.workflow} />}
      <ul className="border-border flex flex-wrap gap-2 border-t px-5 py-4">
        {props.notes.map((note) => (
          <li key={note.text}>
            <Pill icon={note.icon}>{note.text}</Pill>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ConfigDiff(props: {
  page: PageRef;
  ui: CardUi;
  tabs: MigrationTab[];
}) {
  const { ui, tabs } = props;
  const [activeId, setActiveId] = useState(tabs[0].id);
  const [announcement, setAnnouncement] = useState("");
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const active = tabs.find((tab) => tab.id === activeId) ?? tabs[0];

  function onKeyDown(event: React.KeyboardEvent, index: number) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const next =
      (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) %
      tabs.length;
    setActiveId(tabs[next].id);
    refs.current[next]?.focus();
  }

  return (
    <>
      <div className="border-border flex items-center justify-between gap-3 border-b pr-3">
        <div
          role="tablist"
          aria-label={ui.diffTabs}
          className="flex min-w-0 overflow-x-auto px-2"
        >
          {tabs.map((tab, index) => {
            const selected = tab.id === active.id;
            return (
              <button
                key={tab.id}
                ref={(element) => {
                  refs.current[index] = element;
                }}
                type="button"
                role="tab"
                id={`diff-tab-${tab.id}`}
                aria-selected={selected}
                aria-controls="diff-panel"
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveId(tab.id)}
                onKeyDown={(event) => onKeyDown(event, index)}
                className={cn(
                  "-mb-px h-10 shrink-0 border-b-2 px-3 text-sm font-medium transition-colors",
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
          text={active.after}
          label={ui.copyAfter}
          onCopied={() => {
            setAnnouncement(ui.copied);
            trackEvent("migration_copy", {
              page_slug: props.page.slug,
              locale: props.page.locale,
              component: "migration_diff",
            });
          }}
        />
      </div>
      <div
        role="tabpanel"
        id="diff-panel"
        aria-labelledby={`diff-tab-${active.id}`}
        className="overflow-x-auto py-3"
      >
        <pre className="min-w-max font-mono text-sm leading-relaxed">
          {active.lines.map((line, index) => (
            <span
              key={index}
              className={cn("block px-5", LINE_STYLE[line.kind])}
            >
              <span aria-hidden className="inline-block w-5 select-none">
                {LINE_MARK[line.kind]}
              </span>
              {line.kind !== "same" && (
                <span className="sr-only">
                  {line.kind === "del" ? ui.before : ui.after}:{" "}
                </span>
              )}
              {line.text}
            </span>
          ))}
        </pre>
      </div>
      <p className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 px-5 pb-4 text-sm">
        <span className="font-mono">{active.runtime}</span>
        <span aria-hidden>·</span>
        <span>{ui.quickstartNote}</span>
      </p>
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </>
  );
}

function FlowDiff(props: { workflow: WorkflowDiff }) {
  const { workflow } = props;
  const lanes = [
    { kind: "del", label: workflow.beforeLabel, steps: workflow.before },
    { kind: "add", label: workflow.afterLabel, steps: workflow.after },
  ] as const;
  return (
    <div className="flex flex-col gap-3 p-5">
      {lanes.map((lane) => (
        <div
          key={lane.kind}
          className={cn("flex flex-col gap-3 p-4", LINE_STYLE[lane.kind])}
        >
          <p className="flex items-center gap-2 font-mono text-sm font-semibold">
            <span aria-hidden>{LINE_MARK[lane.kind]}</span>
            {lane.label}
          </p>
          <ol className="flex flex-wrap items-center gap-2">
            {lane.steps.map((step, index) => (
              <li key={step} className="flex items-center gap-2">
                {index > 0 && (
                  <Icon
                    name="arrow-right"
                    className="size-4 shrink-0"
                    aria-hidden
                  />
                )}
                <span className="bg-background text-foreground border border-current/40 px-2.5 py-1 text-sm font-medium">
                  {step}
                </span>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  );
}
