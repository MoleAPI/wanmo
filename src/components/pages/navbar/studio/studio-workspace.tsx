"use client";

import { Icon } from "@/components/ui/icon";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import {
  useSnapshotQuery,
  useSubmitGenerationMutation,
} from "@/hooks/ai/image-hook";
import { useImageModelsQuery } from "@/hooks/models/pricing-hook";
import { useHydrated } from "@/hooks/ui/use-hydrated";
import { getPathname, Link } from "@/i18n/navigation";
import { AUTH_REDIRECT_QUERY } from "@/lib/config/constants";
import type { TranslationKey } from "@/lib/config/constants";
import type { IconName } from "@/lib/config/icon-map";
import {
  defaultStudioModel,
  findStudioModel,
  selectStudioModels,
} from "@/lib/studio/catalog";
import {
  buildSafeStudioHref,
  resolveStudioTemplate,
  type StudioLocale,
  type StudioMediaType,
  type StudioMode,
} from "@/lib/studio/demo-manifest";
import { studioApiSnippets } from "@/lib/studio/snippets";
import {
  baseCapabilities,
  clearStudioDraft,
  estimateStudioCost,
  IMAGE_SIZES,
  readStudioDraft,
  sanitizeStudioReturnPath,
  STUDIO_PROMPT_MAX,
  studioCapabilities,
  studioHrefToPath,
  studioMediaType,
  studioRequestBody,
  validateStudioParamsForModel,
  writeStudioDraft,
  type StudioCatalogModel,
  type StudioDraft,
  type StudioParamChange,
  type StudioParamField,
} from "@/lib/studio/studio-params";
import { cn } from "@/lib/utils";
import { modelHref } from "@/lib/utils/base";
import { extractErrorDetail } from "@/lib/utils/client";
import { formatPrice } from "@/lib/utils/format/number";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useState } from "react";
import { SnippetTabs } from "./snippet-tabs";
import { useStudioCatalog, useStudioPriceText } from "./studio-shared";
import { CTA, CTA_GHOST, FOCUS, MODE_LABEL } from "./studio-style";

/*
 * /create, the one workspace behind the landing pages and the model page
 * panel. What it guarantees:
 * - nothing is submitted on load: a preset or a restored draft only fills
 *   the form, and a banner says so until the visitor dismisses it;
 * - a model switch never loses a value quietly: `validation.changes` is
 *   shown for as long as a value the visitor chose does not fit the model;
 * - the cost beside the button is the live catalog price, or words;
 * - a video request, or an image model the in-browser form cannot run, is
 *   never faked: the card hands over the real API request instead.
 */

export type StudioPreset =
  | { kind: "none" }
  | { kind: "template"; templateId: string; stale: boolean }
  | { kind: "model"; modelId: string }
  /** A `template` parameter that names no preset. */
  | { kind: "invalid" };

type Banner = "template" | "stale" | "model" | "invalid" | "draft";

type Form = {
  /** null: follow the preset model's own kind once the catalog names it. */
  mediaType: StudioMediaType | null;
  /** null: the default model of the current kind. */
  modelId: string | null;
  mode: StudioMode | null;
  prompt: string;
  aspectRatio: string | null;
  resolution: string | null;
  durationSeconds: number | null;
  templateId: string | null;
};

type Reference = { name: string; dataUrl: string };

const REFERENCE_TYPES = ["image/png", "image/jpeg", "image/webp"];
const REFERENCE_MAX_BYTES = 4 * 1024 * 1024;

const FIELD_LABEL: Record<StudioParamField, TranslationKey> = {
  mode: "STUDIO.COMMON.MODE",
  aspectRatio: "STUDIO.COMMON.ASPECT",
  resolution: "STUDIO.COMMON.RESOLUTION",
  durationSeconds: "STUDIO.COMMON.DURATION",
  reference: "STUDIO.COMMON.REFERENCE",
};

