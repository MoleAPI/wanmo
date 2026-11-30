"use client";

import {
  ParamPills,
  useStudioPriceText,
} from "@/components/pages/navbar/studio/studio-shared";
import {
  CTA,
  FOCUS,
  MODE_LABEL,
} from "@/components/pages/navbar/studio/studio-style";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import type { TranslationKey } from "@/lib/config/constants";
import {
  buildSafeStudioHref,
  type StudioMediaType,
  type StudioMode,
} from "@/lib/studio/demo-manifest";
import {
  studioApiPath,
  studioRequestBody,
  writeStudioDraft,
  type StudioCostEstimate,
  type StudioParams,
} from "@/lib/studio/studio-params";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { useState } from "react";

const EXAMPLES: Record<StudioMediaType, readonly TranslationKey[]> = {
  image: [
    "STUDIO.QUICK_PANEL.EXAMPLE_IMAGE_1",
    "STUDIO.QUICK_PANEL.EXAMPLE_IMAGE_2",
  ],
  video: [
    "STUDIO.QUICK_PANEL.EXAMPLE_VIDEO_1",
    "STUDIO.QUICK_PANEL.EXAMPLE_VIDEO_2",
  ],
};

const ROW = "flex flex-wrap items-center gap-x-3 gap-y-1.5";
const TERM = "text-muted-foreground w-28 shrink-0 text-sm";

/**
 * Quick Generate on an image or video model page: what the model takes, its
 * default settings, the request it expects and its live unit price, with one
 * link into /create for this model. It is a preview only. Nothing is sent
 * from this page, and the same workspace does the run, so there is no second
 * place a generation can start from.
 */
export function ModelQuickGeneratePanel(props: {
  modelName: string;
  mediaType: StudioMediaType;
  /** From the catalog row, via studioCapabilities. */
  modes: readonly StudioMode[];
  defaults: StudioParams;
  pills: readonly string[];
  /** From the page's own catalog read, via estimateStudioCost. */
  price: StudioCostEstimate;
}) {
  const t = useTranslations();
  const priceText = useStudioPriceText();
  const [view, setView] = useState<"form" | "json">("form");
  const [example, setExample] = useState(0);
  const examples = EXAMPLES[props.mediaType];
  const prompt = t(examples[example]);
  const body = studioRequestBody({
    mediaType: props.mediaType,
    model: props.modelName,
    prompt,
    aspectRatio: props.defaults.aspectRatio,
  });

  const toggle = (
    id: "form" | "json",
    label: string,
    icon: "list" | "code",
  ) => (
    <button
      type="button"
      aria-pressed={view === id}
      onClick={() => setView(id)}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 px-3 text-sm font-medium transition-colors",
        FOCUS,
        view === id
          ? "bg-primary text-primary-foreground"
          : "hover:text-foreground text-(--wm-text-secondary)",
      )}
    >
      <Icon name={icon} className="size-4" aria-hidden />
      {label}
    </button>
  );

  return (
    <section
      id="quick-generate"
      aria-labelledby="quick-generate-title"
      className="border-border bg-card mt-8 scroll-mt-24 border p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="quick-generate-title"
          className="text-foreground flex items-center gap-2 text-lg font-semibold"
        >
          <Icon
            name="sparkles"
            className="size-5 text-(--mx-ink)"
            aria-hidden
          />
          {t("STUDIO.QUICK_PANEL.TITLE")}
        </h2>
        <div
          role="group"
          aria-label={t("STUDIO.QUICK_PANEL.VIEW_LABEL")}
          className="border-border flex border"
        >
          {toggle("form", t("STUDIO.QUICK_PANEL.FORM"), "list")}
          {toggle("json", t("STUDIO.QUICK_PANEL.JSON"), "code")}
        </div>
      </div>

      {view === "form" ? (
        <dl className="mt-4 space-y-3">
          <div className={ROW}>
            <dt className={TERM}>{t("STUDIO.QUICK_PANEL.MODES")}</dt>
            <dd className="flex flex-wrap gap-1.5">
              <ParamPills
                pills={props.modes.map((mode) => t(MODE_LABEL[mode]))}
              />
            </dd>
          </div>
          {props.pills.length > 0 && (
            <div className={ROW}>
              <dt className={TERM}>{t("STUDIO.QUICK_PANEL.DEFAULTS")}</dt>
              <dd className="flex flex-wrap gap-1.5">
                <ParamPills pills={props.pills} />
              </dd>
            </div>
          )}
          <div className={ROW}>
            <dt className={TERM}>{t("STUDIO.QUICK_PANEL.PRICE")}</dt>
            <dd
              className={cn(
                "font-mono text-sm tabular-nums",
                props.price.kind === "unknown"
                  ? "text-muted-foreground"
                  : "text-foreground font-semibold",
              )}
            >
              {priceText(props.price)}
            </dd>
          </div>
        </dl>
      ) : (
        <div className="mt-4">
          <p className="text-muted-foreground font-mono text-sm">
            POST {studioApiPath(props.mediaType)}
          </p>
          <pre className="border-border bg-background mt-2 overflow-x-auto border p-3 font-mono text-sm leading-relaxed">
            <code>{JSON.stringify(body, null, 2)}</code>
          </pre>
        </div>
      )}

      <div
        role="group"
        aria-label={t("STUDIO.QUICK_PANEL.EXAMPLES")}
        className="mt-4 flex flex-wrap gap-2"
      >
        {examples.map((key, index) => (
          <button
            key={key}
            type="button"
            aria-pressed={index === example}
            onClick={() => setExample(index)}
            className={cn(
              "min-h-9 max-w-full border px-3 py-1.5 text-left text-sm transition-colors",
              FOCUS,
              index === example
                ? "text-foreground border-(--mx-accent) bg-(--mx-soft)"
                : "border-border hover:text-foreground text-(--wm-text-secondary)",
            )}
          >
            {t(key)}
          </button>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link
          href={buildSafeStudioHref({ model: props.modelName })}
          prefetch={false}
          // The chosen example rides in this tab's storage, never in the URL.
          onClick={() =>
            writeStudioDraft({
              mediaType: props.mediaType,
              model: props.modelName,
              mode: props.defaults.mode,
              prompt,
              aspectRatio: props.defaults.aspectRatio,
              resolution: props.defaults.resolution,
              durationSeconds: props.defaults.durationSeconds,
              templateId: null,
            })
          }
          className={CTA}
        >
          {t("STUDIO.COMMON.OPEN_IN_STUDIO")}
          <Icon name="arrow-right" className="size-4" aria-hidden />
        </Link>
        <p className="text-muted-foreground text-sm">
          {t("STUDIO.QUICK_PANEL.NOTE")}
        </p>
      </div>
    </section>
  );
}
