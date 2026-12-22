"use client";

import { errorCategory, onVisible } from "@/lib/analytics";
import { CopyButton } from "@/components/elements/code/copy-button";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { SeoModel } from "../seo/model-seo";
import {
  buildTestRequest,
  DEFAULT_PROMPTS,
  fetchTestImage,
  MAX_MEDIA_BYTES,
  parseTestResponse,
  scrub,
  testTarget,
  type ParsedTestResponse,
} from "./inline-api-request";

type Props = {
  model: SeoModel;
  tab: string;
  apiKey: string;
  secrets?: string[];
};
type Result = ParsedTestResponse & {
  status: number;
  elapsed: number;
};

export function InlineApiTest(props: Props) {
  const identity = `${props.tab}:${props.model.model_name}`;
  const [scope, setScope] = useState({
    apiKey: props.apiKey,
    identity,
    revision: 0,
    secrets: [props.apiKey],
  });
  if (scope.apiKey !== props.apiKey || scope.identity !== identity)
    setScope({
      apiKey: props.apiKey,
      identity,
      revision: scope.revision + 1,
      secrets: [...new Set([...scope.secrets, props.apiKey])],
    });
  return (
    <TestDrawer
      key={scope.revision}
      {...props}
      secrets={[...scope.secrets, ...(props.secrets ?? [])]}
    />
  );
}

