"use client";

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { useTranslations } from "next-intl";
import { MediaPreview } from "./media-preview";

export type StudioPreview = {
  scope?: string | null;
  assets: { url: string; mime: string }[];
  index: number;
  prompt: string;
  model?: string;
  parameters?: Record<string, unknown>;
};

export function StudioLightbox({
  preview,
  onChange,
}: {
  preview: StudioPreview | null;
  onChange: (value: StudioPreview | null) => void;
}) {
  const t = useTranslations();
  const move = (direction: number) => {
    if (preview)
      onChange({
        ...preview,
        index:
          (preview.index + direction + preview.assets.length) %
          preview.assets.length,
      });
  };
  const asset = preview?.assets[preview.index];
  const button =
    "inline-flex min-h-10 items-center justify-center gap-2 rounded border px-3 text-sm hover:bg-muted focus-visible:outline-ring";
  return (
    <Dialog
      open={!!preview}
      onOpenChange={(open) => {
        if (!open) onChange(null);
      }}
    >
      <DialogContent
        className="bg-background max-h-[94dvh] gap-3 overflow-y-auto pt-12 sm:max-w-6xl"
        aria-describedby={undefined}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            move(event.key === "ArrowLeft" ? -1 : 1);
          }
        }}
      >
        <DialogTitle className="pr-10 text-base">
          {t("STUDIO.V2.ZOOM")} · {preview?.model} · {(preview?.index ?? 0) + 1}
          /{preview?.assets.length}
        </DialogTitle>
        {asset && (
          <div className="bg-black p-2">
            <MediaPreview
              key={asset.url}
              {...asset}
              alt={preview?.prompt ?? ""}
            />
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {(preview?.assets.length ?? 0) > 1 && (
            <>
              <button type="button" className={button} onClick={() => move(-1)}>
                <Icon name="chevron-left" className="size-4" aria-hidden />
                {t("STUDIO.V2.PREVIOUS")}
              </button>
              <button type="button" className={button} onClick={() => move(1)}>
                {t("STUDIO.V2.NEXT")}
                <Icon name="chevron-right" className="size-4" aria-hidden />
              </button>
            </>
          )}
          {asset && (
            <a
              className={button}
              href={asset.url}
              download={`generation-${(preview?.index ?? 0) + 1}.${asset.mime.split("/")[1]}`}
            >
              <Icon name="download" className="size-4" aria-hidden />
              {t("CHAT.ACTION.DOWNLOAD")}
            </a>
          )}
        </div>
        <p className="max-h-32 overflow-y-auto text-sm wrap-anywhere whitespace-pre-wrap">
          {preview?.prompt}
        </p>
        {preview?.parameters && (
          <dl className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
            {Object.entries(preview.parameters)
              .filter(
                ([key, value]) =>
                  value !== undefined &&
                  value !== null &&
                  typeof value !== "object" &&
                  !/url$/i.test(key) &&
                  (typeof value !== "string" || value.length <= 128),
              )
              .map(([key, value]) => (
                <div key={key}>
                  <dt className="text-muted-foreground inline">{key}: </dt>
                  <dd className="inline">{String(value)}</dd>
                </div>
              ))}
          </dl>
        )}
      </DialogContent>
    </Dialog>
  );
}
