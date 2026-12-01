"use client";

import { ModelSelector } from "@/components/elements/model/model-selector";
import { SnippetTabs } from "./snippet-tabs";
import { studioApiSnippets } from "@/lib/studio/snippets";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { useHydrated } from "@/hooks/ui/use-hydrated";
import { getPathname } from "@/i18n/navigation";
import { deriveOutputModality } from "@/lib/api/model-modality";
import { AUTH_REDIRECT_QUERY } from "@/lib/config/constants";
import type { StudioHandoff } from "@/lib/studio/handoff";
import {
  STUDIO_PROMPT_MAX,
  estimateStudioCost,
} from "@/lib/studio/studio-params";
import {
  estimateDraftCost,
  runDraftQueue,
  type DraftRequest,
  type DraftResult,
} from "@/lib/studio/text-batch";
import {
  SCENES,
  STYLES,
  COUNTS,
  LENGTHS,
  DRAFT_STORAGE_KEY,
  parseTextDraft,
} from "@/lib/studio/text-draft";
import { safeJsonParse, webStorage } from "@/lib/utils/base";
import { copyText, downloadBlob } from "@/lib/utils/client";
import { formatPrice } from "@/lib/utils/format/number";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useStudioCatalog } from "./studio-shared";

interface Card {
  index: number;
  request: DraftRequest;
  result: DraftResult;
  sourceConvId?: string;
  sourceMessageId?: string;
}

function Choice<T extends string | number>({
  label,
  options,
  value,
  onChange,
  render,
}: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  render: (value: T) => string;
}) {
  return (
    <fieldset className="min-w-0 space-y-1.5">
      <legend className="text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-1">
        {options.map((option) => (
          <Button
            key={option}
            type="button"
            variant={value === option ? "secondary" : "ghost"}
            size="sm"
            aria-pressed={value === option}
            onClick={() => onChange(option)}
          >
            {render(option)}
          </Button>
        ))}
      </div>
    </fieldset>
  );
}

