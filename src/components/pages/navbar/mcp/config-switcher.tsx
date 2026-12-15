"use client";

import { CopyField } from "@/components/pages/navbar/skills/copy-field";
import {
  CTA_GHOST,
  FOCUS,
} from "@/components/pages/navbar/skills/skills-style";
import { Pill } from "@/components/pages/navbar/skills/skills-ui";
import { Icon } from "@/components/ui/icon";
import type {
  WanmoClientId,
  WanmoRestSnippet,
} from "@/lib/ecosystem/mcp-config";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";
import { McpClientMark } from "./mcp-client-mark";

export const REST_TAB = "rest";

export type ClientTab = {
  id: WanmoClientId;
  name: string;
  /** "preview" until the server is live. Decides whether Copy is offered. */
  status: "preview" | "live";
  statusLabel: string;
  transportLabel: string;
  authLabel: string;
  target: string;
  /** Built on the server from the request origin. */
  code: string;
  note: string;
};

/**
 * REST API + Claude Code / Codex / Cursor / Claude / ChatGPT / DSH /
 * WorkBuddy. The REST tab comes first and is the one selected: it is the
 * only block that works today, and it has the Copy buttons.
 *
 * A client tab in `preview` shows its template as plain text with no Copy
 * button, and a button that jumps to the REST tab, so nobody copies a
 * config for an endpoint that does not answer. Every panel is in the
 * server HTML (inactive ones are `hidden`).
 */
export function ConfigSwitcher(props: {
  label: string;
  clients: ClientTab[];
  rest: WanmoRestSnippet[];
  restNote: string;
}) {
  const t = useTranslations();
  const uid = useId();
  const ids = [REST_TAB, ...props.clients.map((client) => client.id)];
  const [active, setActive] = useState<string>(REST_TAB);
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const onKeyDown = (event: React.KeyboardEvent, index: number) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const step = event.key === "ArrowRight" ? 1 : -1;
    const next = (index + step + ids.length) % ids.length;
    setActive(ids[next]);
    refs.current[next]?.focus();
  };

  const tab = (
    id: string,
    index: number,
    content: React.ReactNode,
    status: "today" | "preview" | "live",
    statusLabel: string,
  ) => {
    const selected = id === active;
    return (
      <button
        key={id}
        ref={(element) => {
          refs.current[index] = element;
        }}
        type="button"
        role="tab"
        id={`${uid}-tab-${id}`}
        aria-selected={selected}
        aria-controls={`${uid}-panel-${id}`}
        tabIndex={selected ? 0 : -1}
        onClick={() => setActive(id)}
        onKeyDown={(event) => onKeyDown(event, index)}
        className={cn(
          "-mb-px inline-flex h-11 shrink-0 items-center gap-2 border-b-2 px-3 text-sm font-medium whitespace-nowrap transition-colors",
          FOCUS,
          selected
            ? "text-foreground border-(--mx-accent)"
            : "text-muted-foreground hover:text-foreground border-transparent",
        )}
      >
        {content}
        <Icon
          name={status === "preview" ? "circle-dashed" : "circle-check"}
          className={cn(
            "size-3.5",
            status === "preview" ? "text-(--wm-warn)" : "text-(--wm-ok)",
          )}
          aria-hidden
        />
        <span className="sr-only">{statusLabel}</span>
      </button>
    );
  };

  return (
    <div className="border-border bg-card border">
      <div
        role="tablist"
        aria-label={props.label}
        className="border-border flex items-center gap-1 overflow-x-auto border-b px-2"
      >
        {tab(
          REST_TAB,
          0,
          <>
            <Icon name="terminal" className="size-4" aria-hidden />
            {t("MCP.WANMO.TAB_REST")}
          </>,
          "today",
          t("MCP.WORKS_TODAY"),
        )}
        {props.clients.map((client, index) =>
          tab(
            client.id,
            index + 1,
            <>
              <McpClientMark id={client.id} size={16} />
              {client.name}
            </>,
            client.status,
            client.statusLabel,
          ),
        )}
      </div>

      <div
        role="tabpanel"
        id={`${uid}-panel-${REST_TAB}`}
        aria-labelledby={`${uid}-tab-${REST_TAB}`}
        data-panel={REST_TAB}
        data-status="today"
        hidden={active !== REST_TAB}
        className="space-y-4 p-4"
      >
        <div className="flex flex-wrap items-center gap-2">
          <Pill icon="circle-check" tone="ok">
            {t("MCP.WORKS_TODAY")}
          </Pill>
          <Pill icon="globe" mono>
            OpenAI-compatible REST
          </Pill>
        </div>
        <p className="max-w-3xl text-sm leading-snug text-(--wm-text-secondary)">
          {props.restNote}
        </p>
        {props.rest.map((snippet, index) => (
          <CopyField
            key={snippet.id}
            kind={`rest-${snippet.id}`}
            mono
            open
            primary={index === 0}
            icon={snippet.icon}
            text={snippet.code}
            label={t("MCP.WANMO.COPY_CODE", { name: snippet.label })}
            preview={snippet.label}
          />
        ))}
      </div>

      {props.clients.map((client) => (
        <div
          key={client.id}
          role="tabpanel"
          id={`${uid}-panel-${client.id}`}
          aria-labelledby={`${uid}-tab-${client.id}`}
          data-panel={client.id}
          data-status={client.status}
          hidden={active !== client.id}
          className="space-y-4 p-4"
        >
          <div className="flex flex-wrap items-center gap-2">
            <Pill
              icon={
                client.status === "preview" ? "circle-dashed" : "circle-check"
              }
              tone={client.status === "preview" ? "warn" : "ok"}
            >
              {client.statusLabel}
            </Pill>
            <Pill icon="globe" mono>
              {client.transportLabel}
            </Pill>
            <Pill icon="key">{client.authLabel}</Pill>
            <Pill icon="file-text" mono className="max-w-full">
              <span className="truncate">{client.target}</span>
            </Pill>
          </div>
          {client.status === "live" ? (
            <CopyField
              kind="client-config"
              mono
              open
              primary
              text={client.code}
              label={t("MCP.WANMO.COPY_CODE", { name: client.name })}
              preview={client.name}
            />
          ) : (
            <>
              <pre
                data-template={client.id}
                tabIndex={0}
                aria-label={client.name}
                className={cn(
                  FOCUS,
                  "border-border bg-background text-foreground overflow-x-auto border border-dashed p-3 font-mono text-sm leading-relaxed whitespace-pre-wrap",
                )}
              >
                {client.code}
              </pre>
              <p className="text-foreground flex items-start gap-2 text-sm">
                <Icon
                  name="circle-dashed"
                  className="mt-0.5 size-4 shrink-0 text-(--wm-warn)"
                  aria-hidden
                />
                {t("MCP.WANMO.TEMPLATE_ONLY")}
              </p>
              <button
                type="button"
                data-go-rest
                onClick={() => {
                  setActive(REST_TAB);
                  refs.current[0]?.focus();
                }}
                className={cn(CTA_GHOST, FOCUS)}
              >
                <Icon name="terminal" className="size-4" aria-hidden />
                {t("MCP.WANMO.GO_REST")}
              </button>
            </>
          )}
          <p className="max-w-3xl text-sm leading-snug text-(--wm-text-secondary)">
            {client.note}
          </p>
        </div>
      ))}
    </div>
  );
}
