"use client";

import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { resolveModelVendor } from "@/lib/api/model-vendor";
import type { IconName } from "@/lib/config/icon-map";
import { findStudioModel } from "@/lib/studio/catalog";
import {
  buildSafeStudioHref,
  DEMO_SCENES,
  demosFor,
  resolveDemoMediaUrl,
  type DemoSceneId,
  type StudioDemo,
  type StudioLocale,
  type StudioMediaType,
} from "@/lib/studio/demo-manifest";
import type { StudioFavorite } from "@/lib/studio/favorites";
import { studioParamPills } from "@/lib/studio/studio-params";
import { cn } from "@/lib/utils";
import { modelHref } from "@/lib/utils/base";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { LivePrice, ParamPills, useStudioCatalog } from "./studio-shared";
import { CTA_GHOST, FOCUS, MODE_LABEL } from "./studio-style";

/** Cards above the fold on a desktop grid load eagerly, the rest lazily. */
const EAGER_CARDS = 4;

const MEDIA_PILL =
  "bg-card/95 border-border text-foreground absolute inline-flex h-6 items-center gap-1 border px-2 text-xs font-medium";

/**
 * The demo grid of a landing page with its six scene filters. Every card is
 * in the server HTML, so each "Recreate" link is crawlable without script;
 * a filter only hides cards, it never removes them.
 */
export function DemoGallery(props: {
  mediaType: StudioMediaType;
  locale: StudioLocale;
  columns?: 1 | 2 | 4;
  workspace?: boolean;
  favorites?: StudioFavorite[];
  onFavorite?: (demo: StudioDemo) => void;
  onDeleteFavorite?: (id: string) => void;
  onPrompt?: (prompt: string) => void;
  onRecreate?: (demo: StudioDemo) => void;
  onAnimate?: (url: string) => void;
}) {
  const t = useTranslations();
  const [scene, setScene] = useState<DemoSceneId | "all" | "favorites">("all");
  const demos = demosFor(props.mediaType);
  const local = demos.every(
    (entry) => resolveDemoMediaUrl(entry).source === "local",
  );

  const filter = (
    id: DemoSceneId | "all" | "favorites",
    label: string,
    icon?: IconName,
  ) => (
    <button
      key={id}
      type="button"
      aria-pressed={scene === id}
      onClick={() => setScene(id)}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-1.5 border px-3 text-sm font-medium transition-colors",
        FOCUS,
        scene === id
          ? "text-foreground border-primary bg-primary/10"
          : "border-border hover:text-foreground text-muted-foreground",
      )}
    >
      {icon && <Icon name={icon} className="size-4" aria-hidden />}
      {label}
    </button>
  );

  return (
    <div>
      <div
        role="group"
        aria-label={t("STUDIO.COMMON.SCENE_FILTER_LABEL")}
        className="flex gap-2 overflow-x-auto pb-1"
      >
        {filter("all", t("STUDIO.COMMON.ALL_SCENES"))}
        {props.workspace && filter("favorites", t("STUDIO.LIBRARY.FAVORITES"))}
        {DEMO_SCENES.map((entry) =>
          filter(entry.id, entry.label[props.locale], entry.icon),
        )}
      </div>

      <ul
        className={cn(
          "mt-4 grid grid-cols-1 items-start gap-4",
          props.columns
            ? props.columns === 1
              ? ""
              : props.columns === 2
                ? "@2xl:grid-cols-2"
                : "@2xl:grid-cols-2 @4xl:grid-cols-4"
            : "sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
        )}
      >
        {scene === "favorites" &&
          props.favorites
            ?.filter((entry) => entry.mediaType === props.mediaType)
            .map((entry) => (
              <li key={entry.id}>
                <article className="border-border bg-card space-y-3 border p-4">
                  <h3 className="text-base font-semibold">{entry.title}</h3>
                  <p className="text-muted-foreground line-clamp-5 text-sm whitespace-pre-wrap">
                    {entry.prompt}
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      className={cn(CTA_GHOST, FOCUS)}
                      onClick={() => props.onPrompt?.(entry.prompt)}
                    >
                      {t("STUDIO.LIBRARY.PROMPT_ONLY")}
                    </button>
                    <button
                      type="button"
                      className={cn("min-h-10 text-sm hover:underline", FOCUS)}
                      onClick={() => props.onDeleteFavorite?.(entry.id)}
                    >
                      {t("STUDIO.LIBRARY.DELETE")}
                    </button>
                  </div>
                </article>
              </li>
            ))}
        {scene === "favorites" &&
          !props.favorites?.some(
            (entry) => entry.mediaType === props.mediaType,
          ) && (
            <li className="text-muted-foreground py-6 text-sm">
              {t("STUDIO.LIBRARY.EMPTY")}
            </li>
          )}
        {demos.map((entry, index) => (
          <li
            key={entry.id}
            hidden={scene !== "all" && entry.scene !== scene}
            data-scene={entry.scene}
          >
            <DemoCard
              demo={entry}
              locale={props.locale}
              eager={index < EAGER_CARDS}
              workspace={props.workspace}
              onPrompt={props.onPrompt}
              onFavorite={props.onFavorite}
              favorited={props.favorites?.some(
                (favorite) =>
                  favorite.prompt === entry.prompt[props.locale] &&
                  favorite.mediaType === entry.mediaType,
              )}
              onRecreate={props.onRecreate}
              onAnimate={props.onAnimate}
            />
          </li>
        ))}
      </ul>

      {(!props.workspace || !local) && (
        <p className="text-muted-foreground mt-5 flex items-start gap-2 text-sm">
          <Icon name="info" className="mt-0.5 size-4 shrink-0" aria-hidden />
          {t(
            local
              ? "STUDIO.LANDING.GALLERY_NOTE_LOCAL"
              : "STUDIO.LANDING.GALLERY_NOTE_CDN",
          )}
        </p>
      )}
    </div>
  );
}