function sendDraft(body: DraftRequest, signal: AbortSignal) {
  return fetch("/api/ai/text/draft", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
}

export function TextBatch({
  handoff,
  onReturnToChat,
  apiUrl,
  siteOrigin,
  keyVar,
}: {
  handoff: StudioHandoff | null;
  apiUrl: string;
  siteOrigin: string;
  keyVar: string;
  onReturnToChat: (value: StudioHandoff) => void;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const auth = useAuthQuery();
  const hydrated = useHydrated();
  const signedIn = hydrated && !!auth.data;
  const catalog = useStudioCatalog();
  const models = catalog.models.filter(
    (model) =>
      model.online &&
      deriveOutputModality(model) === "text" &&
      model.supported_endpoint_types?.includes("openai-response"),
  );
  const [draft, setDraft] = useState(() => parseTextDraft(null));
  const [cards, setCards] = useState<Card[]>([]);
  const [busy, setBusy] = useState(false);
  const [api, setApi] = useState(false);
  const [retryAt, setRetryAt] = useState(0);
  const [now, setNow] = useState(0);
  const controller = useRef<AbortController | null>(null);
  const draftControllers = useRef(new Map<number, AbortController>());
  const cooldown = useRef(0);
  const previousHandoff = useRef<StudioHandoff | null>(null);

  useEffect(
    () => () => {
      controller.current?.abort();
      controller.current = null;
    },
    [],
  );
  useEffect(() => {
    const storage = webStorage("sessionStorage");
    try {
      const raw = storage?.getItem(DRAFT_STORAGE_KEY);
      if (raw) {
        storage?.removeItem(DRAFT_STORAGE_KEY);
        // eslint-disable-next-line react-hooks/set-state-in-effect -- restore browser-only form after login.
        setDraft(parseTextDraft(safeJsonParse(raw, null)));
      }
    } catch {
      /* Storage may be unavailable in private mode. */
    }
  }, []);
  useEffect(() => {
    if (handoff?.kind !== "text" || handoff === previousHandoff.current) return;
    previousHandoff.current = handoff;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- apply a new handoff without submitting.
    setDraft((old) =>
      parseTextDraft({
        ...old,
        prompt: handoff.prompt,
        model: handoff.model ?? old.model,
        sourceConvId: handoff.sourceConvId,
        sourceMessageId: handoff.sourceMessageId,
      }),
    );
  }, [handoff]);
  useEffect(() => {
    if (retryAt <= Date.now()) return;
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= retryAt) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [retryAt]);
  const model = draft.model
    ? models.find((m) => m.model_name === draft.model)
    : models[0];
  const requestFor = (index: number): DraftRequest => ({
    model: model?.model_name ?? "",
    input: draft.prompt.trim(),
    instructions: `Write draft ${index + 1} of ${draft.count} with a distinct angle. Use the language of the brief, defaulting to ${locale}. Format: ${{ SPEECH: "speech", ARTICLE: "WeChat Official Account article", SOCIAL: "short social post", EMAIL: "marketing email", CUSTOM: "as specified in the brief" }[draft.scene]}. Style: ${draft.style}. Length: ${draft.length}. Return only the finished draft.`,
  });
  const cost = estimateDraftCost(estimateStudioCost(model), requestFor(0));
  const canGenerate =
    !!model && cost !== null && !!draft.prompt.trim() && retryAt <= now;
  const title = (index: number) => t("STUDIO.BATCH.DRAFT", { n: index + 1 });

  async function run(items: Card[]) {
    if (controller.current) return;
    const active = new AbortController();
    controller.current = active;
    setBusy(true);
    try {
      await runDraftQueue(
        items.map((item) => {
          const individual = new AbortController();
          draftControllers.current.set(item.index, individual);
          return { ...item, signal: individual.signal };
        }),
        active.signal,
        (index, result) => {
          if (controller.current !== active) return;
          setRetryAt(cooldown.current);
          setNow(Date.now());
          setCards((prev) =>
            prev.map((card) =>
              card.index === index ? { ...card, result } : card,
            ),
          );
        },
        sendDraft,
        cooldown,
      );
    } finally {
      if (controller.current === active) {
        controller.current = null;
        draftControllers.current.clear();
        setBusy(false);
      }
    }
  }
  function cancelBatch() {
    controller.current?.abort();
    controller.current = null;
    draftControllers.current.clear();
    setBusy(false);
    setCards((previous) =>
      previous.map((card) =>
        card.result.state === "running" || card.result.state === "queued"
          ? { ...card, result: { state: "cancelled" } }
          : card,
      ),
    );
  }
  function submit() {
    if (controller.current) return;
    if (!signedIn) {
      try {
        webStorage("sessionStorage")?.setItem(
          DRAFT_STORAGE_KEY,
          JSON.stringify(draft),
        );
      } catch {
        /* Login remains available when storage is full. */
      }
      window.location.assign(
        getPathname({
          locale,
          href: {
            pathname: "/login",
            query: { [AUTH_REDIRECT_QUERY]: "/create?tab=text" },
          },
        }),
      );
      return;
    }
    if (!canGenerate) return;
    const next = Array.from({ length: draft.count }, (_, index): Card => ({
      index,
      request: requestFor(index),
      result: { state: "queued" },
      sourceConvId: draft.sourceConvId,
      sourceMessageId: draft.sourceMessageId,
    }));
    setCards(next);
    setApi(false);
    void run(next);
  }
  return (
    <div className="grid min-h-0 min-w-0 gap-3 @4xl:h-full @4xl:grid-cols-[400px_minmax(0,1fr)]">
      <form
        className="bg-card text-card-foreground flex max-h-[calc(100svh-12rem)] min-h-96 min-w-0 flex-col border @4xl:h-full @4xl:max-h-none"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
          <Choice
            label={t("STUDIO.BATCH.SCENE")}
            options={SCENES}
            value={draft.scene}
            onChange={(scene) => setDraft({ ...draft, scene })}
            render={(value) => t(`STUDIO.BATCH.${value}`)}
          />
          <label className="grid gap-1.5 text-sm font-medium">
            {t("STUDIO.COMMON.PROMPT")}
            <textarea
              className="bg-background min-h-28 w-full resize-y rounded-(--radius) border p-3 text-base font-normal"
              maxLength={STUDIO_PROMPT_MAX}
              value={draft.prompt}
              onChange={(event) =>
                setDraft({ ...draft, prompt: event.target.value })
              }
            />
          </label>
          <div className="flex flex-wrap gap-x-8 gap-y-3">
            <Choice
              label={t("STUDIO.BATCH.COUNT")}
              options={COUNTS}
              value={draft.count}
              onChange={(count) => setDraft({ ...draft, count })}
              render={String}
            />
            <Choice
              label={t("STUDIO.BATCH.STYLE")}
              options={STYLES}
              value={draft.style}
              onChange={(style) => setDraft({ ...draft, style })}
              render={(value) => t(`STUDIO.BATCH.${value}`)}
            />
            <Choice
              label={t("STUDIO.BATCH.LENGTH")}
              options={LENGTHS}
              value={draft.length}
              onChange={(length) => setDraft({ ...draft, length })}
              render={(value) => t(`STUDIO.BATCH.${value}`)}
            />
          </div>
          <div className="grid min-w-0 gap-1.5 text-sm font-medium">
            <span>{t("STUDIO.COMMON.MODEL")}</span>
            <ModelSelector
              models={models}
              value={model?.model_name ?? null}
              onChange={(model) => setDraft({ ...draft, model })}
              group={null}
              onGroupChange={() => {}}
            />
          </div>
        </div>
        <div className="bg-card sticky bottom-0 z-10 grid shrink-0 gap-3 border-t p-3">
          <span className="text-sm">
            {t("STUDIO.CREATE.COST_LABEL")} ·{" "}
            <strong>
              {cost === null
                ? t("STUDIO.COMMON.PRICE_UNKNOWN")
                : t("STUDIO.CREATE.COST_TOTAL", {
                    total: formatPrice(cost * draft.count),
                  })}
            </strong>
          </span>
          {busy ? (
            <Button
              type="button"
              variant="outline"
              onClick={(event) => {
                event.preventDefault();
                cancelBatch();
              }}
            >
              {t("COMMON.CANCEL")}
            </Button>
          ) : (
            <Button
              type="submit"
              disabled={
                !hydrated || auth.isFetching || (signedIn && !canGenerate)
              }
            >
              {t(
                signedIn
                  ? "STUDIO.BATCH.GENERATE"
                  : "STUDIO.CREATE.SUBMIT_LOGIN",
              )}
              {cost !== null && (
                <>
                  {" "}
                  ·{" "}
                  {t("STUDIO.CREATE.COST_TOTAL", {
                    total: formatPrice(cost * draft.count),
                  })}
                </>
              )}
            </Button>
          )}
        </div>
      </form>
      <div
        className="min-h-0 min-w-0 space-y-3 border p-3 @4xl:overflow-y-auto"
        aria-live="polite"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
          <h2 className="text-sm font-semibold">
            {t("STUDIO.CREATE.RESULT_TITLE")}
          </h2>
          <div
            role="group"
            aria-label={t("STUDIO.WORKSPACE.API")}
            className="flex gap-1"
          >
            <Button
              type="button"
              variant={api ? "ghost" : "secondary"}
              aria-pressed={!api}
              onClick={() => setApi(false)}
            >
              {t("STUDIO.WORKSPACE.PREVIEW")}
            </Button>
            <Button
              type="button"
              variant={api ? "secondary" : "ghost"}
              aria-pressed={api}
              onClick={() => setApi(true)}
            >
              {t("STUDIO.WORKSPACE.API")}
            </Button>
          </div>
        </div>
        {api && (
          <div className="space-y-3">
            <SnippetTabs
              label={t("STUDIO.WORKSPACE.API")}
              tabs={[
                {
                  id: "json",
                  label: "JSON",
                  code: JSON.stringify(requestFor(0), null, 2),
                },
                ...studioApiSnippets({
                  mediaType: "text",
                  model: model?.model_name ?? "",
                  prompt: draft.prompt,
                  textRequest: requestFor(0),
                  apiUrl,
                  siteOrigin,
                  keyVar,
                }),
              ]}
            />
            <Link href="/token" className="text-sm hover:underline">
              {t("STUDIO.CREATE.GET_KEY")}
            </Link>
          </div>
        )}
        <div hidden={api} className="grid gap-3">
          {!cards.length && (
            <p className="text-muted-foreground py-16 text-center text-sm">
              {t("STUDIO.CREATE.RESULT_EMPTY")}
            </p>
          )}
          {cards.map((card) => {
            const result = card.result;
            const retryable = ["cancelled", "failed", "limited"].includes(
              result.state,
            );
            return (
              <article
                key={card.index}
                className="bg-card text-card-foreground min-w-0 rounded-(--radius) border p-4"
              >
                <header className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold">{title(card.index)}</h3>
                  {result.state === "done" && (
                    <span className="text-muted-foreground text-xs">
                      {t("STUDIO.BATCH.WORDS", {
                        n: Array.from(
                          new Intl.Segmenter(locale, {
                            granularity: "word",
                          }).segment(result.text),
                        ).filter((word) => word.isWordLike).length,
                      })}
                    </span>
                  )}
                </header>
                {result.state === "done" ? (
                  <>
                    <p className="text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap">
                      {result.text}
                    </p>
                    <footer className="mt-3 flex flex-wrap items-center gap-1 border-t pt-2">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t("COMMON.COPY")}
                        title={t("COMMON.COPY")}
                        onClick={() =>
                          void copyText(t, result.text, t("COMMON.COPIED"))
                        }
                      >
                        <Icon name="copy" className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t("STUDIO.BATCH.EXPORT")}
                        title={t("STUDIO.BATCH.EXPORT")}
                        onClick={() =>
                          downloadBlob(
                            new Blob([result.text], {
                              type: "text/markdown;charset=utf-8",
                            }),
                            `wanmo-draft-${card.index + 1}.md`,
                          )
                        }
                      >
                        <Icon name="download" className="size-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          onReturnToChat({
                            kind: "text",
                            model: card.request.model,
                            prompt: result.text,
                            sourceConvId: card.sourceConvId,
                            sourceMessageId: card.sourceMessageId,
                          })
                        }
                      >
                        <Icon name="arrow-left" className="size-4" />
                        {t("STUDIO.CREATE.REFERENCE_IN_CHAT")}
                      </Button>
                    </footer>
                  </>
                ) : (
                  <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span>
                      {result.state === "limited" && result.retryAt > now
                        ? t("STUDIO.BATCH.RATE_WAIT", {
                            seconds: Math.ceil((result.retryAt - now) / 1000),
                          })
                        : result.state === "cancelled"
                          ? t("STUDIO.BATCH.CANCELLED")
                          : result.state === "queued"
                            ? t("STUDIO.CREATE.STATUS_QUEUED")
                            : result.state === "running"
                              ? t("STUDIO.CREATE.STATUS_RUNNING")
                              : t("STUDIO.CREATE.STATUS_FAILED")}
                    </span>
                    {retryable && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!signedIn || busy || retryAt > now}
                        onClick={() => void run([card])}
                      >
                        {t("STUDIO.BATCH.RETRY")}
                      </Button>
                    )}
                    {(result.state === "queued" ||
                      result.state === "running") && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          draftControllers.current.get(card.index)?.abort();
                          setCards((prev) =>
                            prev.map((item) =>
                              item.index === card.index
                                ? { ...item, result: { state: "cancelled" } }
                                : item,
                            ),
                          );
                        }}
                      >
                        {t("COMMON.CANCEL")}
                      </Button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