function TestDrawer(props: Props & { secrets: string[] }) {
  const t = useTranslations("MODEL_API_TEST");
  const id = useId();
  const target = testTarget(props.model, props.tab);
  const kind = target?.kind ?? "chat";
  const [prompt, setPrompt] = useState(DEFAULT_PROMPTS[kind]);
  const [file, setFile] = useState<File>();
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<
    "NETWORK" | "CANCELLED" | "TIMEOUT" | "INVALID" | null
  >(null);
  const [result, setResult] = useState<Result>();
  const [mediaUrl, setMediaUrl] = useState<string>();
  const active = useRef<AbortController | null>(null);
  const objectUrl = useRef<string | undefined>(undefined);
  const secrets = props.secrets;

  const clearMedia = useCallback(() => {
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = undefined;
  }, []);

  useEffect(() => {
    return () => {
      active.current?.abort();
      active.current = null;
      clearMedia();
    };
  }, [clearMedia]);

  function cancel() {
    active.current?.abort();
    active.current = null;
    clearMedia();
    setMediaUrl(undefined);
    setResult(undefined);
    setRunning(false);
    setError("CANCELLED");
  }

  const handleRun = useCallback(async () => {
    if (
      active.current ||
      !target ||
      !props.apiKey ||
      props.model.online === false
    )
      return;
    clearMedia();
    setMediaUrl(undefined);
    setResult(undefined);
    setError(null);
    let request;
    try {
      request = buildTestRequest({ ...props, prompt, file });
    } catch {
      setError("INVALID");
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    setRunning(true);
    const start = performance.now();
    const timer = setTimeout(() => {
      if (active.current !== controller) return;
      controller.abort();
      active.current = null;
      setRunning(false);
      setError("TIMEOUT");
    }, request.timeout);
    controller.signal.addEventListener("abort", () => clearTimeout(timer), {
      once: true,
    });
    const isCurrent = () => active.current === controller;
    try {
      const response = await fetch(request.url, {
        ...request.init,
        signal: controller.signal,
      });
      const parsed = await parseTestResponse(
        response,
        kind,
        secrets,
        controller.signal,
      );
      if (
        isCurrent() &&
        !controller.signal.aborted &&
        parsed.imageUrl &&
        !parsed.media
      )
        parsed.media = await fetchTestImage(
          parsed.imageUrl,
          secrets,
          controller.signal,
        );
      delete parsed.imageUrl;
      if (!isCurrent() || controller.signal.aborted) return;
      if (parsed.media) {
        objectUrl.current = URL.createObjectURL(parsed.media);
        setMediaUrl(objectUrl.current);
      }
      setResult({
        ...parsed,
        status: response.status,
        elapsed: Math.round(performance.now() - start),
      });
    } catch {
      if (isCurrent()) setError("NETWORK");
    } finally {
      clearTimeout(timer);
      if (isCurrent()) {
        active.current = null;
        setRunning(false);
      }
    }
  }, [target, props, prompt, file, kind, secrets, clearMedia]);

  const visible = result;
  const safe = (value: string) => scrub(value, secrets);
  const successful = visible && visible.status >= 200 && visible.status < 300;
  const statusError =
    visible && !successful
      ? ((
          {
            401: "UNAUTHORIZED",
            402: "PAYMENT",
            429: "RATE_LIMIT",
            503: "UNAVAILABLE",
          } as const
        )[visible.status as 401] ?? "HTTP_ERROR")
      : null;

  return (
    <section
      id={id}
      aria-label={t("TITLE")}
      className="border-border bg-card min-w-0 space-y-3 border p-3 text-sm"
    >
      <p className="text-muted-foreground text-xs">{t("PAID")}</p>
      {kind === "video" && (
        <p className="text-muted-foreground text-xs">
          {t("VIDEO_NOTE")}{" "}
          <Link
            href="/create"
            className="focus-visible:ring-ring underline focus-visible:ring-2"
          >
            {t("STUDIO")}
          </Link>
        </p>
      )}
      {kind === "image" && (
        <p className="text-muted-foreground text-xs">{t("IMAGE_NOTE")}</p>
      )}
      <label className="block space-y-1">
        <span>{t(kind === "transcription" ? "FILE" : "INPUT")}</span>
        {kind === "transcription" ? (
          <input
            type="file"
            accept="audio/*"
            disabled={running}
            onChange={(e) => {
              const next = e.target.files?.[0];
              setFile(next && next.size <= MAX_MEDIA_BYTES ? next : undefined);
              setError(next && next.size > MAX_MEDIA_BYTES ? "INVALID" : null);
            }}
            className="focus-visible:ring-ring block w-full max-w-full min-w-0 text-xs focus-visible:ring-2"
          />
        ) : (
          <input
            value={safe(prompt)}
            maxLength={2000}
            disabled={running}
            onChange={(e) => setPrompt(safe(e.target.value))}
            className="border-input bg-background focus-visible:ring-ring block w-full min-w-0 border px-2 py-1.5 focus-visible:ring-2"
          />
        )}
      </label>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <code className="min-w-0 font-mono text-xs wrap-anywhere">
          POST {target?.path}
        </code>
        <div className="ml-auto flex gap-2">
          {running ? (
            <Button size="sm" variant="outline" onClick={cancel}>
              {t("CANCEL")}
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={handleRun}
              disabled={
                !target ||
                !props.apiKey ||
                (kind === "transcription" ? !file : !prompt.trim())
              }
            >
              {t("RUN")}
            </Button>
          )}
        </div>
      </div>
      <div role="status" aria-live="polite" className="min-w-0 space-y-2">
        {running && <p>{t("RUNNING")}</p>}
        {error && (
          <p
            ref={
              error === "NETWORK" || error === "TIMEOUT"
                ? onVisible("request_error_shown", {
                    surface: "api_test",
                    category: "other",
                  })
                : undefined
            }
            className="text-(--wm-down)"
          >
            {t(error)}
          </p>
        )}
        {visible && (
          <>
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
              <span
                className={
                  successful
                    ? "bg-(--wm-ok-bg) px-1.5 py-0.5 text-(--wm-ok)"
                    : "bg-(--wm-down-bg) px-1.5 py-0.5 text-(--wm-down)"
                }
              >
                {visible.status}
                {successful ? " OK" : ""}
              </span>
              <span>{visible.elapsed} ms</span>
              <CopyButton text={safe(visible.raw)} label={t("COPY")} />
            </div>
            {statusError && (
              <p
                ref={onVisible("request_error_shown", {
                  surface: "api_test",
                  category: errorCategory({
                    status: visible.status,
                    message: "",
                  }),
                })}
                className="text-(--wm-down)"
              >
                {t(statusError)}
              </p>
            )}
            {visible.text && (
              <p className="wrap-anywhere whitespace-pre-wrap">
                {safe(visible.text)}
              </p>
            )}
            {visible.vectors !== undefined && (
              <p>
                {t("VECTORS", {
                  count: visible.vectors,
                  dimensions: visible.dimensions ?? 0,
                })}
              </p>
            )}
            {(visible.inputTokens !== undefined ||
              visible.outputTokens !== undefined) && (
              <p>
                {t("TOKENS", {
                  input: visible.inputTokens ?? 0,
                  output: visible.outputTokens ?? 0,
                })}
              </p>
            )}
            {kind === "speech" && mediaUrl && (
              <div>
                <audio
                  controls
                  preload="none"
                  src={mediaUrl}
                  className="w-full max-w-full"
                  aria-label={t("AUDIO")}
                />
                <p>{t("BYTES", { count: visible.media?.size ?? 0 })}</p>
              </div>
            )}
            {kind === "image" &&
              mediaUrl /* Native img keeps user media out of the site image proxy. */ && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={mediaUrl}
                  referrerPolicy="no-referrer"
                  alt={t("IMAGE")}
                  className="max-h-64 max-w-full object-contain"
                />
              )}
            <details>
              <summary className="focus-visible:ring-ring cursor-pointer focus-visible:ring-2">
                {t("RAW")}
              </summary>
              <pre className="bg-muted mt-2 max-h-72 max-w-full overflow-auto p-2 text-xs wrap-anywhere whitespace-pre-wrap">
                {safe(visible.raw)}
              </pre>
            </details>
          </>
        )}
      </div>
    </section>
  );
}