const TASK_STATES: readonly { icon: IconName; label: TranslationKey }[] = [
  { icon: "clock", label: "STUDIO.CREATE.STATUS_QUEUED" },
  { icon: "loader", label: "STUDIO.CREATE.STATUS_RUNNING" },
  { icon: "circle-check", label: "STUDIO.CREATE.STATUS_SUCCEEDED" },
  { icon: "circle-x", label: "STUDIO.CREATE.STATUS_FAILED" },
];

const LABEL = "text-foreground text-sm font-medium";
const INPUT = "border-border bg-background text-foreground border px-3 text-sm";

const isMode = (value: string): value is StudioMode => value in MODE_LABEL;

function initialForm(preset: StudioPreset, locale: StudioLocale): Form {
  const blank: Form = {
    mediaType: null,
    modelId: null,
    mode: null,
    prompt: "",
    aspectRatio: null,
    resolution: null,
    durationSeconds: null,
    templateId: null,
  };
  if (preset.kind === "model") return { ...blank, modelId: preset.modelId };
  if (preset.kind !== "template") return blank;
  const template = resolveStudioTemplate(preset.templateId)?.demo;
  if (!template) return blank;
  return {
    mediaType: template.mediaType,
    modelId: template.modelId,
    mode: template.mode,
    prompt: template.prompt[locale],
    aspectRatio: template.params.aspectRatio,
    resolution: template.params.resolution ?? null,
    durationSeconds: template.params.durationSeconds ?? null,
    templateId: template.id,
  };
}

const initialBanner = (preset: StudioPreset): Banner | null =>
  preset.kind === "template"
    ? preset.stale
      ? "stale"
      : "template"
    : preset.kind === "none"
      ? null
      : preset.kind;

