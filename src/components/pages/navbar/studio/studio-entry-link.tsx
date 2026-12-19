"use client";

import { Link } from "@/i18n/navigation";
import {
  buildSafeStudioHref,
  STUDIO_DEMOS,
  studioLocale,
} from "@/lib/studio/demo-manifest";
import { sendStudioHandoff, type StudioHandoff } from "@/lib/studio/handoff";
import { useLocale } from "next-intl";
import type { ReactNode } from "react";

export function StudioEntryLink({
  data,
  saveDraft,
  children,
  className,
  title,
}: {
  data: Pick<StudioHandoff, "kind" | "model"> & { prompt?: string };
  saveDraft?: () => void;
  children: ReactNode;
  className: string;
  title?: string;
}) {
  const locale = studioLocale(useLocale());
  const demo = STUDIO_DEMOS.find(
    (entry) => entry.modelId === data.model && entry.mediaType === data.kind,
  );
  const href = buildSafeStudioHref({
    tab: data.kind,
    model: data.model,
    templateId: demo?.id,
  });
  return (
    <Link
      href={href}
      prefetch={false}
      className={className}
      title={title}
      onClick={(event) => {
        if (
          event.defaultPrevented ||
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.altKey ||
          event.shiftKey
        )
          return;
        event.preventDefault();
        saveDraft?.();
        const url = new URL(event.currentTarget.href);
        url.searchParams.set(
          "handoff",
          sendStudioHandoff(
            "studio",
            { ...data, prompt: data.prompt ?? demo?.prompt[locale] ?? "" },
            true,
          ),
        );
        window.location.assign(url);
      }}
    >
      {children}
    </Link>
  );
}
