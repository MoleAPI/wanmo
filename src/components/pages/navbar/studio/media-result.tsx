"use client";

import { Icon } from "@/components/ui/icon";
import { useTaskStatusQuery } from "@/hooks/ai/chat-hook";
import { useSnapshotQuery } from "@/hooks/ai/image-hook";
import { useElysiaQuery } from "@/lib/react-query/hooks";
import { rpc } from "@/lib/rpc";
import type { StudioHandoff } from "@/lib/studio/handoff";
import type { SnapshotView } from "@/lib/types";
import { parseDataUri } from "@/lib/utils/base";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef } from "react";
import type { StudioHistoryEntry } from "@/lib/studio/media-receipt";
import { MediaPreview } from "./media-preview";

export type StudioMediaRun = {
  input: StudioHandoff;
  snapshotId?: string;
  taskId?: string;
  regenerate?: () => void;
  history?: Pick<StudioHistoryEntry, "draft" | "hasReference" | "createdAt">;
};

export function MediaResult({
  run,
  disabled,
  onReturnToChat,
  onReplaySnapshot,
  onReviewPrompt,
  onOutputs,
  onReuse,
  onAnimate,
}: {
  run: StudioMediaRun;
  disabled: boolean;
  onReturnToChat: (output: StudioHandoff) => void;
  onReplaySnapshot: (snapshot: SnapshotView) => void;
  onReviewPrompt: () => void;
  onOutputs?: (assets: { url: string; mime: string }[]) => void;
  onReuse?: () => void;
  onAnimate?: (url: string) => void;
}) {
  const t = useTranslations();
  const snapshot = useSnapshotQuery(run.snapshotId ?? null);
  const task = useTaskStatusQuery(run.taskId ?? "", !!run.taskId, 4000, true);
  const video = useElysiaQuery(
    ["studio-video-result", run.taskId],
    () => rpc.api.ai.chat.task.finalize.post({ taskId: run.taskId! }),
    {
      enabled: !!run.taskId && task.data?.status === "SUCCESS",
      staleTime: Infinity,
      retry: false,
    },
  );
  const error = snapshot.error ?? task.error ?? video.error;
  const failed =
    !!error ||
    task.data?.status === "FAILURE" ||
    (snapshot.isSuccess && snapshot.data.images.length === 0);
  const assets = useMemo(
    () =>
      run.snapshotId
        ? (snapshot.data?.images ?? []).map((image) => ({
            url: image.src,
            mime: image.mimeType ?? "image/png",
          }))
        : video.data
          ? [
              {
                url: video.data.url,
                mime: parseDataUri(video.data.url)?.mime ?? "video/mp4",
              },
            ]
          : [],
    [run.snapshotId, snapshot.data, video.data],
  );
  const recorded = useRef("");
  const outputKey = JSON.stringify([run.snapshotId, run.taskId, assets]);
  useEffect(() => {
    if (!assets.length || recorded.current === outputKey) return;
    recorded.current = outputKey;
    onOutputs?.(assets);
  }, [assets, outputKey, onOutputs]);
  const action =
    "inline-flex min-h-10 items-center gap-1.5 px-2 text-sm font-medium hover:bg-muted focus-visible:outline-ring";
  const running = task.data?.status === "IN_PROGRESS";
  if (!failed && !assets.length)
    return (
      <p
        role="status"
        className="text-muted-foreground mt-4 flex items-center gap-2 text-sm"
      >
        <Icon name="loader" className="size-4 animate-spin" aria-hidden />
        {t(
          running
            ? "STUDIO.CREATE.STATUS_RUNNING"
            : run.taskId && task.data?.status !== "SUCCESS"
              ? "STUDIO.CREATE.STATUS_QUEUED"
              : "STUDIO.CREATE.SUBMITTING",
        )}
        {task.data?.progress}
      </p>
    );
  return (
    <div className="mt-4 space-y-3">
      {failed && (
        <p role="alert" className="text-destructive text-sm">
          {task.data?.failReason ?? t("STUDIO.CREATE.ERROR_TITLE")}
        </p>
      )}
      {assets.map((asset, index) => (
        <div className="space-y-2" key={index}>
          <MediaPreview
            key={asset.url}
            {...asset}
            alt={t("STUDIO.CREATE.RESULT_ALT", { n: index + 1 })}
          />
          <div className="flex flex-wrap items-center gap-1">
            {onReuse && (
              <button type="button" className={action} onClick={onReuse}>
                {t("STUDIO.WORKSPACE.REUSE")}
              </button>
            )}
            {onAnimate && asset.mime.startsWith("image/") && (
              <button
                type="button"
                className={action}
                onClick={() => onAnimate(asset.url)}
              >
                {t("STUDIO.WORKSPACE.TO_VIDEO")}
              </button>
            )}
            <a
              className={action}
              href={asset.url}
              download={`wanmo-${index + 1}.${asset.mime.split("/")[1]}`}
            >
              <Icon name="download" className="size-4" aria-hidden />
              {t("CHAT.ACTION.DOWNLOAD")}
            </a>
            <button
              type="button"
              className={action}
              onClick={() =>
                onReturnToChat({
                  ...run.input,
                  prompt: snapshot.data?.prompt ?? run.input.prompt,
                  model: snapshot.data?.model ?? run.input.model,
                  assets: [asset],
                })
              }
            >
              <Icon name="arrow-left" className="size-4" aria-hidden />
              {t("STUDIO.CREATE.REFERENCE_IN_CHAT")}
            </button>
          </div>
        </div>
      ))}
      <button
        type="button"
        className={action}
        disabled={disabled}
        onClick={() => {
          if (snapshot.error) void snapshot.refetch();
          else if (task.error) void task.refetch();
          else if (video.error) void video.refetch();
          else if (run.regenerate) run.regenerate();
          else if (snapshot.data) onReplaySnapshot(snapshot.data);
          else onReviewPrompt();
        }}
      >
        <Icon name="rotate-ccw" className="size-4" aria-hidden />
        {t(error ? "MAIN.ACTIONS.TRY_AGAIN" : "CHAT.IMAGE_PROMPT.REGENERATE")}
      </button>
    </div>
  );
}
