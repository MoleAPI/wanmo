"use client";
import { StudioLightbox, type StudioPreview } from "./studio-lightbox";
import { StudioSize } from "./studio-size";
import { StudioMask } from "./studio-mask";
import {
  normalizePixels,
  ratioPixels,
  providerCapabilities,
  type SizeConfig,
} from "@/lib/studio/provider-capabilities";

import { useSetAtom } from "jotai";
import { studioSplitAtom } from "@/store/chat-store";
import { BrandLockup } from "@/components/elements/brand/brand";
import { ModelSelector } from "@/components/elements/model/model-selector";
import {
  addFavorite,
  readFavorites,
  removeFavorite,
  writeFavorites,
  FAVORITE_PROMPT_MAX,
  type StudioFavorite,
} from "@/lib/studio/favorites";
import { toast } from "sonner";
import { PromptTools } from "./prompt-tools";
import { DemoGallery } from "./demo-gallery";
import { StudioHistory } from "./studio-history";

import { Icon } from "@/components/ui/icon";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { useSubmitGenerationMutation } from "@/hooks/ai/image-hook";
import { rpc } from "@/lib/rpc";
import { fileToBase64, handleElysia } from "@/lib/utils/base";
import {
  clearStudioHistory,
  readStudioHistory,
  saveStudioHistory,
  reuseStudioHistory,
  type StudioHistoryEntry,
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
  resolveDemoMediaUrl,
  demosFor,
  type StudioDemo,
  type StudioLocale,
  type StudioMediaType,
  type StudioMode,
} from "@/lib/studio/demo-manifest";
import { studioApiSnippets } from "@/lib/studio/snippets";
import {
  baseCapabilities,
  clearStudioDraft,
  estimateStudioCost,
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
  authSlot?: React.ReactNode;
  sourceConvId?: string;
  onReturnToChat?: (output: StudioHandoff) => void;
  /** Server-resolved, so the samples match the host being served (#418). */
  apiUrl: string;
  siteOrigin: string;
  keyVar: string;
}) {
  const t = useTranslations();
  const router = useRouter();
  const setSplit = useSetAtom(studioSplitAtom);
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
  const handoff = useStudioHandoff(
    "studio",
    props.handoffId ??
      (props.embedded && hydrated
        ? new URLSearchParams(window.location.search).get("handoff")
        : null),
  );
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
  const [selectedSample, setSelectedSample] = useState<string | null>(() =>
    props.preset.kind === "template"
      ? (() => {
          const demo = resolveStudioTemplate(props.preset.templateId)?.demo;
          return demo ? resolveDemoMediaUrl(demo).posterWebp : null;
        })()
      : null,
  );
  const [references, setReferences] = useState<Reference[]>([]);
  const reference = references[0] ?? null;
  const [maskUrl, setMaskUrl] = useState<string | undefined>();
  const setReference = (value: Reference | null) => {
    setReferences(value ? [value] : []);
    setMaskUrl(undefined);
  };
  const [sizeConfig, setSizeConfig] = useState<SizeConfig>({
    mode: "ratio",
    width: 1024,
    height: 1024,
  });
  const [count, setCount] = useState(1);
  const [advanced, setAdvanced] = useState<{
    quality?: string;
    background?: string;
    outputFormat?: string;
  }>({});
  type BatchSlot = { run?: StudioMediaRun; error?: string };
  const [preview, setPreview] = useState<StudioPreview | null>(null);
  const [outputGroups, setOutputGroups] = useState<
    Record<string, { url: string; mime: string }[]>
  >({});
  const [batchState, setBatchState] = useState<{
    scope: string | null;
    kind: StudioMediaType;
    slots: BatchSlot[];
  } | null>(null);
  const [problem, setProblem] = useState<TranslationKey | null>(null);
  const [apiCard, setApiCard] = useState(false);
  const [canvas, setCanvas] = useState<"inspiration" | "results" | "history">(
    "inspiration",
  );
  const [hasGenerated, setHasGenerated] = useState(false);
  const [favorites, setFavorites] = useState<StudioFavorite[]>([]);
  const [history, setHistory] = useState<StudioHistoryEntry[]>([]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only local history after hydration.
    setHistory(readStudioHistory());
    // eslint-disable-next-line react-hooks/set-state-in-effect -- local prompts are read only after hydration.
    setFavorites(readFavorites());
  }, []);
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
  if (run && !hasGenerated) {
    setHasGenerated(true);
    setCanvas("results");
  }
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
  const needsReference =
    params.mode.startsWith("image-to-") || params.mode === "image-edit";
  const generationCount = Math.min(count, mediaType === "video" ? 2 : 4);
  const provider = model
    ? providerCapabilities(model, mediaType === "video")
    : null;
  const imageSize =
    sizeConfig.mode === "auto"
      ? undefined
      : sizeConfig.mode === "custom" && model
        ? normalizePixels(sizeConfig.width, sizeConfig.height, model)
        : ratioPixels(params.aspectRatio, params.resolution);
  const batchSlots =
    batchState?.scope === scope && batchState.kind === mediaType
      ? batchState.slots
      : run
        ? [{ run }]
        : [];
  const cost =
    catalog.status === "ready"
      ? estimateStudioCost(model, {
          count: generationCount,
          durationSeconds: params.durationSeconds,
          resolution: params.resolution,
        })
      : null;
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

  const saveFavorite = (
    text: string,
    title = text.slice(0, 80),
    kind = mediaType,
    id = crypto.randomUUID(),
  ) => {
    if (!text.trim()) return;
    if (text.length > FAVORITE_PROMPT_MAX)
      return toast.error(t("STUDIO.LIBRARY.TOO_LONG"));
    const next = addFavorite(favorites, {
      id,
      title,
      prompt: text,
      mediaType: kind,
      // eslint-disable-next-line react-hooks/purity -- Only called by explicit save button handlers.
      createdAt: Date.now(),
    });
    if (!writeFavorites(next.entries))
      return toast.error(t("STUDIO.LIBRARY.STORAGE_ERROR"));
    setFavorites(next.entries);
    toast.success(
      t(next.evicted ? "STUDIO.LIBRARY.LIMIT" : "STUDIO.LIBRARY.SAVED"),
    );
  };
  const deleteFavorite = (id: string) => {
    if (!window.confirm(t("STUDIO.LIBRARY.DELETE_CONFIRM"))) return;
    const next = removeFavorite(favorites, id);
    if (!writeFavorites(next))
      return toast.error(t("STUDIO.LIBRARY.STORAGE_ERROR"));
    setFavorites(next);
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
    setCanvas(runs[next] ? "results" : "inspiration");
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

  const onFiles = async (files: File[]) => {
    if (!files.length) return;
    const limit = caps.referenceImages;
    if (
      !limit ||
      files.length + references.length > limit ||
      files.some(
        (file) =>
          !REFERENCE_TYPES.includes(file.type) ||
          file.size > REFERENCE_MAX_BYTES,
      )
    ) {
      setProblem("STUDIO.CREATE.REFERENCE_INVALID");
      return;
    }
    try {
      const added = await Promise.all(
        files.map(async (file) => ({
          name: file.name,
          dataUrl: `data:${file.type};base64,${await fileToBase64(file)}`,
        })),
      );
      setReferences((current) => [...current, ...added].slice(0, limit));
      setMaskUrl(undefined);
      patch({
        mode:
          params.mode === "image-edit"
            ? "image-edit"
            : mediaType === "image"
              ? "image-to-image"
              : "image-to-video",
      });
    } catch {
      setProblem("STUDIO.CREATE.REFERENCE_INVALID");
    }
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
    setCanvas("results");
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
    const historyInput = {
      draft: draft(),
      hasReference: !!reference,
      // eslint-disable-next-line react-hooks/purity -- explicit submit handler, never called during render.
      createdAt: Date.now(),
    };
    const generate = async () => {
      setBusy(true);
      setHasGenerated(true);
      setRun(null);
      setOutputGroups({});
      setFailure(null);
      setBatchState({
        scope,
        kind: mediaType,
        slots: Array.from({ length: generationCount }, () => ({})),
      });
      const update = (index: number, slot: BatchSlot) =>
        setBatchState((current) =>
          current?.scope === scope && current.kind === mediaType
            ? {
                ...current,
                slots: current.slots.map((item, i) =>
                  i === index ? slot : item,
                ),
              }
            : current,
        );
      try {
        const images = needsReference
          ? await Promise.all(
              references.slice(0, caps.referenceImages).map(async (ref) => {
                if (ref.dataUrl.startsWith("data:"))
                  return { url: ref.dataUrl, name: ref.name.slice(0, 200) };
                const response = await fetch(ref.dataUrl);
                if (!response.ok)
                  throw new Error(t("STUDIO.CREATE.REFERENCE_INVALID"));
                const blob = await response.blob();
                if (
                  !REFERENCE_TYPES.includes(blob.type) ||
                  blob.size > REFERENCE_MAX_BYTES
                )
                  throw new Error(t("STUDIO.CREATE.REFERENCE_INVALID"));
                return {
                  url: `data:${blob.type};base64,${await fileToBase64(new File([blob], "reference"))}`,
                  name: ref.name.slice(0, 200),
                };
              }),
            )
          : [];
        await Promise.all(
          Array.from({ length: generationCount }, async (_, index) => {
            try {
              let completed: StudioMediaRun;
              if (mediaType === "video") {
                const task = handleElysia(
                  await rpc.api.ai.image["video-submit"].post({
                    model: model.model_name,
                    prompt,
                    references: images.map((ref) => ref.url),
                    ...studioVideoOptions(
                      sizeConfig.mode === "auto" ? null : params.aspectRatio,
                      sizeConfig.mode === "auto" ? null : params.resolution,
                      params.durationSeconds,
                    ),
                  }),
                );
                completed = {
                  input,
                  parameters: {
                    aspectRatio: params.aspectRatio,
                    resolution: params.resolution,
                    durationSeconds: params.durationSeconds,
                  },
                  taskId: task.taskId,
                  regenerate: generate,
                  history: { ...historyInput, createdAt: Date.now() },
                };
              } else {
                const result = await submit.mutateAsync({
                  model: model.model_name,
                  mode: needsReference ? "edit" : "txt2img",
                  prompt,
                  params: {
                    ...imageSize,
                    n: 1,
                    ...(params.mode === "image-edit" &&
                    provider?.image.supportsMaskImage
                      ? { maskUrl }
                      : {}),
                    ...(provider?.image.qualityChoices?.includes(
                      advanced.quality ?? "",
                    )
                      ? { quality: advanced.quality }
                      : {}),
                    ...(provider?.image.backgroundChoices?.includes(
                      advanced.background ?? "",
                    )
                      ? { background: advanced.background }
                      : {}),
                    ...(provider?.image.outputFormatChoices?.includes(
                      advanced.outputFormat ?? "",
                    )
                      ? { outputFormat: advanced.outputFormat }
                      : {}),
                  },
                  visibility: "private",
                  references: images,
                });
                completed = {
                  input,
                  parameters: {
                    ...imageSize,
                    aspectRatio: params.aspectRatio,
                    resolution: params.resolution,
                    ...advanced,
                  },
                  snapshotId: result.snapshotId,
                  regenerate: generate,
                  history: { ...historyInput, createdAt: Date.now() },
                };
              }
              update(index, { run: completed });
              if (index === 0) setRun(completed);
            } catch (error) {
              update(index, { error: extractErrorDetail(error).message });
            }
          }),
        );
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
        history: {
          draft: { ...draft(), prompt: snapshot.prompt, model: snapshot.model },
          hasReference: !!snapshot.references?.length,
          // eslint-disable-next-line react-hooks/purity -- explicit replay handler after a submitted request.
          createdAt: Date.now(),
        },
        snapshotId: result.snapshotId,
      });
    } catch (error) {
      setFailure(extractErrorDetail(error).message);
    } finally {
      setBusy(false);
    }
  };

  const apiReference =
    needsReference && reference
      ? reference.dataUrl.startsWith("data:") ||
        reference.dataUrl.startsWith("blob:")
        ? "https://example.com/reference.png"
        : new URL(reference.dataUrl, props.siteOrigin).href
      : null;
  const requestBody = studioRequestBody({
    mediaType,
    model: model?.model_name ?? form.modelId ?? "",
    prompt,
    aspectRatio: params.aspectRatio,
    resolution: params.resolution,
    durationSeconds: params.durationSeconds,
    reference: apiReference,
  });
  const videoModel = selectStudioModels(catalog.models, "video").find((entry) =>
    studioCapabilities(entry)?.modes.includes("image-to-video"),
  );
  const animate = videoModel
    ? (url: string) => {
        switchKind("video");
        patch({
          mediaType: "video",
          modelId: videoModel.model_name,
          mode: "image-to-video",
          resolution: null,
          templateId: null,
        });
        setReference({ name: t("STUDIO.COMMON.REFERENCE"), dataUrl: url });
        toast.success(t("STUDIO.WORKSPACE.APPLIED"));
      }
    : undefined;
  const editModel =
    (caps.referenceImages
      ? model
      : selectStudioModels(catalog.models, "image").find(
          (entry) => (studioCapabilities(entry)?.referenceImages ?? 0) > 0,
        )) ?? null;
  const editOutput = editModel
    ? (url: string) => {
        const nextCaps = studioCapabilities(editModel)!;
        if (
          !references.some((ref) => ref.dataUrl === url) &&
          references.length >= nextCaps.referenceImages
        ) {
          setProblem("STUDIO.CREATE.REFERENCE_INVALID");
          return;
        }
        setReferences((current) =>
          current.some((ref) => ref.dataUrl === url)
            ? current
            : [
                ...current,
                { name: t("STUDIO.COMMON.REFERENCE"), dataUrl: url },
              ],
        );
        setMaskUrl(undefined);
        patch({
          modelId: editModel.model_name,
          mode: nextCaps.modes.includes("image-edit")
            ? "image-edit"
            : "image-to-image",
        });
      }
    : undefined;
  const applyDemo = (demo: StudioDemo) => {
    setReference(null);
    setSelectedSample(resolveDemoMediaUrl(demo).posterWebp);
    patch(
      initialForm(
        { kind: "template", templateId: demo.id, stale: false },
        props.locale,
      ),
    );
    setTab(demo.mediaType);
    setBanner(null);
    toast.success(t("STUDIO.WORKSPACE.APPLIED"));
  };
  const reuse = (entry: StudioHistoryEntry) => {
    const { model: modelId, ...saved } = reuseStudioHistory(entry);
    setReference(null);
    setTab(saved.mediaType);
    patch({ ...saved, modelId });
    setBanner(null);
    toast.success(t("STUDIO.WORKSPACE.APPLIED"));
  };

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
      data-studio-page={props.embedded ? undefined : true}
      className={cn(
        "@container min-w-0",
        props.embedded
          ? "flex min-h-0 flex-col p-3"
          : "flex h-svh flex-col overflow-hidden px-3 sm:px-5",
      )}
    >
      {navigation && <ReturnToChat {...navigation} />}
      <StudioLightbox
        preview={preview?.scope === scope ? preview : null}
        onChange={setPreview}
      />
      <header className="flex h-13 shrink-0 items-center justify-between gap-2 border-b">
        {!props.embedded && (
          <div className="flex shrink-0 items-center gap-3">
            <Link href="/" aria-label="Wanmo">
              <BrandLockup
                size={22}
                wordmarkClassName="hidden sm:inline-flex"
              />
            </Link>
            <Heading className="text-foreground text-base font-semibold sm:text-lg">
              {t("STUDIO.CREATE.H1")}
            </Heading>
          </div>
        )}
        <div className="flex min-w-0 flex-1 items-center justify-center gap-2">
          <div
            role="group"
            aria-label={t("STUDIO.CREATE.H1")}
            className="border-border flex max-w-full border"
          >
            {!props.embedded && (
              <Link
                href={
                  sourceConvId
                    ? {
                        pathname: "/chat/[convId]",
                        params: { convId: sourceConvId },
                      }
                    : "/chat"
                }
                className={cn(
                  "inline-flex min-h-9 shrink-0 items-center px-2 text-sm font-semibold whitespace-nowrap @md:px-4",
                  FOCUS,
                )}
              >
                {t("NAV.CHAT")}
              </Link>
            )}
            {(["image", "video", "text"] as const).map((kind) => (
              <button
                key={kind}
                type="button"
                aria-pressed={kind === activeTab}
                onClick={() => switchKind(kind)}
                className={cn(
                  "inline-flex min-h-9 shrink-0 items-center gap-1.5 px-2 text-sm font-semibold whitespace-nowrap transition-colors @md:px-4",
                  FOCUS,
                  kind === activeTab
                    ? "bg-primary text-primary-foreground"
                    : "hover:text-foreground text-muted-foreground",
                )}
              >
                <Icon
                  name={kind === "text" ? "file-text" : kind}
                  className="hidden size-4 shrink-0 sm:block"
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
        {!props.embedded && (
          <div className="flex shrink-0 items-center gap-1 [&_a]:text-xs! max-lg:[&_a]:hidden">
            <button
              type="button"
              className={cn(
                "hidden min-h-9 items-center gap-1.5 px-3 text-sm xl:inline-flex",
                FOCUS,
              )}
              onClick={() => {
                setSplit("open");
                const id = sendStudioHandoff(
                  "studio",
                  {
                    kind: activeTab,
                    prompt: form.prompt,
                    model: model?.model_name,
                    sourceConvId,
                  },
                  true,
                );
                router.push(
                  sourceConvId
                    ? {
                        pathname: "/chat/[convId]",
                        params: { convId: sourceConvId },
                        query: { handoff: id },
                      }
                    : { pathname: "/chat", query: { handoff: id } },
                );
              }}
            >
              <Icon name="columns-2" className="size-4" aria-hidden />
              {t("CHAT.STUDIO.SPLIT")}
            </button>
            {props.authSlot}
          </div>
        )}
      </header>
      {activeTab !== "text" && bannerText && (
        <div
          role="status"
          className="text-foreground border-primary bg-primary/10 my-2 flex items-center gap-3 border px-4 py-3 text-sm font-medium"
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
        <div
          hidden={activeTab !== "text"}
          className="min-h-0 flex-1 overflow-y-auto py-3"
        >
          <TextBatch
            handoff={handoff?.kind === "text" ? handoff : textPreset}
            onReturnToChat={returnToChat}
            apiUrl={props.apiUrl}
            siteOrigin={props.siteOrigin}
            keyVar={props.keyVar}
          />
        </div>
      )}
      <div
        className={
          activeTab === "text"
            ? "hidden"
            : "grid min-h-0 flex-1 gap-3 overflow-y-auto py-3 @4xl:grid-cols-[400px_minmax(0,1fr)] @4xl:overflow-hidden"
        }
      >
        <form
          onSubmit={onSubmit}
          onPaste={(event) => {
            const files = Array.from(event.clipboardData.files).filter((file) =>
              file.type.startsWith("image/"),
            );
            if (files.length) {
              event.preventDefault();
              void onFiles(files);
            }
          }}
          noValidate
          className="border-border bg-card flex max-h-[calc(100svh-12rem)] min-h-96 min-w-0 flex-col border @4xl:h-full @4xl:max-h-none"
        >
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
            <div>
              <span id={`${uid}-model-label`} className={LABEL}>
                {t("STUDIO.COMMON.MODEL")}
              </span>
              <div
                className="mt-2"
                role="group"
                aria-labelledby={`${uid}-model-label`}
                data-studio-model={model?.model_name ?? form.modelId ?? ""}
              >
                <ModelSelector
                  models={listed}
                  value={model?.model_name ?? form.modelId}
                  onChange={(modelId) => patch({ modelId })}
                  group={null}
                  onGroupChange={() => {}}
                />
              </div>
              {model && (
                <p className="text-muted-foreground mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span>{t(MODE_LABEL[params.mode])}</span>
                  <Link
                    href={modelHref(model.model_name, model.vendor)}
                    prefetch={false}
                    className="hover:text-foreground underline-offset-4 hover:underline"
                  >
                    {t("STUDIO.COMMON.MODEL_PAGE")}
                  </Link>
                </p>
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

            {choice(
              t("STUDIO.COMMON.MODE"),
              caps.modes,
              params.mode,
              (mode) => patch({ mode }),
              (option) => t(MODE_LABEL[option]),
            )}
            {validation.changes.length > 0 && (
              <div
                role="status"
                className="border-border bg-muted/50 text-foreground border px-4 py-3 text-sm"
              >
                <p className="text-foreground flex items-center gap-2 font-semibold">
                  <Icon name="info" className="size-4 shrink-0" aria-hidden />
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

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor={`${uid}-prompt`} className={LABEL}>
                  {t("STUDIO.COMMON.PROMPT")}
                </label>
                <div className="flex flex-wrap gap-3 text-xs">
                  <button
                    type="button"
                    className={cn("min-h-8 hover:underline", FOCUS)}
                    disabled={!prompt}
                    onClick={() => saveFavorite(prompt)}
                  >
                    {t("STUDIO.LIBRARY.SAVE")}
                  </button>
                  <button
                    type="button"
                    className={cn("min-h-8 hover:underline", FOCUS)}
                    onClick={() => {
                      const examples = demosFor(mediaType);
                      const example =
                        examples[Math.floor(Math.random() * examples.length)];
                      if (example) {
                        patch({ prompt: example.prompt[props.locale] });
                        toast.success(t("STUDIO.WORKSPACE.APPLIED"));
                      }
                    }}
                  >
                    {t("STUDIO.WORKSPACE.RANDOM")}
                  </button>
                  <button
                    type="button"
                    className={cn("min-h-8 hover:underline", FOCUS)}
                    onClick={() => patch({ prompt: "" })}
                  >
                    {t("STUDIO.WORKSPACE.CLEAR")}
                  </button>
                </div>
              </div>
              <textarea
                ref={promptInput}
                id={`${uid}-prompt`}
                value={form.prompt}
                maxLength={STUDIO_PROMPT_MAX}
                rows={2}
                onChange={(event) => patch({ prompt: event.target.value })}
                placeholder={t(
                  mediaType === "image"
                    ? "STUDIO.CREATE.PROMPT_PLACEHOLDER_IMAGE"
                    : "STUDIO.CREATE.PROMPT_PLACEHOLDER_VIDEO",
                )}
                className={cn(
                  INPUT,
                  FOCUS,
                  "mt-2 w-full py-2.5 leading-relaxed",
                )}
              />
              <PromptTools
                key={mediaType}
                prompt={form.prompt}
                mediaType={mediaType}
                signedIn={signedIn}
                references={
                  references.length
                    ? references.map((ref) => ref.dataUrl)
                    : selectedSample
                      ? [selectedSample]
                      : []
                }
                models={catalog.models}
                onPrompt={(prompt) => patch({ prompt })}
                onLogin={goToLogin}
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
            {caps.modes.some((mode) => mode.startsWith("image-to-")) && (
              <div>
                <span className={LABEL}>{t("STUDIO.COMMON.REFERENCE")}</span>
                <div
                  className="border-border mt-2 flex flex-wrap items-center gap-2 border border-dashed p-2"
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    void onFiles(Array.from(event.dataTransfer.files));
                  }}
                >
                  <div
                    className={cn(
                      "grid grid-cols-[repeat(2,3rem)] gap-2",
                      !references.length && "hidden",
                    )}
                  >
                    {references.map((ref, index) => (
                      <div className="relative" key={`${index}-${ref.name}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element -- browser-local reference preview. */}
                        <img
                          src={ref.dataUrl}
                          alt={ref.name}
                          width={64}
                          height={64}
                          className="aspect-square w-full border object-cover"
                        />
                        <button
                          type="button"
                          aria-label={t("STUDIO.CREATE.REFERENCE_REMOVE")}
                          className="bg-background absolute top-0 right-0 flex size-7 items-center justify-center text-sm"
                          onClick={() => {
                            setReferences((current) =>
                              current.filter((_, i) => i !== index),
                            );
                            setMaskUrl(undefined);
                          }}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                  <label
                    className={cn(
                      CTA_GHOST,
                      "focus-within:outline-ring min-h-8 cursor-pointer px-2 text-xs focus-within:outline-2 focus-within:outline-offset-2",
                    )}
                  >
                    <Icon name="upload" className="size-4" aria-hidden />
                    {t("STUDIO.CREATE.REFERENCE_ADD")}
                    <input
                      type="file"
                      multiple
                      accept={REFERENCE_TYPES.join(",")}
                      className="sr-only"
                      onChange={(event) => {
                        void onFiles(Array.from(event.target.files ?? []));
                        event.target.value = "";
                      }}
                    />
                  </label>
                  {reference && (
                    <button
                      type="button"
                      onClick={() => {
                        setReference(null);
                        patch({
                          mode:
                            mediaType === "image"
                              ? "text-to-image"
                              : "text-to-video",
                        });
                      }}
                      className={cn(
                        "text-sm underline-offset-4 hover:underline",
                        FOCUS,
                      )}
                    >
                      {t("STUDIO.CREATE.REFERENCE_REMOVE")}
                    </button>
                  )}
                </div>
                <p className="text-muted-foreground mt-2 text-xs">
                  {t("STUDIO.CREATE.REFERENCE_HINT")} · {references.length}/
                  {caps.referenceImages}
                </p>
              </div>
            )}

            {params.mode === "image-edit" &&
              reference &&
              provider?.image.supportsMaskImage && (
                <StudioMask
                  key={reference.dataUrl}
                  url={reference.dataUrl}
                  onChange={setMaskUrl}
                />
              )}
            <StudioSize
              model={model}
              caps={caps}
              value={sizeConfig}
              onChange={setSizeConfig}
              aspect={params.aspectRatio}
              resolution={params.resolution}
              duration={params.durationSeconds}
              onParams={patch}
            />
            {choice(
              t("STUDIO.V2.COUNT"),
              mediaType === "image" ? [1, 2, 4] : [1, 2],
              generationCount,
              setCount,
              String,
            )}
            {mediaType === "image" &&
              provider &&
              [
                provider.image.qualityChoices,
                provider.image.backgroundChoices,
                provider.image.outputFormatChoices,
              ].some((options) => options?.length) && (
                <details className="text-sm">
                  <summary className="cursor-pointer py-2">
                    {t("STUDIO.V2.ADVANCED")}
                  </summary>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {(["quality", "background", "outputFormat"] as const).map(
                      (key) => {
                        const options =
                          key === "quality"
                            ? provider.image.qualityChoices
                            : key === "background"
                              ? provider.image.backgroundChoices
                              : provider.image.outputFormatChoices;
                        return options?.length ? (
                          <label className="grid gap-1 text-xs" key={key}>
                            {t(
                              key === "quality"
                                ? "STUDIO.V2.QUALITY"
                                : key === "background"
                                  ? "THEME.TOKEN.BACKGROUND"
                                  : "STUDIO.V2.FORMAT",
                            )}
                            <select
                              className={cn(INPUT, "h-9")}
                              value={advanced[key] ?? ""}
                              onChange={(event) =>
                                setAdvanced((current) => ({
                                  ...current,
                                  [key]: event.target.value || undefined,
                                }))
                              }
                            >
                              <option value="">{t("STUDIO.V2.AUTO")}</option>
                              {options.map((option) => (
                                <option key={option} value={option}>
                                  {option === "auto"
                                    ? t("STUDIO.V2.AUTO")
                                    : option === "low"
                                      ? t("STUDIO.V2.LOW")
                                      : option === "medium"
                                        ? t("STUDIO.V2.MEDIUM")
                                        : option === "high"
                                          ? t("STUDIO.V2.HIGH")
                                          : option === "transparent"
                                            ? t("STUDIO.V2.TRANSPARENT")
                                            : option === "opaque"
                                              ? t("STUDIO.V2.OPAQUE")
                                              : option}
                                </option>
                              ))}
                            </select>
                          </label>
                        ) : null;
                      },
                    )}
                  </div>
                </details>
              )}

            {problem && (
              <p role="alert" className="text-destructive text-sm">
                {t(problem)}
              </p>
            )}
          </div>
          <div className="border-border bg-card sticky bottom-0 z-10 shrink-0 space-y-2 border-t p-3 max-[391px]:flex max-[391px]:items-center max-[391px]:justify-between max-[391px]:gap-2 max-[391px]:space-y-0 max-[391px]:p-2">
            <div className="min-w-0" data-cost={cost?.kind ?? "loading"}>
              <p className="text-muted-foreground hidden items-center gap-1.5 text-xs">
                <Icon name="dollar-sign" className="size-4" aria-hidden />
                {t("STUDIO.CREATE.COST_LABEL")}
              </p>
              <p className="text-foreground mt-1 text-sm font-semibold tabular-nums max-[391px]:mt-0 max-[391px]:whitespace-nowrap">
                {!cost ? (
                  t(
                    catalog.status === "loading"
                      ? "STUDIO.COMMON.PRICE_LOADING"
                      : "STUDIO.COMMON.PRICE_UNKNOWN",
                  )
                ) : cost.kind === "fixed" && cost.total !== null ? (
                  t("STUDIO.CREATE.COST_TOTAL", {
                    total: formatPrice(cost.total),
                  })
                ) : cost.kind === "tokens" ? (
                  <>
                    <span className="max-[391px]:hidden">
                      {priceText(cost)}
                    </span>
                    <span
                      className="hidden max-[391px]:inline"
                      title={priceText(cost)}
                    >
                      {formatPrice(cost.input)}/{formatPrice(cost.output)} · 1M
                      × {generationCount}
                    </span>
                  </>
                ) : (
                  priceText(cost)
                )}
              </p>
              <p className="text-muted-foreground mt-1 text-xs max-[391px]:hidden">
                {cost?.kind === "fixed" && cost.total !== null
                  ? `${priceText(cost)} × ${generationCount}${cost.unit === "second" ? ` × ${params.durationSeconds}s` : ""}`
                  : cost?.kind === "fixed"
                    ? t("STUDIO.CREATE.COST_NOT_MULTIPLIED")
                    : cost?.kind === "tokens"
                      ? `${t("STUDIO.CREATE.COST_TOKENS_NOTE")} × ${generationCount}`
                      : null}
              </p>
              <p className="text-muted-foreground mt-1 flex items-center gap-1.5 text-xs max-[391px]:hidden">
                <Icon
                  name="shield-check"
                  className="text-primary size-4 shrink-0"
                  aria-hidden
                />
                {t("STUDIO.CREATE.SETTLE_NOTE")}
              </p>
            </div>
            <div className="flex flex-col items-stretch gap-2 max-[391px]:shrink-0">
              <button
                type="submit"
                disabled={busy}
                className={cn(CTA, "w-full disabled:opacity-60")}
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
                {!busy && cost?.kind === "fixed" && cost.total !== null && (
                  <span className="max-[391px]:hidden">
                    {" "}
                    ·{" "}
                    {t("STUDIO.CREATE.COST_TOTAL", {
                      total: formatPrice(cost.total),
                    })}
                  </span>
                )}
              </button>
              {!signedIn && (
                <p className="text-muted-foreground hidden text-xs">
                  {t("STUDIO.CREATE.LOGIN_NOTE")}
                </p>
              )}
            </div>
          </div>
        </form>

        <section
          aria-labelledby={`${uid}-result`}
          aria-busy={busy}
          className="border-border bg-card @container/canvas min-h-0 min-w-0 border p-3 @4xl:overflow-y-auto"
        >
          <div className="border-border mb-4 flex flex-wrap items-center justify-between gap-2 border-b pb-2">
            <div
              className="flex flex-wrap gap-1"
              role="group"
              aria-label={t("STUDIO.CREATE.RESULT_TITLE")}
              id={`${uid}-result`}
            >
              {(
                (hasGenerated || run
                  ? ["results", "inspiration", "history"]
                  : ["inspiration", "results", "history"]) as (
                  "results" | "inspiration" | "history"
                )[]
              ).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={canvas === value}
                  onClick={() => {
                    setCanvas(value);
                    setApiCard(false);
                  }}
                  className={cn(
                    "min-h-10 px-3 text-sm font-medium",
                    FOCUS,
                    canvas === value && !apiCard
                      ? "bg-muted text-foreground"
                      : "text-muted-foreground",
                  )}
                >
                  {t(
                    value === "inspiration"
                      ? "STUDIO.WORKSPACE.INSPIRATION"
                      : value === "history"
                        ? "STUDIO.WORKSPACE.HISTORY"
                        : "STUDIO.CREATE.RESULT_TITLE",
                  )}
                </button>
              ))}
            </div>
            <div
              className="flex items-center gap-1"
              role="group"
              aria-label={t("STUDIO.WORKSPACE.API")}
            >
              <button
                type="button"
                aria-pressed={!apiCard}
                className={cn(
                  "min-h-10 px-3 text-sm",
                  FOCUS,
                  !apiCard && "bg-muted",
                )}
                onClick={() => setApiCard(false)}
              >
                {t("STUDIO.WORKSPACE.PREVIEW")}
              </button>
              <button
                type="button"
                aria-pressed={apiCard}
                className={cn(
                  "min-h-10 px-3 text-sm",
                  FOCUS,
                  apiCard && "bg-muted",
                )}
                onClick={() => setApiCard(true)}
              >
                {t("STUDIO.WORKSPACE.API")}
              </button>
            </div>
          </div>

          {apiCard && model ? (
            <div className="mt-4 space-y-4 text-sm">
              <SnippetTabs
                label={t("STUDIO.CREATE.JSON_PREVIEW")}
                tabs={[
                  {
                    id: "json",
                    label: "JSON",
                    code: JSON.stringify(requestBody, null, 2),
                  },
                  ...studioApiSnippets({
                    mediaType,
                    model: model.model_name,
                    prompt,
                    aspectRatio: params.aspectRatio,
                    resolution: params.resolution,
                    durationSeconds: params.durationSeconds,
                    reference: apiReference,
                    apiUrl: props.apiUrl,
                    siteOrigin: props.siteOrigin,
                    keyVar: props.keyVar,
                  }),
                ]}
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
          ) : canvas === "inspiration" ? (
            <DemoGallery
              mediaType={mediaType}
              locale={props.locale}
              workspace
              favorites={favorites}
              onFavorite={(demo) =>
                saveFavorite(
                  demo.prompt[props.locale],
                  demo.title[props.locale],
                  demo.mediaType,
                  demo.id,
                )
              }
              onDeleteFavorite={deleteFavorite}
              onPrompt={(text) => {
                patch({ prompt: text });
                promptInput.current?.focus();
              }}
              onRecreate={applyDemo}
              onAnimate={animate}
            />
          ) : canvas === "history" ? (
            <StudioHistory
              entries={history}
              onReuse={reuse}
              onClear={() => setHistory(clearStudioHistory())}
              onAnimate={animate}
            />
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
          ) : batchSlots.length ? null : (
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
          {!!batchSlots.length && (
            <div
              hidden={apiCard || canvas !== "results" || !!failure}
              className="grid grid-cols-1 gap-3 @lg/canvas:grid-cols-2 @5xl/canvas:grid-cols-3"
            >
              {batchSlots.map((slot, index) =>
                slot.run ? (
                  <div key={slot.run.snapshotId ?? slot.run.taskId}>
                    <MediaResult
                      run={slot.run}
                      disabled={busy}
                      onReturnToChat={returnToChat}
                      onReplaySnapshot={replaySnapshot}
                      onReuse={() => {
                        const saved = slot.run?.parameters;
                        if (
                          saved &&
                          typeof saved.width === "number" &&
                          typeof saved.height === "number"
                        )
                          setSizeConfig({
                            mode: "custom",
                            width: saved.width,
                            height: saved.height,
                          });
                        if (saved)
                          setAdvanced({
                            quality:
                              typeof saved.quality === "string"
                                ? saved.quality
                                : undefined,
                            background:
                              typeof saved.background === "string"
                                ? saved.background
                                : undefined,
                            outputFormat:
                              typeof saved.outputFormat === "string"
                                ? saved.outputFormat
                                : undefined,
                          });
                        if (slot.run?.history)
                          reuse({
                            id: "current",
                            ...slot.run.history,
                            outputs: [],
                          });
                      }}
                      onAnimate={animate}
                      onEdit={editOutput ?? undefined}
                      onPreview={(asset, details) => {
                        const assets = batchSlots.flatMap(
                          (item) =>
                            outputGroups[
                              item.run?.snapshotId ?? item.run?.taskId ?? ""
                            ] ?? [],
                        );
                        const index = assets.findIndex(
                          (item) => item.url === asset.url,
                        );
                        setPreview({
                          scope,
                          assets: index >= 0 ? assets : [asset],
                          index: Math.max(0, index),
                          ...details,
                        });
                      }}
                      onOutputs={(outputs) => {
                        const id = slot.run?.snapshotId ?? slot.run?.taskId;
                        if (id)
                          setOutputGroups((current) => ({
                            ...current,
                            [id]: outputs,
                          }));
                        if (id && slot.run?.history) {
                          setCanvas("results");
                          setHistory(
                            saveStudioHistory({
                              id,
                              ...slot.run.history,
                              outputs,
                            }),
                          );
                        }
                      }}
                      onReviewPrompt={() => {
                        if (!prompt) setProblem("STUDIO.CREATE.NEEDS_PROMPT");
                        promptInput.current?.focus();
                      }}
                    />
                  </div>
                ) : (
                  <div
                    key={index}
                    role={slot.error ? "alert" : "status"}
                    className={cn(
                      "flex aspect-square items-center justify-center border p-4 text-sm",
                      slot.error
                        ? "text-destructive"
                        : "bg-muted animate-pulse",
                    )}
                  >
                    {slot.error ?? t("STUDIO.CREATE.SUBMITTING")}
                  </div>
                ),
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
