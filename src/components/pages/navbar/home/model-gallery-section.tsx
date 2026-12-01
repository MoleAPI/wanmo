"use client";

import { REDUCED_MOTION } from "@/components/elements/fx/rotate-words";
import { Icon } from "@/components/ui/icon";
import {
  usePricingBrowseQuery,
  usePricingCountsQuery,
} from "@/hooks/models/pricing-hook";
import { useAnimationActive } from "@/hooks/ui/use-animation-active";
import { useMediaQuery } from "@/hooks/ui/use-media-query";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { COLD_START_MIN_MODELS } from "./hero-value-strip";
import { selectGallery } from "./model-gallery";
import { ModelShowcaseCard } from "./model-showcase-card";

/** Milliseconds between two automatic flips; the second row runs half a beat
 *  behind the first so the two never move together. */
export const SHOWCASE_INTERVAL_MS = 5200;

/**
 * Home model showcase (spec v2.4 §5), right under the hero: two rows of
 * large cards that flip on their own. Row one is flagship text models on
 * their own home-only covers (vendor emblem over the vendor's motif), row two
 * video and image models on their one-model-one-picture covers (§6.9). Each
 * card is at most three lines of text: the vendor mark + model name, the
 * price line, and one audience tag. The price line is a large `-XX%` badge
 * when the model has a verified provider_official saving, otherwise the live
 * price with a compact unit (Wave-4 1.2). The full input / output table is on
 * the model page the card links to.
 *
 * Everything comes from the browse catalog the home page prefetches, so the
 * server and the first client render match (React #418): both show each row
 * at its first card. With nothing to show, the section is not rendered.
 */
export function ModelGallerySection() {
  const t = useTranslations();
  const models = usePricingBrowseQuery().data?.models;
  const modelCount = usePricingCountsQuery().data?.models ?? 0;
  const gallery = useMemo(() => selectGallery(models ?? []), [models]);

  if (gallery.text.length === 0 && gallery.media.length === 0) return null;

  return (
    <section className="relative z-10 py-16 lg:py-24">
      <div className="mx-auto max-w-[1200px] px-5 lg:px-10">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl space-y-3">
            <h2 className="font-display text-foreground text-2xl font-semibold tracking-tight md:text-3xl">
              {t("HOME.GALLERY.TITLE")}
            </h2>
            <p className="text-base text-(--wm-text-secondary) md:text-lg">
              {t("HOME.GALLERY.SUBTITLE")}
            </p>
          </div>
          <Link
            href="/models"
            className="matrix-link inline-flex shrink-0 items-center gap-1.5 text-sm font-medium"
          >
            <span suppressHydrationWarning>
              {modelCount >= COLD_START_MIN_MODELS
                ? t("HOME.GALLERY.BROWSE_ALL", {
                    modelCount: String(modelCount),
                  })
                : t("HOME.GALLERY.BROWSE_ALL_COLD")}
            </span>
            <Icon name="arrow-right" className="h-3.5 w-3.5 rtl:rotate-180" />
          </Link>
        </div>

        <div className="space-y-10">
          {gallery.text.length > 0 && (
            <ShowcaseRow
              id="text"
              label={t("HOME.GALLERY.ROW_TEXT")}
              delayMs={0}
              cards={gallery.text.map((item) => (
                <ModelShowcaseCard
                  key={item.model.model_name}
                  model={item.model}
                  modality="text"
                />
              ))}
            />
          )}
          {gallery.media.length > 0 && (
            <ShowcaseRow
              id="media"
              label={t("HOME.GALLERY.ROW_MEDIA")}
              delayMs={SHOWCASE_INTERVAL_MS / 2}
              cards={gallery.media.map((item) => (
                <ModelShowcaseCard
                  key={item.model.model_name}
                  model={item.model}
                  modality={item.modality}
                />
              ))}
            />
          )}
        </div>
      </div>
    </section>
  );
}

type View = { first: number; count: number };

/**
 * One self-advancing row. The track is a native scroll-snap strip (one card
 * on phones with the next peeking in, two from `sm`, three from `lg`), so
 * touch swipes work without any script. Prev / Next and the progress
 * segments scroll it one card at a time; every SHOWCASE_INTERVAL_MS it moves
 * on by itself and wraps from the end to the start. It holds still while the
 * pointer or keyboard focus is inside, while the tab is hidden, and always
 * under reduced motion. Geometry is only read after mount, so the server and
 * the hydration render both sit at card 0.
 */