function DemoCard(props: {
  demo: StudioDemo;
  locale: StudioLocale;
  eager: boolean;
  workspace?: boolean;
  onPrompt?: (prompt: string) => void;
  onFavorite?: (demo: StudioDemo) => void;
  favorited?: boolean;
  onRecreate?: (demo: StudioDemo) => void;
  onAnimate?: (url: string) => void;
}) {
  const t = useTranslations();
  const catalog = useStudioCatalog();
  // null: poster. Otherwise the preview is mounted, and the value says
  // whether it may start by itself (never under prefers-reduced-motion).
  const [autoPlay, setAutoPlay] = useState<boolean | null>(null);
  const playing = autoPlay !== null;
  const entry = props.demo;
  const media = resolveDemoMediaUrl(entry);
  const title = entry.title[props.locale];
  const href = buildSafeStudioHref({ templateId: entry.id });
  const listed = findStudioModel(catalog.models, entry.modelId);
  const vendor = resolveModelVendor(listed?.vendor, entry.modelId);
  const isVideo = entry.mediaType === "video";
  const alt =
    media.source === "cdn"
      ? entry.alt[props.locale]
      : t("STUDIO.LANDING.COVER_ALT", { model: entry.modelId });

  const poster = (
    <picture>
      <source srcSet={media.posterAvif} type="image/avif" />
      {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized static poster with an AVIF source; no optimizer round trip */}
      <img
        src={media.posterWebp}
        width={media.width}
        height={media.height}
        loading={props.eager ? "eager" : "lazy"}
        decoding="async"
        alt={alt}
        className="h-full w-full object-cover"
      />
    </picture>
  );

  const videoBadge = isVideo && (
    <span className={cn(MEDIA_PILL, "right-2 bottom-2 font-mono")}>
      <Icon name="play" className="size-3.5" aria-hidden />
      {[
        entry.durationSeconds ? `${entry.durationSeconds}s` : null,
        entry.params.resolution,
      ]
        .filter(Boolean)
        .join(" · ")}
    </span>
  );

  return (
    <article className="border-border bg-card flex flex-col border">
      {(!props.workspace || media.source === "cdn") && (
        <div
          className="border-border relative overflow-hidden border-b"
          style={{ aspectRatio: `${media.width} / ${media.height}` }}
        >
          {isVideo && playing && media.previewVideoUrl ? (
            // Mounted, and so requested, only after the click on the poster.
            <video
              src={media.previewVideoUrl}
              poster={media.posterWebp}
              controls
              autoPlay={autoPlay === true}
              muted
              playsInline
              preload="metadata"
              aria-label={entry.alt[props.locale]}
              className="h-full w-full object-cover"
            />
          ) : isVideo && media.previewVideoUrl ? (
            <button
              type="button"
              onClick={() =>
                setAutoPlay(
                  !window.matchMedia("(prefers-reduced-motion: reduce)")
                    .matches,
                )
              }
              aria-label={t("STUDIO.LANDING.PLAY", { title })}
              className={cn("block h-full w-full", FOCUS)}
            >
              {poster}
            </button>
          ) : isVideo ? (
            <Link
              href={href}
              prefetch={false}
              aria-label={`${t("STUDIO.COMMON.RECREATE")}: ${title}`}
              className={cn("block h-full w-full", FOCUS)}
            >
              {poster}
            </Link>
          ) : (
            poster
          )}
          {!playing && (
            <>
              <span className={cn(MEDIA_PILL, "top-2 left-2")}>
                <Icon
                  name={isVideo ? "video" : "image"}
                  className="size-3.5"
                  aria-hidden
                />
                {t(MODE_LABEL[entry.mode])}
              </span>
              {media.source === "local" && (
                <span
                  className={cn(
                    MEDIA_PILL,
                    "text-muted-foreground bottom-2 left-2",
                  )}
                >
                  {t("STUDIO.COMMON.COVER_BADGE")}
                </span>
              )}
              {videoBadge}
            </>
          )}
        </div>
      )}

      <div className="flex flex-1 flex-col gap-2 p-4">
        {props.workspace && (
          <span className="text-muted-foreground flex items-center gap-2 text-xs">
            <Icon
              name={
                DEMO_SCENES.find((scene) => scene.id === entry.scene)?.icon ??
                "image"
              }
              className="size-4"
              aria-hidden
            />
            {
              DEMO_SCENES.find((scene) => scene.id === entry.scene)?.label[
                props.locale
              ]
            }
          </span>
        )}
        <h3 className="text-foreground truncate text-base font-semibold">
          {title}
        </h3>
        <p className="text-muted-foreground flex min-w-0 items-center gap-1.5 text-sm">
          <VendorIcon vendor={vendor} size={14} color />
          {listed ? (
            <Link
              href={modelHref(listed.model_name, listed.vendor)}
              prefetch={false}
              className="matrix-link truncate font-mono"
            >
              {entry.modelId}
            </Link>
          ) : (
            <span className="truncate font-mono">{entry.modelId}</span>
          )}
        </p>
        {props.workspace && (
          <p className="text-muted-foreground line-clamp-4 text-sm leading-relaxed whitespace-pre-wrap">
            {entry.prompt[props.locale]}
          </p>
        )}
        <div className="flex min-h-6 flex-wrap items-center gap-1.5">
          <ParamPills
            pills={studioParamPills({
              aspectRatio: entry.params.aspectRatio,
              resolution: props.workspace
                ? entry.params.resolution
                : isVideo
                  ? null
                  : entry.params.resolution,
              durationSeconds: props.workspace
                ? entry.params.durationSeconds
                : null,
            })}
          />
          <LivePrice modelId={entry.modelId} className="ms-auto" />
        </div>
        {props.onRecreate ? (
          <button
            type="button"
            disabled={props.workspace && !listed}
            onClick={() => props.onRecreate?.(entry)}
            className={cn(
              CTA_GHOST,
              "mt-1 w-full disabled:cursor-not-allowed disabled:opacity-50",
              FOCUS,
            )}
          >
            {t("STUDIO.WORKSPACE.SAME")}
            <Icon name="arrow-right" className="size-4" aria-hidden />
          </button>
        ) : (
          <Link
            href={href}
            prefetch={false}
            className={cn(CTA_GHOST, "mt-1 w-full")}
          >
            {t("STUDIO.COMMON.RECREATE")}
            <Icon name="arrow-right" className="size-4" aria-hidden />
          </Link>
        )}
        {props.workspace && (
          <>
            {!listed && (
              <p className="text-muted-foreground text-xs">
                {t("STUDIO.COMMON.NOT_LISTED")}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                className={cn("min-h-10 text-sm hover:underline", FOCUS)}
                onClick={() => props.onPrompt?.(entry.prompt[props.locale])}
              >
                {t("STUDIO.LIBRARY.PROMPT_ONLY")}
              </button>
              <button
                type="button"
                disabled={props.favorited}
                aria-pressed={props.favorited ?? false}
                className={cn(
                  "ms-auto min-h-10 text-sm disabled:opacity-50",
                  FOCUS,
                )}
                onClick={() => props.onFavorite?.(entry)}
              >
                {props.favorited ? "★" : "☆"} {t("STUDIO.LIBRARY.SAVE")}
              </button>
            </div>
          </>
        )}
        {props.onAnimate &&
          !isVideo &&
          (!props.workspace || media.source === "cdn") && (
            <button
              type="button"
              className={cn("min-h-10 text-sm hover:underline", FOCUS)}
              onClick={() => props.onAnimate?.(media.posterWebp)}
            >
              {t("STUDIO.WORKSPACE.TO_VIDEO")}
            </button>
          )}
      </div>
    </article>
  );
}
