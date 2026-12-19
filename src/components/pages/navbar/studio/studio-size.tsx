"use client";

import { useTranslations } from "next-intl";
import {
  normalizePixels,
  ratioPixels,
  providerCapabilities,
  type ProviderModel,
  type SizeConfig,
} from "@/lib/studio/provider-capabilities";
import type { StudioCapabilities } from "@/lib/studio/studio-params";

export function StudioSize({
  model,
  caps,
  value,
  onChange,
  aspect,
  resolution,
  duration,
  onParams,
}: {
  model: ProviderModel | null;
  caps: StudioCapabilities;
  value: SizeConfig;
  onChange: (value: SizeConfig) => void;
  aspect: string | null;
  resolution: string | null;
  duration: number | null;
  onParams: (params: {
    aspectRatio?: string;
    resolution?: string;
    durationSeconds?: number;
  }) => void;
}) {
  const t = useTranslations();
  const video = caps.mediaType === "video";
  const pixels =
    value.mode === "custom" && model
      ? normalizePixels(value.width, value.height, model)
      : ratioPixels(aspect, resolution);
  const input = "h-9 min-w-0 rounded border bg-background px-2 text-sm";
  const custom = model && providerCapabilities(model).customPixels && !video;
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">
        {t("STUDIO.COMMON.ASPECT")} / {t("STUDIO.COMMON.RESOLUTION")}
      </legend>
      <div className="flex flex-wrap gap-2">
        <select
          className={input}
          aria-label={t("STUDIO.COMMON.RESOLUTION")}
          value={value.mode}
          onChange={(e) =>
            onChange({ ...value, mode: e.target.value as SizeConfig["mode"] })
          }
        >
          <option value="auto">{t("STUDIO.V2.AUTO")}</option>
          <option value="ratio">{t("STUDIO.COMMON.ASPECT")}</option>
          {custom && <option value="custom">{t("STUDIO.V2.CUSTOM")}</option>}
        </select>
        {value.mode === "ratio" && (
          <>
            <select
              className={input}
              aria-label={t("STUDIO.COMMON.ASPECT")}
              value={aspect ?? ""}
              onChange={(e) => onParams({ aspectRatio: e.target.value })}
            >
              {caps.aspectRatios?.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
            <select
              className={input}
              aria-label={t("STUDIO.COMMON.RESOLUTION")}
              value={resolution ?? ""}
              onChange={(e) => onParams({ resolution: e.target.value })}
            >
              {caps.resolutions.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </>
        )}
        {value.mode === "custom" && custom && (
          <div className="flex min-w-0 items-center gap-1">
            <input
              type="number"
              min={256}
              max={4096}
              step={16}
              aria-label={t("IMAGE.WIDTH")}
              className={`${input} w-24`}
              value={value.width}
              onChange={(e) =>
                onChange({ ...value, width: Number(e.target.value) })
              }
            />
            ×
            <input
              type="number"
              min={256}
              max={4096}
              step={16}
              aria-label={t("IMAGE.HEIGHT")}
              className={`${input} w-24`}
              value={value.height}
              onChange={(e) =>
                onChange({ ...value, height: Number(e.target.value) })
              }
            />
          </div>
        )}
        {video && (
          <label className="flex items-center gap-2 text-xs">
            {t("STUDIO.COMMON.DURATION")}
            <select
              className={input}
              aria-label={t("STUDIO.COMMON.DURATION")}
              value={duration ?? ""}
              onChange={(e) =>
                onParams({ durationSeconds: Number(e.target.value) })
              }
            >
              {caps.durations.map((d) => (
                <option key={d} value={d}>
                  {d}s
                </option>
              ))}
            </select>
          </label>
        )}
        {value.mode !== "auto" && (
          <output className="self-center text-xs tabular-nums">
            {video ? resolution : `${pixels.width}×${pixels.height}`}
          </output>
        )}
      </div>
      <p className="text-muted-foreground text-xs leading-relaxed">
        {t("STUDIO.V2.PIXEL_NOTE")}
      </p>
    </fieldset>
  );
}
