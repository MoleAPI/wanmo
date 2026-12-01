"use client";

import type { StudioHistoryEntry } from "@/lib/studio/media-receipt";
import { cn } from "@/lib/utils";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { MediaPreview } from "./media-preview";

export function StudioHistory({
  entries,
  columns,
  onReuse,
  onClear,
  onAnimate,
}: {
  entries: StudioHistoryEntry[];
  columns: 1 | 2 | 4;
  onReuse: (entry: StudioHistoryEntry) => void;
  onClear: () => void;
  onAnimate?: (url: string) => void;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const [view, setView] = useState<string | null>(null);
  const action =
    "min-h-10 px-2 text-sm font-medium hover:bg-muted focus-visible:outline-ring";
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="text-muted-foreground">
          {t("STUDIO.WORKSPACE.HISTORY_NOTE")}
        </p>
        {!!entries.length && (
          <button
            type="button"
            className={action}
            onClick={() => {
              if (window.confirm(t("STUDIO.WORKSPACE.CLEAR_CONFIRM"))) {
                onClear();
                setView(null);
              }
            }}
          >
            {t("STUDIO.WORKSPACE.CLEAR")}
          </button>
        )}
      </div>
      {!entries.length && (
        <p className="text-muted-foreground py-16 text-center text-sm">
          {t("STUDIO.WORKSPACE.HISTORY_EMPTY")}
        </p>
      )}
      <ul
        className={cn(
          "grid grid-cols-1 gap-4",
          columns === 2 && "@2xl:grid-cols-2",
          columns === 4 && "@2xl:grid-cols-2 @4xl:grid-cols-4",
        )}
      >
        {entries.map((entry) => (
          <li
            key={entry.id}
            className={cn(
              "min-w-0 space-y-3 border p-3",
              view === entry.id && "col-span-full",
            )}
          >
            {entry.outputs.slice(0, view === entry.id ? 8 : 1).map((asset) => (
              <MediaPreview
                key={asset.url}
                {...asset}
                alt={entry.draft.prompt}
              />
            ))}
            {!entry.outputs.length && (
              <p className="bg-muted text-muted-foreground p-5 text-sm">
                {t("STUDIO.WORKSPACE.EXPIRED")}
              </p>
            )}
            <p className="truncate text-sm font-medium">{entry.draft.model}</p>
            <p
              className={cn(
                "text-sm wrap-anywhere",
                view !== entry.id && "line-clamp-3",
              )}
            >
              {entry.draft.prompt}
            </p>
            <p className="text-muted-foreground text-xs">
              {[
                entry.draft.aspectRatio,
                entry.draft.resolution,
                entry.draft.durationSeconds
                  ? `${entry.draft.durationSeconds}s`
                  : null,
              ]
                .filter(Boolean)
                .join(" �� ")}
            </p>
            {entry.hasReference && (
              <p className="text-muted-foreground text-xs">
                {t("STUDIO.WORKSPACE.REFERENCE_SAVED")}
              </p>
            )}
            <time
              className="text-muted-foreground block text-xs"
              dateTime={new Date(entry.createdAt).toISOString()}
            >
              {new Date(entry.createdAt).toLocaleString(locale)}
            </time>
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                className={action}
                onClick={() => onReuse(entry)}
              >
                {t("STUDIO.WORKSPACE.REUSE")}
              </button>
              <button
                type="button"
                className={action}
                aria-pressed={view === entry.id}
                onClick={() => setView(view === entry.id ? null : entry.id)}
              >
                {t("STUDIO.WORKSPACE.VIEW")}
              </button>
              {onAnimate &&
                entry.outputs.find((asset) =>
                  asset.mime.startsWith("image/"),
                ) && (
                  <button
                    type="button"
                    className={action}
                    onClick={() =>
                      onAnimate(
                        entry.outputs.find((asset) =>
                          asset.mime.startsWith("image/"),
                        )!.url,
                      )
                    }
                  >
                    {t("STUDIO.WORKSPACE.TO_VIDEO")}
                  </button>
                )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
