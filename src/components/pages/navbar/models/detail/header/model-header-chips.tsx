"use client";

import { Icon } from "@/components/ui/icon";
import type { ModelMetadata } from "@/openapi";
import type { IconName } from "@/lib/config/icon-map";
import type { TranslationKey } from "@/lib/types";
import { cn } from "@/lib/utils";
import { formatTokenCount } from "@/lib/utils/format/number";
import { formatYearMonth } from "@/lib/utils/format/date";
import { useLocale, useTranslations } from "next-intl";
import {
  deriveCapabilityChips,
  modelContextTokens,
  positiveTokenLimit,
  normalizedModalities,
} from "./capability-helpers";
import { ModelModalityChip } from "./model-modality-chip";

export function ModelHeaderChips(props: {
  metadata: ModelMetadata;
  tags?: readonly string[];
  hideLimits?: boolean;
  endpoints?: readonly string[];
  omit?: readonly TranslationKey[];
}) {
  const t = useTranslations();
  const locale = useLocale();
  const meta = props.metadata;
  const ctx = props.hideLimits
    ? undefined
    : modelContextTokens(meta, props.tags);
  const out = props.hideLimits
    ? undefined
    : positiveTokenLimit(meta.maxOutputTokens);
  const caps = deriveCapabilityChips(meta, props.tags, true).filter(
    (cap) => !props.omit?.includes(cap.labelKey),
  );

  if (props.endpoints?.includes("openai")) {
    caps.push({ labelKey: "MODEL_SEO.CAP_OPENAI_SDK", icon: "code" });
  }

  const chip =
    "border-border/50 bg-muted/30 text-foreground/90 inline-flex max-w-full items-center gap-1.5 rounded-sm border px-2.5 py-1 text-sm wrap-anywhere";

  const hasModality =
    normalizedModalities(meta, "input").length > 0 ||
    normalizedModalities(meta, "output").length > 0;
  if (!ctx && !out && caps.length === 0 && !hasModality) return null;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {ctx ? (
          <span className={chip}>
            <Icon name="clock" className="size-3 shrink-0 opacity-70" />
            {formatTokenCount(ctx, locale)}{" "}
            <span className="text-muted-foreground">
              {t("MODEL_PAGE.CHIP_CONTEXT")}
            </span>
          </span>
        ) : null}
        {out ? (
          <span className={chip}>
            <Icon name="zap" className="size-3 shrink-0 opacity-70" />
            {formatTokenCount(out, locale)}{" "}
            <span className="text-muted-foreground">
              {t("MODEL_PAGE.CHIP_OUT")}
            </span>
          </span>
        ) : null}
        {caps.map((cap) => (
          <span key={cap.labelKey} className={chip}>
            <Icon name={cap.icon} className="size-3 shrink-0 opacity-70" />
            {cap.count != null
              ? t(cap.labelKey, { count: cap.count })
              : t(cap.labelKey)}
          </span>
        ))}
        <ModelModalityChip metadata={meta} />
        <span
          role="img"
          aria-label={t("MODEL_PAGE.CAPABILITY_SCOPE")}
          title={t("MODEL_PAGE.CAPABILITY_SCOPE")}
          className="text-muted-foreground inline-flex"
        >
          <Icon name="info" className="size-3.5" aria-hidden />
        </span>
      </div>
    </div>
  );
}

export function ModelMetaStats(props: { metadata: ModelMetadata }) {
  const t = useTranslations();
  const meta = props.metadata;
  const reasoningLevels =
    meta.isReasoning === false ? [] : (meta.reasoningEfforts ?? []);
  const deprecationDate = formatYearMonth(meta.deprecationDate);
  const expirationDate = formatYearMonth(meta.expirationDate);
  const quantization =
    meta.quantization && meta.quantization.toLowerCase() !== "unknown"
      ? meta.quantization
      : null;
  const metaItem = "inline-flex items-center gap-1.5";
  const items: [IconName, TranslationKey, string | null][] = [
    ["message-square", "MODELS.DETAIL.MODE", meta.mode || null],
    ["file-text", "MODELS.DETAIL.TOKENIZER", meta.tokenizer || null],
    [
      "brain",
      "MODELS.DETAIL.REASONING_LEVELS",
      reasoningLevels.join(", ") || null,
    ],
    [
      "shield-check",
      "MODELS.DETAIL.MODERATED",
      meta.isModerated === true ? "" : null,
    ],
    ["file-text", "MODELS.DETAIL.QUANTIZATION", quantization],
    ["triangle-alert", "MODELS.DETAIL.DEPRECATION", deprecationDate],
    ["clock", "MODELS.DETAIL.EXPIRATION", expirationDate],
  ];
  const shown = items.filter((item) => item[2] !== null);
  if (shown.length === 0 && !meta.huggingFaceId) return null;

  return (
    <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-sm">
      {shown.map((item) => (
        <span key={item[1]} className={metaItem}>
          <Icon name={item[0]} className="h-3 w-3" />
          {t(item[1])}{" "}
          {item[2] && <span className="text-foreground/80">{item[2]}</span>}
        </span>
      ))}
      {meta.huggingFaceId ? (
        <a
          href={`https://huggingface.co/${meta.huggingFaceId}`}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            metaItem,
            "hover:text-foreground underline-offset-4 hover:underline",
          )}
        >
          <Icon name="external-link" className="h-3 w-3" />
          <span className="text-foreground/80">{meta.huggingFaceId}</span>
        </a>
      ) : null}
    </div>
  );
}