export function StudioWorkspace(props: {
  locale: StudioLocale;
  preset: StudioPreset;
  /** Server-resolved, so the samples match the host being served (#418). */
  apiUrl: string;
  siteOrigin: string;
  keyVar: string;
}) {
  const t = useTranslations();
  const uid = useId();
  const routeLocale = useLocale();
  const hydrated = useHydrated();
  const auth = useAuthQuery();
  // Gate on hydrated, or the first client render mismatches the guest HTML.
  const signedIn = hydrated && !!auth.data;
  const catalog = useStudioCatalog();
  const imageModels = useImageModelsQuery();
  const submit = useSubmitGenerationMutation();
  const priceText = useStudioPriceText();

  const [form, setForm] = useState<Form>(() =>
    initialForm(props.preset, props.locale),
  );
  const [banner, setBanner] = useState<Banner | null>(() =>
    initialBanner(props.preset),
  );
  const [reference, setReference] = useState<Reference | null>(null);
  const [problem, setProblem] = useState<TranslationKey | null>(null);
  const [apiCard, setApiCard] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [run, setRun] = useState<{
    sessionId: string;
    snapshotId: string;
  } | null>(null);
  const snapshot = useSnapshotQuery(run?.snapshotId ?? null);

  // A draft saved before the login round trip (or by a landing page's quick
  // prompt bar) is read once, after hydration, then removed. It fills the
  // form only: the visitor still has to press the button.
  useEffect(() => {
    const draft = readStudioDraft();
    if (!draft) return;
    clearStudioDraft();
    /* eslint-disable react-hooks/set-state-in-effect -- one-time read of browser-only storage after hydration */
    setForm({
      mediaType: draft.mediaType,
      modelId: draft.model,
      mode: draft.mode,
      prompt: draft.prompt,
      aspectRatio: draft.aspectRatio,
      resolution: draft.resolution,
      durationSeconds: draft.durationSeconds,
      templateId: draft.templateId,
    });
    setBanner("draft");
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  // --- Derived state: everything below is recomputed from the raw form. ---
  const requested = findStudioModel(catalog.models, form.modelId);
  const mediaType: StudioMediaType =
    form.mediaType ?? (requested && studioMediaType(requested)) ?? "image";
  const listed = selectStudioModels(catalog.models, mediaType);
  const model: StudioCatalogModel | null =
    requested && studioMediaType(requested) === mediaType
      ? requested
      : form.modelId
        ? null
        : defaultStudioModel(catalog.models, mediaType);
  const missingModel = catalog.status === "ready" && !!form.modelId && !model;
  const caps =
    (model && studioCapabilities(model)) ?? baseCapabilities(mediaType);
  const validation = validateStudioParamsForModel(
    {
      mode:
        form.mode ??
        (mediaType === "image" ? "text-to-image" : "text-to-video"),
      aspectRatio: form.aspectRatio,
      resolution: form.resolution,
      durationSeconds: form.durationSeconds,
      hasReference: !!reference,
    },
    caps,
  );
  const params = validation.params;
  const needsReference = params.mode.startsWith("image-to-");
  const cost = catalog.status === "ready" ? estimateStudioCost(model) : null;
  const prompt = form.prompt.trim();
  // The in-browser image form can only run what /image itself can run.
  const runsHere =
    mediaType === "image" &&
    !!model &&
    (!imageModels.data ||
      imageModels.data.some((entry) => entry.model_name === model.model_name));

  const patch = (next: Partial<Form>) => {
    setForm((current) => ({ ...current, ...next }));
    setProblem(null);
  };

  const switchKind = (next: StudioMediaType) => {
    if (next === mediaType) return;
    // The visitor's own switch: the mode follows it and the resolution list
    // is a different one. The ratio and duration stay and are validated.
    patch({
      mediaType: next,
      modelId: null,
      mode: needsReference
        ? next === "image"
          ? "image-to-image"
          : "image-to-video"
        : null,
      resolution: null,
    });
    setApiCard(false);
    setFailure(null);
  };

  const acceptChanges = () => {
    patch({
      mode: params.mode,
      aspectRatio: params.aspectRatio,
      resolution: params.resolution,
      durationSeconds: params.durationSeconds,
    });
    if (!params.hasReference) setReference(null);
  };

  const onFile = (file: File | undefined) => {
    if (!file) return;
    if (
      !REFERENCE_TYPES.includes(file.type) ||
      file.size > REFERENCE_MAX_BYTES
    ) {
      setProblem("STUDIO.CREATE.REFERENCE_INVALID");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;
      setReference({ name: file.name, dataUrl: reader.result });
      setProblem(null);
    };
    reader.readAsDataURL(file);
  };

  const draft = (): StudioDraft => ({
    mediaType,
    model: model?.model_name ?? form.modelId,
    mode: params.mode,
    prompt: form.prompt,
    aspectRatio: params.aspectRatio,
    resolution: params.resolution,
    durationSeconds: params.durationSeconds,
    templateId: form.templateId,
  });

  const goToLogin = () => {
    writeStudioDraft(draft());
    const back =
      sanitizeStudioReturnPath(
        studioHrefToPath(
          buildSafeStudioHref(
            form.templateId
              ? { templateId: form.templateId }
              : { model: model?.model_name },
          ),
        ),
      ) ?? "/create";
    window.location.assign(
      getPathname({
        locale: routeLocale,
        href: { pathname: "/login", query: { [AUTH_REDIRECT_QUERY]: back } },
      }),
    );
  };

  const onSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setFailure(null);
    if (!model) return setProblem("STUDIO.CREATE.NEEDS_MODEL");
    if (!prompt) return setProblem("STUDIO.CREATE.NEEDS_PROMPT");
    if (needsReference && !reference)
      return setProblem("STUDIO.CREATE.REFERENCE_NEEDED");
    setProblem(null);
    if (!signedIn) return goToLogin();
    if (!runsHere) return setApiCard(true);

    const size =
      params.aspectRatio && params.aspectRatio in IMAGE_SIZES
        ? IMAGE_SIZES[params.aspectRatio as keyof typeof IMAGE_SIZES]
        : undefined;
    setRun(null);
    submit.mutate(
      {
        model: model.model_name,
        mode: needsReference ? "edit" : "txt2img",
        prompt,
        params: { ...size, n: 1 },
        references:
          needsReference && reference
            ? [{ url: reference.dataUrl, name: reference.name.slice(0, 200) }]
            : undefined,
        visibility: "private",
      },
      {
        onSuccess: (data) => setRun(data),
        onError: (error) => setFailure(extractErrorDetail(error).message),
      },
    );
  };

  const requestBody = studioRequestBody({
    mediaType,
    model: model?.model_name ?? form.modelId ?? "",
    prompt: prompt || "…",
    aspectRatio: params.aspectRatio,
  });

  const choice = <T extends string | number>(
    label: string,
    options: readonly T[],
    value: T | null,
    onPick: (next: T) => void,
    print: (option: T) => string,
    enabled: (option: T) => boolean = () => true,
  ) =>
    options.length > 0 && (
      <fieldset>
        <legend className={LABEL}>{label}</legend>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {options.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={option === value}
              disabled={!enabled(option)}
              onClick={() => onPick(option)}
              className={cn(
                "h-10 min-w-12 border px-3 font-mono text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                FOCUS,
                option === value
                  ? "text-foreground border-(--mx-accent) bg-(--mx-soft)"
                  : "border-border hover:text-foreground text-(--wm-text-secondary)",
              )}
            >
              {print(option)}
            </button>
          ))}
        </div>
      </fieldset>
    );

  const printChange = (change: StudioParamChange) => {
    if (change.field === "reference")
      return t("STUDIO.CREATE.CHANGE_REFERENCE");
    const print = (value: string | null) =>
      value && isMode(value) ? t(MODE_LABEL[value]) : (value ?? "");
    return change.action === "removed" || change.to === null
      ? t("STUDIO.CREATE.CHANGE_REMOVED", {
          field: t(FIELD_LABEL[change.field]),
          from: print(change.from),
        })
      : t("STUDIO.CREATE.CHANGE_ADJUSTED", {
          field: t(FIELD_LABEL[change.field]),
          from: print(change.from),
          to: print(change.to),
        });
  };

  const bannerText =
    banner === "template"
      ? t("STUDIO.CREATE.PRESET_BANNER")
      : banner === "stale"
        ? `${t("STUDIO.CREATE.PRESET_STALE")} ${t("STUDIO.CREATE.PRESET_BANNER")}`
        : banner === "model"
          ? t("STUDIO.CREATE.PRESET_MODEL_BANNER", {
              model: form.modelId ?? "",
            })
          : banner === "draft"
            ? t("STUDIO.CREATE.DRAFT_RESTORED")
            : banner === "invalid"
              ? t("STUDIO.CREATE.PRESET_UNKNOWN")
              : null;

  return (
    <div className="mx-auto max-w-[1200px] px-5 pt-24 pb-10 sm:pt-28 lg:px-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-foreground text-3xl font-bold tracking-tight">
            {t("STUDIO.CREATE.H1")}
          </h1>
          <p className="mt-2 text-sm text-(--wm-text-secondary)">
            {t("STUDIO.CREATE.LEAD")}
          </p>
        </div>
        <div
          role="group"
          aria-label={`${t("STUDIO.COMMON.TAB_IMAGE")} / ${t("STUDIO.COMMON.TAB_VIDEO")}`}
          className="border-border flex border"
        >
          {(["image", "video"] as const).map((kind) => (
            <button
              key={kind}
              type="button"
              aria-pressed={kind === mediaType}
              onClick={() => switchKind(kind)}
              className={cn(
                "inline-flex h-11 items-center gap-2 px-5 text-sm font-semibold transition-colors",
                FOCUS,
                kind === mediaType
                  ? "bg-primary text-primary-foreground"
                  : "hover:text-foreground text-(--wm-text-secondary)",
              )}
            >
              <Icon name={kind} className="size-4" aria-hidden />
              {t(
                kind === "image"
                  ? "STUDIO.COMMON.TAB_IMAGE"
                  : "STUDIO.COMMON.TAB_VIDEO",
              )}
            </button>
          ))}
        </div>
      </div>

      {bannerText && (
        <div
          role="status"
          className="text-foreground mt-6 flex items-center gap-3 border border-(--mx-accent) bg-(--mx-soft) px-4 py-3 text-sm font-medium"
        >
          <Icon name="info" className="size-4 shrink-0" aria-hidden />
          <span className="flex-1">{bannerText}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label={t("STUDIO.CREATE.DISMISS")}
            className={cn(
              "hover:bg-muted flex size-8 items-center justify-center",
              FOCUS,
            )}
          >
            <Icon name="x" className="size-4" aria-hidden />
          </button>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={onSubmit}
          noValidate
          className="border-border bg-card space-y-5 border p-5 lg:col-span-7"
        >
          <div>
            <label htmlFor={`${uid}-model`} className={LABEL}>
              {t("STUDIO.COMMON.MODEL")}
            </label>
            <select
              id={`${uid}-model`}
              value={model?.model_name ?? form.modelId ?? ""}
              onChange={(event) => patch({ modelId: event.target.value })}
              aria-busy={catalog.status === "loading"}
              className={cn(INPUT, FOCUS, "mt-2 h-11 w-full font-mono")}
            >
              {!model && (
                <option value={form.modelId ?? ""} disabled={!!form.modelId}>
                  {form.modelId ??
                    t(
                      catalog.status === "loading"
                        ? "STUDIO.COMMON.PRICE_LOADING"
                        : listed.length
                          ? "STUDIO.CREATE.MODEL_PLACEHOLDER"
                          : "STUDIO.CREATE.NO_MODELS",
                    )}
                </option>
              )}
              {listed.map((entry) => (
                <option key={entry.model_name} value={entry.model_name}>
                  {entry.model_name}
                </option>
              ))}
            </select>
            {missingModel && (
              <p
                role="alert"
                className="mt-2 flex items-start gap-2 text-sm text-(--wm-warn)"
              >
                <Icon
                  name="triangle-alert"
                  className="mt-0.5 size-4 shrink-0"
                  aria-hidden
                />
                {t("STUDIO.CREATE.MODEL_MISSING", {
                  model: form.modelId ?? "",
                })}
              </p>
            )}
            {catalog.status === "error" && (
              <p role="alert" className="mt-2 text-sm text-(--wm-warn)">
                {t("STUDIO.COMMON.CATALOG_UNAVAILABLE")}
              </p>
            )}
          </div>

          {validation.changes.length > 0 && (
            <div
              role="status"
              className="border border-(--wm-warn) px-4 py-3 text-sm"
            >
              <p className="text-foreground flex items-center gap-2 font-semibold">
                <Icon
                  name="triangle-alert"
                  className="size-4 shrink-0 text-(--wm-warn)"
                  aria-hidden
                />
                {t("STUDIO.CREATE.CHANGES_TITLE", {
                  model: model?.model_name ?? "",
                })}
              </p>
              <ul className="mt-2 space-y-1 text-(--wm-text-secondary)">
                {validation.changes.map((change) => (
                  <li key={change.field}>{printChange(change)}</li>
                ))}
              </ul>
              <button
                type="button"
                onClick={acceptChanges}
                className={cn("matrix-link mt-2 text-sm font-medium", FOCUS)}
              >
                {t("STUDIO.CREATE.DISMISS")}
              </button>
            </div>
          )}

          {choice(
            t("STUDIO.COMMON.MODE"),
            baseCapabilities(mediaType).modes,
            params.mode,
            (mode) => patch({ mode }),
            (mode) => t(MODE_LABEL[mode]),
            (mode) => caps.modes.includes(mode),
          )}

          <div>
            <label htmlFor={`${uid}-prompt`} className={LABEL}>
              {t("STUDIO.COMMON.PROMPT")}
            </label>
            <textarea
              id={`${uid}-prompt`}
              value={form.prompt}
              maxLength={STUDIO_PROMPT_MAX}
              rows={5}
              onChange={(event) => patch({ prompt: event.target.value })}
              placeholder={t(
                mediaType === "image"
                  ? "STUDIO.CREATE.PROMPT_PLACEHOLDER_IMAGE"
                  : "STUDIO.CREATE.PROMPT_PLACEHOLDER_VIDEO",
              )}
              className={cn(INPUT, FOCUS, "mt-2 w-full py-2.5 leading-relaxed")}
            />
          </div>

          {needsReference && (
            <div>
              <span className={LABEL}>{t("STUDIO.COMMON.REFERENCE")}</span>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                {reference && (
                  // eslint-disable-next-line @next/next/no-img-element -- local data-URL preview, next/image cannot optimize it
                  <img
                    src={reference.dataUrl}
                    alt={reference.name}
                    width={64}
                    height={64}
                    className="border-border size-16 border object-cover"
                  />
                )}
                <label
                  className={cn(
                    CTA_GHOST,
                    "cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-(--mx-accent)",
                  )}
                >
                  <Icon name="upload" className="size-4" aria-hidden />
                  {t("STUDIO.CREATE.REFERENCE_ADD")}
                  <input
                    type="file"
                    accept={REFERENCE_TYPES.join(",")}
                    className="sr-only"
                    onChange={(event) => {
                      onFile(event.target.files?.[0]);
                      event.target.value = "";
                    }}
                  />
                </label>
                {reference && (
                  <button
                    type="button"
                    onClick={() => setReference(null)}
                    className={cn("matrix-link text-sm", FOCUS)}
                  >
                    {t("STUDIO.CREATE.REFERENCE_REMOVE")}
                  </button>
                )}
              </div>
              <p className="text-muted-foreground mt-2 text-sm">
                {t("STUDIO.CREATE.REFERENCE_HINT")}
              </p>
            </div>
          )}

          <div className="grid gap-5 sm:grid-cols-2">
            {choice(
              t("STUDIO.COMMON.ASPECT"),
              caps.aspectRatios ?? [],
              params.aspectRatio,
              (aspectRatio) => patch({ aspectRatio }),
              (option) => option,
            )}
            {choice(
              t("STUDIO.COMMON.RESOLUTION"),
              caps.resolutions,
              params.resolution,
              (resolution) => patch({ resolution }),
              (option) => option,
            )}
            {choice(
              t("STUDIO.COMMON.DURATION"),
              caps.durations,
              params.durationSeconds,
              (durationSeconds) => patch({ durationSeconds }),
              (option) => `${option}s`,
            )}
          </div>

          <details className="group">
            <summary
              className={cn(
                "text-foreground flex cursor-pointer list-none items-center gap-2 text-sm font-medium [&::-webkit-details-marker]:hidden",
                FOCUS,
              )}
            >
              <Icon name="code" className="size-4" aria-hidden />
              {t("STUDIO.CREATE.JSON_PREVIEW")}
              <Icon
                name="chevron-down"
                className="text-muted-foreground size-4 transition-transform group-open:rotate-180"
                aria-hidden
              />
            </summary>
            <pre className="border-border bg-background mt-3 overflow-x-auto border p-3 font-mono text-sm leading-relaxed">
              <code>{JSON.stringify(requestBody, null, 2)}</code>
            </pre>
            <p className="text-muted-foreground mt-2 text-sm">
              {t("STUDIO.CREATE.REQUEST_NOTE")}
            </p>
          </details>

          <div className="border-border flex flex-wrap items-end justify-between gap-4 border-t pt-5">
            <div className="min-w-0" data-cost={cost?.kind ?? "loading"}>
              <p className="text-muted-foreground flex items-center gap-1.5 text-sm">
                <Icon name="dollar-sign" className="size-4" aria-hidden />
                {t("STUDIO.CREATE.COST_LABEL")}
              </p>
              <p className="text-foreground mt-1 font-mono text-xl font-semibold tabular-nums">
                {!cost
                  ? t(
                      catalog.status === "loading"
                        ? "STUDIO.COMMON.PRICE_LOADING"
                        : "STUDIO.COMMON.PRICE_UNKNOWN",
                    )
                  : cost.kind === "fixed" && cost.total !== null
                    ? t("STUDIO.CREATE.COST_TOTAL", {
                        total: formatPrice(cost.total),
                      })
                    : priceText(cost)}
              </p>
              <p className="mt-1 text-sm text-(--wm-text-secondary)">
                {cost?.kind === "fixed" && cost.total !== null
                  ? priceText(cost)
                  : cost?.kind === "fixed"
                    ? t("STUDIO.CREATE.COST_NOT_MULTIPLIED")
                    : cost?.kind === "tokens"
                      ? t("STUDIO.CREATE.COST_TOKENS_NOTE")
                      : null}
              </p>
              <p className="mt-2 flex items-center gap-1.5 text-sm text-(--wm-text-secondary)">
                <Icon
                  name="shield-check"
                  className="size-4 shrink-0 text-(--wm-ok)"
                  aria-hidden
                />
                {t("STUDIO.CREATE.SETTLE_NOTE")}
              </p>
            </div>
            <div className="flex flex-col items-stretch gap-2 sm:items-end">
              <button
                type="submit"
                disabled={submit.isPending}
                className={cn(CTA, "min-w-44 disabled:opacity-60")}
              >
                <Icon
                  name={signedIn ? "sparkles" : "log-in"}
                  className="size-4"
                  aria-hidden
                />
                {submit.isPending
                  ? t("STUDIO.CREATE.SUBMITTING")
                  : !signedIn
                    ? t("STUDIO.CREATE.SUBMIT_LOGIN")
                    : t(
                        mediaType === "image"
                          ? "STUDIO.CREATE.SUBMIT_IMAGE"
                          : "STUDIO.CREATE.SUBMIT_VIDEO",
                      )}
              </button>
              {!signedIn && (
                <p className="text-muted-foreground max-w-64 text-sm sm:text-right">
                  {t("STUDIO.CREATE.LOGIN_NOTE")}
                </p>
              )}
            </div>
          </div>
          {problem && (
            <p
              role="alert"
              className="flex items-center gap-2 text-sm text-(--wm-down)"
            >
              <Icon name="circle-alert" className="size-4" aria-hidden />
              {t(problem)}
            </p>
          )}
        </form>

        <section
          aria-labelledby={`${uid}-result`}
          aria-busy={submit.isPending}
          className="border-border bg-card border p-5 lg:col-span-5"
        >
          <h2
            id={`${uid}-result`}
            className="text-foreground text-base font-semibold"
          >
            {apiCard
              ? t(
                  mediaType === "video"
                    ? "STUDIO.CREATE.VIDEO_TITLE"
                    : "STUDIO.CREATE.API_CARD_TITLE",
                )
              : t("STUDIO.CREATE.RESULT_TITLE")}
          </h2>

          {apiCard && model ? (
            <div className="mt-4 space-y-4 text-sm">
              <p className="text-(--wm-text-secondary)">
                {t(
                  mediaType === "video"
                    ? "STUDIO.CREATE.VIDEO_NOT_ENABLED"
                    : "STUDIO.CREATE.IMAGE_NOT_ENABLED",
                )}
              </p>
              <SnippetTabs
                label={t("STUDIO.CREATE.JSON_PREVIEW")}
                tabs={studioApiSnippets({
                  mediaType,
                  model: model.model_name,
                  prompt,
                  aspectRatio: params.aspectRatio,
                  apiUrl: props.apiUrl,
                  siteOrigin: props.siteOrigin,
                  keyVar: props.keyVar,
                })}
              />
              {mediaType === "video" && (
                <>
                  <div>
                    <p className="text-foreground font-medium">
                      {t("STUDIO.CREATE.STATUS_LEGEND")}
                    </p>
                    <ol className="mt-2 flex flex-wrap items-center gap-1.5">
                      {TASK_STATES.map((state, index) => (
                        <li
                          key={state.label}
                          className="flex items-center gap-1.5"
                        >
                          {index > 0 &&
                            (index === TASK_STATES.length - 1 ? (
                              <span className="text-muted-foreground">/</span>
                            ) : (
                              <Icon
                                name="arrow-right"
                                className="text-muted-foreground size-3.5"
                                aria-hidden
                              />
                            ))}
                          <span className="border-border inline-flex h-7 items-center gap-1.5 border px-2 font-mono text-sm">
                            <Icon
                              name={state.icon}
                              className="size-3.5"
                              aria-hidden
                            />
                            {t(state.label)}
                          </span>
                        </li>
                      ))}
                    </ol>
                  </div>
                  <p className="flex items-start gap-2 text-(--wm-text-secondary)">
                    <Icon
                      name="download"
                      className="mt-0.5 size-4 shrink-0"
                      aria-hidden
                    />
                    {t("STUDIO.CREATE.VIDEO_RETENTION")}
                  </p>
                  <p className="text-muted-foreground">
                    {t("STUDIO.CREATE.VIDEO_FIELDS_NOTE")}
                  </p>
                </>
              )}
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                <Link href="/token" className="matrix-link font-medium">
                  {t("STUDIO.CREATE.GET_KEY")}
                </Link>
                <Link
                  href={modelHref(model.model_name, model.vendor)}
                  prefetch={false}
                  className="matrix-link font-medium"
                >
                  {t("STUDIO.COMMON.MODEL_PAGE")}
                </Link>
              </div>
            </div>
          ) : failure ? (
            <div role="alert" className="mt-4 space-y-2 text-sm">
              <p className="flex items-center gap-2 font-semibold text-(--wm-down)">
                <Icon name="circle-x" className="size-4" aria-hidden />
                {t("STUDIO.CREATE.ERROR_TITLE")}
              </p>
              <p className="text-foreground break-words">
                {t.has(failure as TranslationKey)
                  ? t(failure as TranslationKey)
                  : failure}
              </p>
              <p className="text-(--wm-text-secondary)">
                {t("STUDIO.CREATE.ERROR_HINT")}
              </p>
              <Link href="/billing" className="matrix-link font-medium">
                {t("STUDIO.CREATE.BILLING_LINK")}
              </Link>
            </div>
          ) : run && snapshot.data ? (
            <div className="mt-4 space-y-3 text-sm">
              <ul className="grid gap-3">
                {snapshot.data.images.map((image, index) => (
                  <li key={image.id}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- generated bytes from the local database, next/image cannot optimize them */}
                    <img
                      src={image.src}
                      alt={t("STUDIO.CREATE.RESULT_ALT", { n: index + 1 })}
                      width={image.width ?? undefined}
                      height={image.height ?? undefined}
                      className="border-border h-auto w-full border"
                    />
                  </li>
                ))}
              </ul>
              <p className="text-muted-foreground">
                {t("STUDIO.CREATE.RESULT_SAVED")}
              </p>
              <Link
                href={{
                  pathname: "/image/[id]",
                  params: { id: run.sessionId },
                }}
                className={cn(CTA_GHOST, "w-full")}
              >
                {t("STUDIO.CREATE.RESULT_OPEN")}
                <Icon name="arrow-right" className="size-4" aria-hidden />
              </Link>
            </div>
          ) : (
            <div className="border-border text-muted-foreground mt-4 flex aspect-video flex-col items-center justify-center gap-3 border border-dashed text-sm">
              <Icon
                name={submit.isPending ? "loader" : mediaType}
                className={cn("size-8", submit.isPending && "animate-spin")}
                aria-hidden
              />
              {t(
                submit.isPending
                  ? "STUDIO.CREATE.SUBMITTING"
                  : "STUDIO.CREATE.RESULT_EMPTY",
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
