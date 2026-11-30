"use client";

import { base64ToUint8, parseDataUri, rec } from "@/lib/utils/base";
import { useEffect, useState } from "react";

export type StudioHandoff = {
  kind: "text" | "image" | "video";
  prompt: string;
  model?: string;
  assets?: { url: string; mime: string }[];
  sourceConvId?: string;
  sourceMessageId?: string;
};

type Target = "chat" | "studio";
type Delivery = { id: string; data: StudioHandoff; acrossPages: boolean };
const pending = new Map<Target, Delivery>();
const listeners = new Set<() => void>();
const key = (target: Target) => `wanmo:handoff:${target}`;

export function isStudioTab(value: unknown): value is StudioHandoff["kind"] {
  return value === "text" || value === "image" || value === "video";
}

function safeAsset(
  value: unknown,
): value is NonNullable<StudioHandoff["assets"]>[number] {
  const asset = rec(value);
  if (!asset || typeof asset.url !== "string" || typeof asset.mime !== "string")
    return false;
  if (
    !/^(image\/(?:png|jpeg|webp|gif|avif)|video\/(?:mp4|webm|quicktime|ogg))$/i.test(
      asset.mime,
    )
  )
    return false;
  const url = asset.url;
  if (url.startsWith("data:")) return parseDataUri(url)?.mime === asset.mime;
  if (/^[\s\\]|[\x00-\x1f\\]/.test(url)) return false;
  if (url.startsWith("/")) return !url.startsWith("//");
  try {
    const location = new URL(url);
    return (
      ["http:", "https:"].includes(location.protocol) ||
      (location.protocol === "blob:" &&
        location.origin === window.location.origin)
    );
  } catch {
    return false;
  }
}

export function readStudioHandoff(value: unknown): StudioHandoff | null {
  const row = rec(value);
  if (!row || !isStudioTab(row.kind) || typeof row.prompt !== "string")
    return null;
  return {
    kind: row.kind,
    prompt: row.prompt,
    ...(typeof row.model === "string" && { model: row.model }),
    ...(typeof row.sourceConvId === "string" && {
      sourceConvId: row.sourceConvId,
    }),
    ...(typeof row.sourceMessageId === "string" && {
      sourceMessageId: row.sourceMessageId,
    }),
    ...(Array.isArray(row.assets) && { assets: row.assets.filter(safeAsset) }),
  };
}

export function sendStudioHandoff(
  target: Target,
  data: StudioHandoff,
  acrossPages: boolean,
): string {
  const id = crypto.randomUUID();
  pending.set(target, { id, data, acrossPages });
  if (acrossPages) {
    try {
      sessionStorage.setItem(key(target), JSON.stringify({ id, data }));
    } catch {
      // A generated image can exceed the quota. Blob URLs survive client-side navigation.
      try {
        const assets = data.assets?.map((asset) => {
          const inline = parseDataUri(asset.url);
          return inline
            ? {
                ...asset,
                url: URL.createObjectURL(
                  new Blob([base64ToUint8(inline.base64)], {
                    type: inline.mime,
                  }),
                ),
              }
            : asset;
        });
        sessionStorage.setItem(
          key(target),
          JSON.stringify({ id, data: { ...data, assets } }),
        );
      } catch {
        /* The in-memory copy also covers tabs that disable storage. */
      }
    }
  } else {
    for (const notify of listeners) notify();
  }
  return id;
}

export function takeStudioHandoff(
  target: Target,
  id: string | null,
): StudioHandoff | null {
  const active = pending.get(target);
  let data: unknown;
  if (active && (!active.acrossPages || active.id === id)) {
    data = active.data;
    pending.delete(target);
  }
  if (id) {
    try {
      const saved = rec(
        JSON.parse(sessionStorage.getItem(key(target)) ?? "null"),
      );
      if (saved?.id === id) {
        data ??= saved.data;
        sessionStorage.removeItem(key(target));
      }
    } catch {
      /* The same-document copy remains available. */
    }
  }
  return readStudioHandoff(data);
}

export function useStudioHandoff(target: Target, id: string | null) {
  const [data, setData] = useState<StudioHandoff | null>(null);
  useEffect(() => {
    function receive() {
      const next = takeStudioHandoff(target, id);
      if (next) setData(next);
    }
    listeners.add(receive);
    receive();
    return () => {
      listeners.delete(receive);
    };
  }, [target, id]);
  return data;
}
