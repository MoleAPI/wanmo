"use client";

import { ModelCard } from "@/components/elements/model/model-card";

import {
  ModelFilters,
  useMediaModelFilters,
} from "@/components/elements/model/model-filters";
import { ModelPicker } from "@/components/elements/model/model-selector";

import { Icon } from "@/components/ui/icon";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { useSubmitGenerationMutation } from "@/hooks/ai/image-hook";
import { rpc } from "@/lib/rpc";
import { fileToBase64, handleElysia } from "@/lib/utils/base";
import {
  readMediaReceipt,
  writeMediaReceipt,
} from "@/lib/studio/media-receipt";
import type { SnapshotView } from "@/lib/types";
import {
  sendStudioHandoff,
  useStudioHandoff,
  type StudioHandoff,
} from "@/lib/studio/handoff";
import { useImageModelsQuery } from "@/hooks/models/pricing-hook";
import { useHydrated } from "@/hooks/ui/use-hydrated";
import { getPathname, Link, useRouter } from "@/i18n/navigation";
import { AUTH_REDIRECT_QUERY } from "@/lib/config/constants";
import type { TranslationKey } from "@/lib/config/constants";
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
  studioVideoOptions,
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
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { SnippetTabs } from "./snippet-tabs";
import { useStudioCatalog, useStudioPriceText } from "./studio-shared";
import { MODE_LABEL } from "./studio-style";
import { MediaResult, type StudioMediaRun } from "./media-result";
import { TextBatch } from "./text-batch";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const CTA =
  "bg-primary text-primary-foreground inline-flex min-h-11 items-center justify-center gap-2 px-5 text-sm font-semibold hover:bg-primary/90";
const CTA_GHOST =
  "border-border inline-flex min-h-10 items-center justify-center gap-2 border px-4 text-sm font-semibold hover:bg-muted";