function ShowcaseRow(props: {
  id: string;
  label: string;
  delayMs: number;
  cards: ReactNode[];
}) {
  const t = useTranslations();
  const trackRef = useRef<HTMLUListElement>(null);
  const active = useAnimationActive(trackRef);
  const reduced = useMediaQuery(REDUCED_MOTION);
  const [view, setView] = useState<View>({ first: 0, count: 1 });
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const n = props.cards.length;
  const labelId = `showcase-${props.id}-label`;

  const measure = useCallback(() => {
    const track = trackRef.current;
    const first = track?.children[0] as HTMLElement | undefined;
    if (!track || !first) return;
    const second = track.children[1] as HTMLElement | undefined;
    const step = second
      ? second.offsetLeft - first.offsetLeft
      : first.offsetWidth;
    if (step <= 0) return;
    const gap = step - first.offsetWidth;
    const count = Math.max(
      1,
      Math.min(n, Math.round((track.clientWidth + gap) / step)),
    );
    const at = Math.min(
      Math.max(0, Math.round(track.scrollLeft / step)),
      n - count,
    );
    setView((v) =>
      v.first === at && v.count === count ? v : { first: at, count },
    );
  }, [n]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let raf = requestAnimationFrame(measure);
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    };
    const resize = new ResizeObserver(onScroll);
    resize.observe(track);
    track.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
      track.removeEventListener("scroll", onScroll);
    };
  }, [measure]);

  const go = useCallback(
    (index: number) => {
      const track = trackRef.current;
      const first = track?.children[0] as HTMLElement | undefined;
      const card = track?.children[index] as HTMLElement | undefined;
      if (!track || !first || !card) return;
      track.scrollTo({
        left: card.offsetLeft - first.offsetLeft,
        behavior: reduced ? "auto" : "smooth",
      });
    },
    [reduced],
  );

  const lastFirst = Math.max(0, n - view.count);
  const next = useCallback(
    () => go(view.first >= lastFirst ? 0 : view.first + 1),
    [go, view.first, lastFirst],
  );
  const prev = () => go(view.first <= 0 ? lastFirst : view.first - 1);

  const autoplay = active && !reduced && !hovered && !focused && n > view.count;
  const nextRef = useRef(next);
  useEffect(() => {
    nextRef.current = next;
  }, [next]);

  useEffect(() => {
    if (!autoplay) return;
    let interval: ReturnType<typeof setInterval> | undefined;
    const tick = () => {
      if (document.visibilityState !== "hidden") nextRef.current();
    };
    const lead = setTimeout(() => {
      tick();
      interval = setInterval(tick, SHOWCASE_INTERVAL_MS);
    }, SHOWCASE_INTERVAL_MS + props.delayMs);
    return () => {
      clearTimeout(lead);
      clearInterval(interval);
    };
  }, [autoplay, props.delayMs]);

  return (
    <div
      role="region"
      aria-roledescription={t("HOME.GALLERY.CAROUSEL")}
      aria-labelledby={labelId}
      data-showcase={props.id}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null))
          setFocused(false);
      }}
    >
      <div className="mb-4 flex items-center gap-3">
        <h3
          id={labelId}
          className="text-foreground flex items-center gap-2 text-base font-semibold"
        >
          <span
            aria-hidden
            className={cn(
              "size-2 shrink-0",
              props.id === "text"
                ? "bg-(--wm-mod-text)"
                : "bg-(--wm-mod-video)",
            )}
          />
          {props.label}
        </h3>
        <div className="ms-auto flex items-center gap-2">
          <button
            type="button"
            onClick={prev}
            disabled={n <= view.count}
            aria-label={t("HOME.GALLERY.PREV")}
            className="matrix-cta-ghost inline-flex size-10 items-center justify-center rounded-(--radius) disabled:opacity-40"
          >
            <Icon name="chevron-left" className="size-4" />
          </button>
          <button
            type="button"
            onClick={next}
            disabled={n <= view.count}
            aria-label={t("HOME.GALLERY.NEXT")}
            className="matrix-cta-ghost inline-flex size-10 items-center justify-center rounded-(--radius) disabled:opacity-40"
          >
            <Icon name="chevron-right" className="size-4" />
          </button>
        </div>
      </div>

      {/* LTR in every locale: a native RTL scroller counts scrollLeft from
          the other end. Model names are LTR anyway, and so the arrows above
          keep pointing the way the track moves. */}
      <ul
        ref={trackRef}
        dir="ltr"
        className="wm-showcase-track relative flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-1 motion-reduce:scroll-auto"
      >
        {props.cards.map((card, i) => (
          <li
            key={i}
            aria-roledescription={t("HOME.GALLERY.SLIDE")}
            aria-label={t("HOME.GALLERY.SLIDE_OF", {
              index: i + 1,
              total: n,
            })}
            className="w-[85%] shrink-0 snap-start sm:w-[calc((100%-1rem)/2)] lg:w-[calc((100%-2rem)/3)]"
          >
            {card}
          </li>
        ))}
      </ul>

      {/* Progress: one segment per card, the ones on screen lit. */}
      <div className="mt-3 flex gap-1.5" data-showcase-progress="">
        {props.cards.map((_, i) => {
          const on = i >= view.first && i < view.first + view.count;
          return (
            <button
              key={i}
              type="button"
              onClick={() => go(Math.min(i, lastFirst))}
              aria-label={t("HOME.GALLERY.GO_TO", { index: i + 1 })}
              aria-current={on ? "true" : undefined}
              className="group/seg flex h-6 flex-1 items-center"
            >
              <span
                className={cn(
                  "h-1 w-full transition-colors duration-300",
                  on
                    ? "wm-showcase-seg-on"
                    : "bg-border group-hover/seg:bg-(--mx-line-strong)",
                )}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
