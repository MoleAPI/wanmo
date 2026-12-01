"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

export function MediaPreview({
  url,
  mime,
  alt,
}: {
  url: string;
  mime: string;
  alt: string;
}) {
  const t = useTranslations();
  const [failed, setFailed] = useState(false);
  if (failed)
    return (
      <p className="bg-muted text-muted-foreground flex min-h-40 items-center justify-center p-4 text-sm">
        {t("STUDIO.WORKSPACE.EXPIRED")}
      </p>
    );
  return mime.startsWith("video/") ? (
    <video
      src={url}
      controls
      playsInline
      preload="metadata"
      onError={() => setFailed(true)}
      className="max-h-[60svh] w-full border object-contain"
    />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element -- generated URLs may expire; keep a local fallback.
    <img
      src={url}
      alt={alt}
      onError={() => setFailed(true)}
      className="max-h-[60svh] w-full border object-contain"
    />
  );
}