/*
 * /create, the one workspace behind the landing pages and the model page
 * panel. What it guarantees:
 * - nothing is submitted on load: a preset or a restored draft only fills
 *   the form, and a banner says so until the visitor dismisses it;
 * - a model switch never loses a value quietly: `validation.changes` is
 *   shown for as long as a value the visitor chose does not fit the model;
 * - the cost beside the button is the live catalog price, or words;
 * - image and video results use the same actions and preserve their input.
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

function ReturnToChat({ convId, id }: { convId?: string; id: string }) {
  const router = useRouter();
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    const query = { handoff: id };
    router.push(
      convId
        ? { pathname: "/chat/[convId]", params: { convId }, query }
        : { pathname: "/chat", query },
    );
  }, [convId, id, router]);
  return null;
}

export function StudioWorkspace(props: {
  locale: StudioLocale;
  preset: StudioPreset;
  initialTab?: StudioHandoff["kind"];
  handoffId?: string | null;
  embedded?: boolean;
  sourceConvId?: string;
  onReturnToChat?: (output: StudioHandoff) => void;
  /** Server-resolved, so the samples match the host being served (#418). */
  apiUrl: string;
  siteOrigin: string;
  keyVar: string;
}) {
  const t = useTranslations();
  const uid = useId();
  const promptInput = useRef<HTMLTextAreaElement>(null);
  const routeLocale = useLocale();
  const hydrated = useHydrated();
  const auth = useAuthQuery();
  // Gate on hydrated, or the first client render mismatches the guest HTML.
  const signedIn = hydrated && !!auth.data;
  const catalog = useStudioCatalog();
  const imageModels = useImageModelsQuery();
  const submit = useSubmitGenerationMutation();
  const priceText = useStudioPriceText();
  const handoff = useStudioHandoff("studio", props.handoffId ?? null);
  const [navigation, setNavigation] = useState<{
    convId?: string;
    id: string;
  } | null>(null);
  const [tab, setTab] = useState(props.initialTab);
  const [visitedText, setVisitedText] = useState(props.initialTab === "text");
  const [busy, setBusy] = useState(false);
  const textPreset = useMemo<StudioHandoff | null>(
    () =>
      props.initialTab === "text" && props.preset.kind === "model"
        ? { kind: "text", model: props.preset.modelId, prompt: "" }
        : null,
    [props.initialTab, props.preset],
  );
  const Heading = props.embedded ? "h2" : "h1";

  const returnToChat = (output: StudioHandoff) => {
    const data = {
      ...output,
      sourceConvId: output.sourceConvId ?? sourceConvId,
      sourceMessageId: output.sourceMessageId ?? handoff?.sourceMessageId,
    };
    if (props.onReturnToChat) return props.onReturnToChat(data);
    setNavigation({
      convId: data.sourceConvId,
      id: sendStudioHandoff("chat", data, true),
    });
  };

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
  type Runs = Partial<Record<StudioMediaType, StudioMediaRun | null>>;
  const scope = auth.data?.id
    ? JSON.stringify([
        auth.data.id,
        props.embedded ? "chat" : "create",
        props.embedded
          ? (props.sourceConvId ?? null)
          : (props.handoffId ?? null),
      ])
    : null;
  const [tracked, setTracked] = useState<{ scope: string | null; runs: Runs }>({
    scope: null,
    runs: {},
  });
  useEffect(() => {
    const restored: Runs = {};
    if (scope)
      for (const kind of ["image", "video"] as const) {
        const receipt = readMediaReceipt(kind, scope);
        if (receipt)
          restored[kind] = {
            input: { kind, prompt: "", sourceConvId: receipt.sourceConvId },
            ...(kind === "image"
              ? { snapshotId: receipt.id }
              : { taskId: receipt.id }),
          };
      }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- only read the current account's tab-local task pointers after hydration.
    setTracked({ scope, runs: restored });
  }, [scope]);
  const runs = tracked.scope === scope ? tracked.runs : {};
  const sourceConvId =
    props.sourceConvId ??
    handoff?.sourceConvId ??
    runs.video?.input.sourceConvId ??
    runs.image?.input.sourceConvId;
  useEffect(() => {
    if (!handoff) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("tab") === handoff.kind) return;
    url.searchParams.set("tab", handoff.kind);
    window.history.replaceState(window.history.state, "", url);
  }, [handoff]);
  const [applied, setApplied] = useState<StudioHandoff | null>(null);
  if (handoff && applied !== handoff) {
    setApplied(handoff);
    setTab(handoff.kind);
    if (handoff.kind === "text") setVisitedText(true);
    else {
      const incoming = handoff.assets?.find((asset) =>
        asset.mime.startsWith("image/"),
      );
      const kind = handoff.kind;
      setForm((current) => ({
        ...current,
        prompt: handoff.prompt,
        mediaType: kind,
        modelId: handoff.model ?? null,
        mode: incoming
          ? kind === "image"
            ? "image-to-image"
            : "image-to-video"
          : current.mediaType === kind
            ? current.mode
            : null,
        templateId: current.mediaType === kind ? current.templateId : null,
      }));
      setReference(
        incoming ? { name: incoming.mime, dataUrl: incoming.url } : null,
      );
    }
    setApiCard(false);
    setProblem(null);
    setFailure(null);
  }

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
    (tab === "image" || tab === "video" ? tab : form.mediaType) ??
    (requested && studioMediaType(requested)) ??
    "image";
  const run = runs[mediaType];
  const setRun = (value: StudioMediaRun | null) => {
    const id = value?.snapshotId ?? value?.taskId;
    if (scope && id)
      writeMediaReceipt(mediaType, {
        scope,
        id,
        sourceConvId: value?.input.sourceConvId,
      });
    setTracked((current) =>
      current.scope === scope
        ? { ...current, runs: { ...current.runs, [mediaType]: value } }
        : current,
    );
  };
  const activeTab = tab ?? mediaType;
  const listed = selectStudioModels(catalog.models, mediaType);
  const modelFilter = useMediaModelFilters(listed, mediaType);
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

  const switchKind = (next: StudioHandoff["kind"]) => {
    if (next === activeTab) return;
    setTab(next);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", next);
    url.searchParams.delete("template");
    url.searchParams.delete("model");
    url.searchParams.delete("v");
    window.history.replaceState(window.history.state, "", url);
    if (next === "text") {
      setVisitedText(true);
      return;
    }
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
    const query = new URLSearchParams(back.split("?")[1]);
    query.set("tab", mediaType);
    if (handoff)
      query.set(
        "handoff",
        sendStudioHandoff(
          "studio",
          {
            ...handoff,
            kind: mediaType,
            prompt: form.prompt,
            model: model?.model_name,
          },
          true,
        ),
      );
    window.location.assign(
      getPathname({
        locale: routeLocale,
        href: {
          pathname: "/login",
          query: { [AUTH_REDIRECT_QUERY]: `/create?${query}` },
        },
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
    if (mediaType === "image" && !runsHere) return setApiCard(true);
    const input = {
      kind: mediaType,
      prompt,
      model: model.model_name,
      sourceConvId,
      sourceMessageId: handoff?.sourceMessageId,
    };
    const generate = async (previousSession?: string) => {
      setBusy(true);
      setRun(null);
      setFailure(null);
      try {
        let image = needsReference ? reference?.dataUrl : undefined;
        // Browser-local attachment URLs cannot be dereferenced by the gateway.
        if (image && !image.startsWith("data:")) {
          const response = await fetch(image);
          if (!response.ok)
            throw new Error(t("STUDIO.CREATE.REFERENCE_INVALID"));
          const blob = await response.blob();
          if (
            !REFERENCE_TYPES.includes(blob.type) ||
            blob.size > REFERENCE_MAX_BYTES
          )
            throw new Error(t("STUDIO.CREATE.REFERENCE_INVALID"));
          image = `data:${blob.type};base64,${await fileToBase64(new File([blob], "reference"))}`;
        }
        if (mediaType === "video") {
          const task = handleElysia(
            await rpc.api.ai.chat["trigger-op"].imgtask.post({
              model: model.model_name,
              prompt,
              image,
              ...studioVideoOptions(
                params.aspectRatio,
                params.resolution,
                params.durationSeconds,
              ),
            }),
          );
          setRun({ input, taskId: task.taskId, regenerate: generate });
        } else {
          const size =
            params.aspectRatio && params.aspectRatio in IMAGE_SIZES
              ? IMAGE_SIZES[params.aspectRatio as keyof typeof IMAGE_SIZES]
              : undefined;
          const result = await submit.mutateAsync({
            sessionId: previousSession,
            regenerate: !!previousSession,
            model: model.model_name,
            mode: needsReference ? "edit" : "txt2img",
            prompt,
            params: { ...size, n: 1 },
            visibility: "private",
            references: image
              ? [
                  {
                    url: image,
                    name: reference?.name.slice(0, 200) ?? "reference",
                  },
                ]
              : undefined,
          });
          setRun({
            input,
            snapshotId: result.snapshotId,
            regenerate: () => generate(result.sessionId),
          });
        }
      } catch (error) {
        setFailure(extractErrorDetail(error).message);
      } finally {
        setBusy(false);
      }
    };
    void generate();
  };

  const replaySnapshot = async (snapshot: SnapshotView) => {
    if (!signedIn || busy || !run) return;
    setBusy(true);
    setFailure(null);
    try {
      const result = await submit.mutateAsync({
        regenerate: true,
        sessionId: snapshot.sessionId,
        prompt: snapshot.prompt,
        model: snapshot.model,
        mode: snapshot.references?.length ? "edit" : "txt2img",
        params: snapshot.params ?? undefined,
        references: snapshot.references ?? undefined,
        visibility: "private",
      });
      setRun({
        input: { ...run.input, prompt: snapshot.prompt, model: snapshot.model },
        snapshotId: result.snapshotId,
      });
    } catch (error) {
      setFailure(extractErrorDetail(error).message);
    } finally {
      setBusy(false);
    }
  };

  const requestBody = studioRequestBody({
    mediaType,
    model: model?.model_name ?? form.modelId ?? "",
    prompt: prompt || "…",
    aspectRatio: params.aspectRatio,
    resolution: params.resolution,
    durationSeconds: params.durationSeconds,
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
              title={
                !enabled(option)
                  ? t("STUDIO.CREATE.MODE_ALTERNATIVE", {
                      model:
                        listed.find((candidate) =>
                          studioCapabilities(candidate)?.modes.includes(
                            option as StudioMode,
                          ),
                        )?.model_name ?? t("STUDIO.CREATE.MODEL_PLACEHOLDER"),
                    })
                  : undefined
              }
              onClick={() => onPick(option)}
              className={cn(
                "h-10 min-w-12 border px-3 font-mono text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                FOCUS,
                option === value
                  ? "text-foreground border-primary bg-primary/10"
                  : "border-border hover:text-foreground text-muted-foreground",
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
    <div
      className={cn(
        "@container min-w-0",
        props.embedded
          ? "p-3"
          : "mx-auto max-w-[1200px] px-5 pt-24 pb-10 sm:pt-28 lg:px-10",
      )}
    >
      {navigation && <ReturnToChat {...navigation} />}
      {!props.embedded && sourceConvId && (
        <Link
          className="text-muted-foreground hover:text-foreground mb-2 inline-flex min-h-10 items-center gap-1.5 text-sm"
          href={
            sourceConvId
              ? {
                  pathname: "/chat/[convId]",
                  params: { convId: sourceConvId },
                }
              : "/chat"
          }
        >
          <Icon name="arrow-left" className="size-4" aria-hidden />
          {t("RP.BACK_TO_CHAT")}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Heading className="font-display text-foreground text-3xl font-bold tracking-tight">
            {t("STUDIO.CREATE.H1")}
          </Heading>
          <p className="text-muted-foreground mt-2 text-sm">
            {t("STUDIO.CREATE.LEAD")}
          </p>
        </div>
        <div
          role="group"
          aria-label={t("STUDIO.CREATE.H1")}
          className="border-border flex max-w-full border"
        >
          {(props.embedded
            ? (["image", "video", "text"] as const)
            : (["image", "video"] as const)
          ).map((kind) => (
            <button
              key={kind}
              type="button"
              aria-pressed={kind === activeTab}
              onClick={() => switchKind(kind)}
              className={cn(
                "inline-flex min-h-11 min-w-0 items-center gap-1.5 px-2.5 text-sm font-semibold transition-colors @md:px-4",
                FOCUS,
                kind === activeTab
                  ? "bg-primary text-primary-foreground"
                  : "hover:text-foreground text-muted-foreground",
              )}
            >
              <Icon
                name={kind === "text" ? "file-text" : kind}
                className="size-4 shrink-0"
                aria-hidden
              />
              {t(
                kind === "image"
                  ? "STUDIO.COMMON.TAB_IMAGE"
                  : kind === "video"
                    ? "STUDIO.COMMON.TAB_VIDEO"
                    : "MODELS.MODALITY.TEXT",
              )}
            </button>
          ))}
        </div>
      </div>

      {activeTab !== "text" && bannerText && (
        <div
          role="status"
          className="text-foreground border-primary bg-primary/10 mt-6 flex items-center gap-3 border px-4 py-3 text-sm font-medium"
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

      {visitedText && (
        <div hidden={activeTab !== "text"} className="mt-6">
          <TextBatch
            handoff={handoff?.kind === "text" ? handoff : textPreset}
            onReturnToChat={returnToChat}
          />
        </div>
      )}
      <div
        className={
          activeTab === "text" ? "hidden" : "mt-6 grid gap-4 @4xl:grid-cols-12"
        }
      >
        <form
          onSubmit={onSubmit}
          noValidate
          className="border-border bg-card min-w-0 space-y-5 border p-5 @4xl:col-span-7"
        >
          <div>
            <label htmlFor={`${uid}-model`} className={LABEL}>
              {t("STUDIO.COMMON.MODEL")}
            </label>
            <ModelFilters
              models={listed}
              kind={mediaType}
              filter={modelFilter}
            />
            <ModelPicker
              value={model?.model_name ?? form.modelId}
              onChange={(modelId) => patch({ modelId })}
              models={modelFilter.models}
              group={null}
              onGroupChange={() => {}}
            />
            {model && (
              <div className="mt-2">
                <ModelCard model={model} picker />
              </div>
            )}
            {missingModel && (
              <p
                role="alert"
                className="text-destructive mt-2 flex items-start gap-2 text-sm"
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
              <p role="alert" className="text-destructive mt-2 text-sm">
                {t("STUDIO.COMMON.CATALOG_UNAVAILABLE")}
              </p>
            )}
          </div>

          {validation.changes.length > 0 && (
            <div
              role="status"
              className="border-destructive border px-4 py-3 text-sm"
            >
              <p className="text-foreground flex items-center gap-2 font-semibold">
                <Icon
                  name="triangle-alert"
                  className="text-destructive size-4 shrink-0"
                  aria-hidden
                />
                {t("STUDIO.CREATE.CHANGES_TITLE", {
                  model: model?.model_name ?? "",
                })}
              </p>
              <ul className="text-muted-foreground mt-2 space-y-1">
                {validation.changes.map((change) => (
                  <li key={change.field}>{printChange(change)}</li>
                ))}
              </ul>
              <button
                type="button"
                onClick={acceptChanges}
                className={cn(
                  "mt-2 text-sm font-medium underline-offset-4 hover:underline",
                  FOCUS,
                )}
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
              ref={promptInput}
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

          {activeTab === "video" &&
            handoff?.kind === "video" &&
            handoff.assets
              ?.filter((asset) => asset.mime.startsWith("video/"))
              .map((asset, index) => (
                <figure key={index}>
                  <figcaption className={LABEL}>
                    {t("STUDIO.COMMON.REFERENCE")}
                  </figcaption>
                  <video
                    src={asset.url}
                    controls
                    playsInline
                    preload="metadata"
                    className="mt-2 max-h-48 max-w-full"
                  />
                </figure>
              ))}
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
                    "focus-within:outline-ring cursor-pointer focus-within:outline-2 focus-within:outline-offset-2",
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
                    className={cn(
                      "text-sm underline-offset-4 hover:underline",
                      FOCUS,
                    )}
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

          <div className="grid gap-5 @md:grid-cols-2">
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
              <p className="text-muted-foreground mt-1 text-sm">
                {cost?.kind === "fixed" && cost.total !== null
                  ? priceText(cost)
                  : cost?.kind === "fixed"
                    ? t("STUDIO.CREATE.COST_NOT_MULTIPLIED")
                    : cost?.kind === "tokens"
                      ? t("STUDIO.CREATE.COST_TOKENS_NOTE")
                      : null}
              </p>
              <p className="text-muted-foreground mt-2 flex items-center gap-1.5 text-sm">
                <Icon
                  name="shield-check"
                  className="text-primary size-4 shrink-0"
                  aria-hidden
                />
                {t("STUDIO.CREATE.SETTLE_NOTE")}
              </p>
            </div>
            <div className="flex flex-col items-stretch gap-2 @md:items-end">
              <button
                type="submit"
                disabled={busy}
                className={cn(CTA, "min-w-44 disabled:opacity-60")}
              >
                <Icon
                  name={signedIn ? "sparkles" : "log-in"}
                  className="size-4"
                  aria-hidden
                />
                {busy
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
                <p className="text-muted-foreground max-w-64 text-sm @md:text-right">
                  {t("STUDIO.CREATE.LOGIN_NOTE")}
                </p>
              )}
            </div>
          </div>
          {problem && (
            <p
              role="alert"
              className="text-destructive flex items-center gap-2 text-sm"
            >
              <Icon name="circle-alert" className="size-4" aria-hidden />
              {t(problem)}
            </p>
          )}
        </form>

        <section
          aria-labelledby={`${uid}-result`}
          aria-busy={busy}
          className="border-border bg-card min-w-0 border p-5 @4xl:col-span-5"
        >
          <h2
            id={`${uid}-result`}
            className="text-foreground text-base font-semibold"
          >
            {apiCard
              ? t("STUDIO.CREATE.API_CARD_TITLE")
              : t("STUDIO.CREATE.RESULT_TITLE")}
          </h2>

          {apiCard && model ? (
            <div className="mt-4 space-y-4 text-sm">
              <p className="text-muted-foreground">
                {t("STUDIO.CREATE.IMAGE_NOT_ENABLED")}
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

              <div className="flex flex-wrap gap-x-5 gap-y-2">
                <Link
                  href="/token"
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {t("STUDIO.CREATE.GET_KEY")}
                </Link>
                <Link
                  href={modelHref(model.model_name, model.vendor)}
                  prefetch={false}
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {t("STUDIO.COMMON.MODEL_PAGE")}
                </Link>
              </div>
            </div>
          ) : failure ? (
            <div role="alert" className="mt-4 space-y-2 text-sm">
              <p className="text-destructive flex items-center gap-2 font-semibold">
                <Icon name="circle-x" className="size-4" aria-hidden />
                {t("STUDIO.CREATE.ERROR_TITLE")}
              </p>
              <p className="text-foreground break-words">
                {t.has(failure as TranslationKey)
                  ? t(failure as TranslationKey)
                  : failure}
              </p>
              <p className="text-muted-foreground">
                {t("STUDIO.CREATE.ERROR_HINT")}
              </p>
              <Link
                href="/billing"
                className="font-medium underline-offset-4 hover:underline"
              >
                {t("STUDIO.CREATE.BILLING_LINK")}
              </Link>
            </div>
          ) : run ? (
            <MediaResult
              run={run}
              disabled={busy}
              onReturnToChat={returnToChat}
              onReplaySnapshot={replaySnapshot}
              onReviewPrompt={() => {
                if (!prompt) setProblem("STUDIO.CREATE.NEEDS_PROMPT");
                promptInput.current?.focus();
              }}
            />
          ) : (
            <div className="border-border text-muted-foreground mt-4 flex aspect-video flex-col items-center justify-center gap-3 border border-dashed text-sm">
              <Icon
                name={busy ? "loader" : mediaType}
                className={cn("size-8", busy && "animate-spin")}
                aria-hidden
              />
              {t(
                busy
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
