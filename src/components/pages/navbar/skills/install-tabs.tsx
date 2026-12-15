"use client";

import { Icon } from "@/components/ui/icon";
import type {
  SkillClientId,
  SkillClientStatus,
} from "@/lib/ecosystem/skills-registry";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";
import { CopyField } from "./copy-field";
import { FOCUS } from "./skills-style";
import { ClientMark } from "./client-marks";
import { Pill } from "./skills-ui";

export type InstallTab = {
  id: SkillClientId;
  name: string;
  status: SkillClientStatus;
  statusLabel: string;
  scopeLabel: string;
  notes: string;
  /** Built on the server by `buildSkillInstallPrompt`. Null: source invalid. */
  prompt: string | null;
};

/**
 * Claude Code / Codex / Cursor / DSH / WorkBuddy. All five panels are in
 * the server HTML (the inactive ones are `hidden`), so every prompt is
 * readable without script. A tab never shows an install command: there is
 * no universal one, and none is invented here.
 */
export function InstallTabs(props: { tabs: InstallTab[]; label: string }) {
  const t = useTranslations();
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
      <div
        role="tablist"
        aria-label={props.label}
        className="border-border flex items-center gap-1 overflow-x-auto border-b px-2"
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
                "-mb-px inline-flex h-11 shrink-0 items-center gap-2 border-b-2 px-3 text-sm font-medium transition-colors",
                FOCUS,
                selected
                  ? "text-foreground border-(--mx-accent)"
                  : "text-muted-foreground hover:text-foreground border-transparent",
              )}
            >
              <ClientMark id={tab.id} size={16} />
              {tab.name}
              <Icon
                name={
                  tab.status === "reviewed" ? "circle-check" : "circle-dashed"
                }
                className={cn(
                  "size-3.5",
                  tab.status === "reviewed"
                    ? "text-(--wm-ok)"
                    : "text-(--wm-warn)",
                )}
                aria-hidden
              />
              <span className="sr-only">{tab.statusLabel}</span>
            </button>
          );
        })}
      </div>
      {props.tabs.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`${uid}-panel-${tab.id}`}
          aria-labelledby={`${uid}-tab-${tab.id}`}
          data-client={tab.id}
          data-status={tab.status}
          hidden={tab.id !== active}
          className="space-y-4 p-4"
        >
          <div className="flex flex-wrap items-center gap-2">
            <Pill
              icon={
                tab.status === "reviewed" ? "circle-check" : "circle-dashed"
              }
              tone={tab.status === "reviewed" ? "ok" : "warn"}
            >
              {tab.statusLabel}
            </Pill>
            <Pill icon="layers">
              {t("SKILLS.DETAIL.SCOPE_LABEL")}: {tab.scopeLabel}
            </Pill>
          </div>
          <p className="max-w-3xl text-sm leading-snug text-(--wm-text-secondary)">
            {tab.notes}
          </p>
          <CopyField
            kind="prompt"
            primary
            text={tab.prompt}
            label={t("SKILLS.DETAIL.COPY_PROMPT")}
            preview={t("SKILLS.DETAIL.PROMPT_PREVIEW", { client: tab.name })}
            unavailable={t("SKILLS.DETAIL.SOURCE_INVALID")}
          />
        </div>
      ))}
    </div>
  );
}
