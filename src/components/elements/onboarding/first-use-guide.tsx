"use client";

import { useHydrated } from "@/hooks/ui/use-hydrated";
import { Link } from "@/i18n/navigation";
import type { TranslationKey } from "@/lib/config/constants";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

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
    targets: [
      ["workspace-modes"],
      ["chat-sidebar-controls"],
      ["chat-composer"],
    ],
    doc: "chat",
    slug: "getting-started",
  },
  "studio-image": {
    targets: [
      ["studio-image-controls"],
      ["studio-image-prompt"],
      ["studio-canvas"],
    ],
    doc: "chat",
    slug: "images",
  },
  "studio-video": {
    targets: [
      ["studio-video-controls"],
      ["studio-video-prompt"],
      ["studio-canvas"],
    ],
    doc: "chat",
    slug: "images",
  },
  "studio-text": {
    targets: [
      ["studio-text-form"],
      ["studio-text-canvas"],
      ["workspace-split", "workspace-modes"],
    ],
    doc: "chat",
    slug: "getting-started",
  },
  models: {
    targets: [["models-filters"], ["models-list"], ["models-card-action"]],
    doc: "platform",
    slug: "models-and-pricing",
  },
  pricing: {
    targets: [
      ["pricing-payg"],
      ["pricing-payment-methods"],
      ["pricing-subscriptions"],
    ],
    doc: "platform",
    slug: "account-and-billing",
  },
} as const;

type Surface = keyof typeof GUIDES;
type Box = { left: number; top: number; width: number; height: number };
type Measurement = {
  box: Box;
  card: { left: number; top: number };
  steps: number[];
  index: number;
};
let owner: symbol | null = null;
const waiting = new Set<() => void>();

function targetFor(anchors: readonly string[]) {
  for (const anchor of anchors) {
    for (const element of document.querySelectorAll<HTMLElement>(
      `[data-tour="${anchor}"]`,
    )) {
      const rect = element.getBoundingClientRect();
      if (
        rect.width <= 0 ||
        rect.height <= 0 ||
        rect.right <= 0 ||
        rect.left >= window.innerWidth
      )
        continue;
      let hidden = false;
      for (
        let node: HTMLElement | null = element;
        node;
        node = node.parentElement
      ) {
        const style = window.getComputedStyle(node);
        if (
          node.hidden ||
          style.display === "none" ||
          style.visibility === "hidden" ||
          style.opacity === "0"
        ) {
          hidden = true;
          break;
        }
      }
      if (!hidden) return element;
    }
  }
  return null;
}

function cardPosition(box: Box, width: number, height: number) {
  const vw = window.innerWidth,
    vh = window.innerHeight,
    gap = 14,
    edge = 12;
  const right = box.left + box.width,
    bottom = box.top + box.height;
  const options = [
    {
      space: vh - bottom - gap - edge,
      need: height,
      left: box.left + (box.width - width) / 2,
      top: bottom + gap,
    },
    {
      space: box.top - gap - edge,
      need: height,
      left: box.left + (box.width - width) / 2,
      top: box.top - height - gap,
    },
    {
      space: vw - right - gap - edge,
      need: width,
      left: right + gap,
      top: box.top + (box.height - height) / 2,
    },
    {
      space: box.left - gap - edge,
      need: width,
      left: box.left - width - gap,
      top: box.top + (box.height - height) / 2,
    },
  ];
  options.sort(
    (a, b) =>
      Number(b.space >= b.need) - Number(a.space >= a.need) ||
      b.space - b.need - (a.space - a.need),
  );
  const best = options[0];
  return {
    left: Math.max(edge, Math.min(best.left, vw - width - edge)),
    top: Math.max(edge, Math.min(best.top, vh - height - edge)),
  };
}

type GuideProps = { surfaceId: Surface; manual?: boolean };

export function FirstUseGuide({ surfaceId, manual }: GuideProps) {
  const hydrated = useHydrated();
  return hydrated ? (
    <HydratedGuide key={surfaceId} surfaceId={surfaceId} manual={manual} />
  ) : null;
}

