"use client";

import { Icon } from "@/components/ui/icon";
import { useHydrated } from "@/hooks/ui/use-hydrated";
import { Link } from "@/i18n/navigation";
import type { TranslationKey } from "@/lib/config/constants";
import { useTranslations } from "next-intl";
import { useState } from "react";

export const FIRST_USE_STORAGE_KEY = "wanmo.onboarding.dismissed.v1";

export function parseDismissedGuides(raw: string | null): Set<string> {
  try {
    const value: unknown = JSON.parse(raw ?? "[]");
    return new Set(
      Array.isArray(value)
        ? value.filter((id): id is string => typeof id === "string")
        : [],
    );
  } catch {
    return new Set();
  }
}

function readDismissedGuides() {
  try {
    return parseDismissedGuides(localStorage.getItem(FIRST_USE_STORAGE_KEY));
  } catch {
    return new Set<string>();
  }
}

const GUIDES = {
  chat: {
    steps: ["MODEL", "PROMPT", "SEND"],
    doc: "chat",
    slug: "getting-started",
  },
  "studio-image": {
    steps: ["MODEL", "REFERENCE", "PREVIEW"],
    doc: "chat",
    slug: "images",
  },
  "studio-video": {
    steps: ["MODEL", "REFERENCE", "PREVIEW"],
    doc: "chat",
    slug: "images",
  },
  "studio-text": {
    steps: ["MODEL", "PROMPT", "PREVIEW"],
    doc: "chat",
    slug: "getting-started",
  },
  models: {
    steps: ["FILTER", "COMPARE", "MODEL"],
    doc: "platform",
    slug: "models-and-pricing",
  },
  pricing: {
    steps: ["TOPUP", "PLAN", "COMPARE"],
    doc: "platform",
    slug: "account-and-billing",
  },
} as const;

export function FirstUseGuide({
  surfaceId,
}: {
  surfaceId: keyof typeof GUIDES;
}) {
  const hydrated = useHydrated();
  return hydrated ? (
    <HydratedGuide key={surfaceId} surfaceId={surfaceId} />
  ) : null;
}

function HydratedGuide({ surfaceId }: { surfaceId: keyof typeof GUIDES }) {
  const t = useTranslations();
  const [dismissed, setDismissed] = useState(() =>
    readDismissedGuides().has(surfaceId),
  );
  if (dismissed) return null;
  const guide = GUIDES[surfaceId];
  const dismiss = () => {
    const ids = readDismissedGuides();
    ids.add(surfaceId);
    try {
      localStorage.setItem(FIRST_USE_STORAGE_KEY, JSON.stringify([...ids]));
    } catch {
      // Still dismiss for this visit when browser storage is unavailable.
    }
    setDismissed(true);
  };
  return (
    <aside
      data-first-use-guide={surfaceId}
      className="border-border bg-muted/40 my-3 flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 rounded-none border px-3 py-2 text-xs"
    >
      <ul className="flex min-w-0 flex-1 flex-wrap gap-x-4 gap-y-2">
        {guide.steps.map((step, index) => (
          <li key={step} className="flex items-center gap-1.5">
            <Icon
              name={
                index === 0
                  ? "mouse-pointer-2"
                  : index === 1
                    ? "sliders-horizontal"
                    : "check"
              }
              className="size-3.5 shrink-0"
              aria-hidden
            />
            {t(`ONBOARDING.${step}` as TranslationKey)}
          </li>
        ))}
      </ul>
      <div className="flex max-w-full flex-wrap items-center gap-2">
        <Link
          href={{
            pathname:
              guide.doc === "chat"
                ? "/docs/chat/[slug]"
                : "/docs/platform/[slug]",
            params: { slug: guide.slug },
          }}
          className="min-h-8 content-center underline underline-offset-2"
        >
          {t("ONBOARDING.DOCS")}
        </Link>
        <button
          type="button"
          onClick={dismiss}
          className="hover:bg-accent min-h-8 px-2"
        >
          {t("ONBOARDING.GOT_IT")}
        </button>
        <button
          type="button"
          onClick={dismiss}
          aria-label={t("COMMON.CLOSE")}
          className="hover:bg-accent flex size-8 items-center justify-center"
        >
          <Icon name="x" className="size-4" aria-hidden />
        </button>
      </div>
    </aside>
  );
}