function HydratedGuide({ surfaceId, manual }: GuideProps) {
  const t = useTranslations();
  const [started, setStarted] = useState(!manual);
  const id = useId();
  const token = useRef(Symbol());
  const card = useRef<HTMLDivElement>(null);
  const advance = useRef<(direction: number) => void>(() => {});
  const [dismissed, setDismissed] = useState(() =>
    readDismissedGuides().has(surfaceId),
  );
  const [measurement, setMeasurement] = useState<Measurement | null>(null);
  const guide = GUIDES[surfaceId];
  const dismiss = () => {
    const ids = readDismissedGuides();
    ids.add(surfaceId);
    try {
      localStorage.setItem(FIRST_USE_STORAGE_KEY, JSON.stringify([...ids]));
    } catch {
      /* Dismiss this visit even when storage is blocked. */
    }
    setDismissed(true);
  };
  const close = useRef(dismiss);
  useEffect(() => {
    close.current = dismiss;
  });

  useEffect(() => {
    if (dismissed || !started) return;
    const identity = token.current;
    let frame = 0,
      ready = false,
      current = 0,
      observed: Element | null = null;
    let selected: Element | null = null;
    let previous: Measurement | null = null;
    const priorFocus = document.activeElement;
    const reducedMotion = () =>
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const observer = new ResizeObserver(() => schedule());
    const update = () => {
      frame = 0;
      if (!ready || (owner && owner !== identity)) return;
      if (readDismissedGuides().has(surfaceId)) {
        close.current();
        return;
      }
      const targets = guide.targets.map(targetFor);
      const steps = targets.flatMap((element, index) =>
        element ? [index] : [],
      );
      if (!steps.length) {
        setMeasurement(null);
        previous = null;
        if (owner === identity) {
          owner = null;
          waiting.forEach((wake) => wake());
        }
        return;
      }
      owner = identity;
      if (!steps.includes(current))
        current =
          steps.find((index) => index >= current) ?? steps[steps.length - 1];
      const element = targets[current]!;
      if (observed !== element) {
        if (observed) observer.unobserve(observed);
        observer.observe(element);
        observed = element;
      }
      const rect = element.getBoundingClientRect();
      if (selected !== element) {
        selected = element;
        if (rect.top < 12 || rect.bottom > window.innerHeight - 12)
          element.scrollIntoView({
            behavior: reducedMotion() ? "auto" : "smooth",
            block: "nearest",
          });
      }
      const left = Math.max(6, Math.min(window.innerWidth - 6, rect.left - 6));
      const top = Math.max(6, Math.min(window.innerHeight - 6, rect.top - 6));
      const box = {
        left,
        top,
        width: Math.max(
          0,
          Math.min(window.innerWidth - 6, rect.right + 6) - left,
        ),
        height: Math.max(
          0,
          Math.min(window.innerHeight - 6, rect.bottom + 6) - top,
        ),
      };
      const size = card.current?.getBoundingClientRect();
      const next = {
        box,
        card: cardPosition(
          box,
          Math.min(340, window.innerWidth - 24),
          size?.height || 220,
        ),
        steps,
        index: current,
      };
      if (JSON.stringify(previous) !== JSON.stringify(next)) {
        previous = next;
        setMeasurement(next);
      }
      // Transforms do not notify ResizeObserver; sample while active to follow sliding panels.
      schedule();
    };
    function schedule() {
      if (ready && !frame) frame = requestAnimationFrame(update);
    }
    advance.current = (direction) => {
      const steps = guide.targets.flatMap((anchors, index) =>
        targetFor(anchors) ? [index] : [],
      );
      const next = steps.indexOf(current) + direction;
      if (next >= steps.length) close.current();
      else if (next >= 0) {
        current = steps[next];
        schedule();
      }
    };
    const keydown = (event: KeyboardEvent) => {
      if (owner !== identity) return;
      if (event.key === "Escape") {
        event.preventDefault();
        close.current();
      } else if (
        event.key === "ArrowRight" ||
        event.key === "ArrowLeft" ||
        (event.key === "Enter" &&
          !(event.target as Element)?.closest?.("button, a"))
      ) {
        event.preventDefault();
        advance.current(event.key === "ArrowLeft" ? -1 : 1);
      } else if (event.key === "Tab") {
        const controls = [
          ...(card.current?.querySelectorAll<HTMLElement>("button, a") ?? []),
        ];
        const index = controls.indexOf(document.activeElement as HTMLElement);
        if (
          event.shiftKey
            ? index <= 0
            : index === controls.length - 1 || index < 0
        ) {
          event.preventDefault();
          controls[event.shiftKey ? controls.length - 1 : 0]?.focus();
        }
      }
    };
    const timer = window.setTimeout(() => {
      ready = true;
      observer.observe(document.body);
      schedule();
    }, 320);
    waiting.add(schedule);
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);
    document.addEventListener("keydown", keydown);
    return () => {
      ready = false;
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      observer.disconnect();
      waiting.delete(schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule, true);
      document.removeEventListener("keydown", keydown);
      if (owner === identity) {
        owner = null;
        waiting.forEach((wake) => wake());
        if (priorFocus instanceof HTMLElement && priorFocus.isConnected)
          priorFocus.focus();
      }
    };
  }, [dismissed, guide, started, surfaceId]);

  if (dismissed) return null;
  if (!started)
    return (
      <button
        type="button"
        className="text-muted-foreground hover:text-foreground min-h-9 text-sm underline-offset-4 hover:underline"
        onClick={() => setStarted(true)}
      >
        {t("ONBOARDING.DOCS")}
      </button>
    );
  if (!measurement) return null;
  const { box, steps, index } = measurement;
  const progress = steps.indexOf(index);
  const copy = (part: "TITLE" | "BODY") =>
    t(`ONBOARDING.${surfaceId}.${index + 1}.${part}` as TranslationKey);
  return createPortal(
    <div
      data-first-use-guide={surfaceId}
      className="fixed inset-0 isolate z-[100]"
      onPointerDown={(event) => event.stopPropagation()}
    >
      <style>{`
        [data-tour-shade] { fill: rgba(3, 10, 26, 0.56); }
        .dark [data-tour-shade] { fill: rgba(0, 0, 0, 0.68); }
        [data-tour-window], [data-tour-highlight] { transition-property: x, y, top, left, width, height; transition-duration: 220ms; transition-timing-function: cubic-bezier(0.22, 1, 0.36, 1); }
        @media (prefers-reduced-motion: reduce) { [data-tour-window], [data-tour-highlight] { transition: none; } }
      `}</style>
      <svg data-tour-mask className="absolute inset-0 size-full" aria-hidden>
        <defs>
          <mask id={id}>
            <rect width="100%" height="100%" fill="white" />
            <rect
              data-tour-window
              x={box.left}
              y={box.top}
              width={box.width}
              height={box.height}
              rx="0"
              fill="black"
              style={{
                x: box.left,
                y: box.top,
                width: box.width,
                height: box.height,
              }}
            />
          </mask>
        </defs>
        <rect data-tour-shade width="100%" height="100%" mask={`url(#${id})`} />
      </svg>
      <div
        data-tour-highlight
        className="pointer-events-none absolute rounded-none"
        style={{
          ...box,
          border: "2px solid var(--primary)",
          boxShadow:
            "0 0 20px color-mix(in srgb, var(--primary) 25%, transparent)",
        }}
      />
      <div
        ref={(element) => {
          card.current = element;
          if (element && !element.contains(document.activeElement))
            element.focus({ preventScroll: true });
        }}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-body`}
        tabIndex={-1}
        className="border-border bg-popover text-popover-foreground absolute rounded-none border p-4 text-sm shadow-xl outline-none"
        style={{
          ...measurement.card,
          width: "min(340px, calc(100vw - 24px))",
          maxHeight: "calc(100dvh - 24px)",
          overflowY: "auto",
        }}
      >
        <div className="mb-3 flex items-center justify-between gap-2 text-xs">
          <span aria-live="polite">
            {progress + 1} / {steps.length}
          </span>
          <button
            type="button"
            onClick={dismiss}
            aria-label={t("COMMON.CLOSE")}
            className="hover:bg-accent flex size-8 items-center justify-center text-lg"
          >
            ×
          </button>
        </div>
        <h2 id={`${id}-title`} className="font-semibold">
          {copy("TITLE")}
        </h2>
        <p id={`${id}-body`} className="mt-2 leading-relaxed">
          {copy("BODY")}
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-2 gap-y-3 text-xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={dismiss}
              className="hover:bg-accent min-h-9 px-1"
            >
              {t("ONBOARDING.SKIP")}
            </button>
            <Link
              onClick={dismiss}
              href={{
                pathname:
                  guide.doc === "chat"
                    ? "/docs/chat/[slug]"
                    : "/docs/platform/[slug]",
                params: { slug: guide.slug },
              }}
              className="min-h-9 content-center underline underline-offset-2"
            >
              {t("ONBOARDING.DOCS")}
            </Link>
          </div>
          <div className="flex items-center gap-1">
            {progress > 0 && (
              <button
                type="button"
                onClick={() => advance.current(-1)}
                className="hover:bg-accent min-h-9 px-2"
              >
                {t("ONBOARDING.BACK")}
              </button>
            )}
            <button
              type="button"
              onClick={() => advance.current(1)}
              className="bg-primary text-primary-foreground min-h-9 px-3 font-medium"
            >
              {t(
                progress === steps.length - 1
                  ? "ONBOARDING.FINISH"
                  : "ONBOARDING.NEXT",
              )}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
