"use client";

import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { resolveModelVendor } from "@/lib/api/model-vendor";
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
import { useId, useState } from "react";
import { toast } from "sonner";
import { LivePrice, ParamPills, useStudioCatalog } from "./studio-shared";
import { CTA_GHOST, FOCUS } from "./studio-style";

type GalleryProps = {
  mediaType: StudioMediaType;
  locale: StudioLocale;
  workspace?: boolean;
  favorites?: StudioFavorite[];
  onFavorite?: (demo: StudioDemo) => void;
  onDeleteFavorite?: (id: string) => void;
  onPrompt?: (prompt: string) => void;
  onRecreate?: (demo: StudioDemo) => void;
  onAnimate?: (url: string) => void;
};

/** Shared by landing pages and both workspace layouts; links stay in SSR. */
export function DemoGallery(props: GalleryProps) {
  const t = useTranslations();
  const [scene, setScene] = useState<DemoSceneId | "all" | "favorites">("all");
  const [view, setView] = useState<"images" | "prompts">("images");
  const demos = demosFor(props.mediaType);
  const visibleCount = demos.filter(
    (demo) => scene === "all" || demo.scene === scene,
  ).length;
  const local = demos.every(
    (entry) => resolveDemoMediaUrl(entry).source === "local",
  );
  const favorites =
    props.favorites?.filter((entry) => entry.mediaType === props.mediaType) ??
    [];
  const filter = (id: typeof scene, label: string, count: number) => (
    <button
      key={id}
      type="button"
      aria-pressed={scene === id}
      onClick={() => setScene(id)}
      className={cn(
        "inline-flex min-h-9 shrink-0 items-center gap-1.5 border px-3 text-sm font-medium transition-colors",
        FOCUS,
        scene === id
          ? "text-foreground border-primary bg-primary/10"
          : "border-border hover:text-foreground text-muted-foreground",
      )}
    >
      {label} <span className="text-xs tabular-nums">{count}</span>
    </button>
  );
  return (
    <div className="min-w-0 scroll-mt-16" data-demo-gallery>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label={t("STUDIO.COMMON.SCENE_FILTER_LABEL")}
          className="flex max-w-full min-w-0 [scrollbar-width:none] gap-2 overflow-x-auto p-1 [&::-webkit-scrollbar]:hidden"
        >
          {filter("all", t("STUDIO.COMMON.ALL_SCENES"), demos.length)}
          {props.workspace &&
            filter(
              "favorites",
              t("STUDIO.LIBRARY.FAVORITES"),
              favorites.length,
            )}
          {DEMO_SCENES.filter((entry) =>
            demos.some((demo) => demo.scene === entry.id),
          ).map((entry) =>
            filter(
              entry.id,
              entry.label[props.locale],
              demos.filter((demo) => demo.scene === entry.id).length,
            ),
          )}
        </div>
        <div
          role="group"
          aria-label={t("STUDIO.WORKSPACE.VIEW")}
          className="border-border bg-muted inline-flex shrink-0 gap-1 border p-1"
        >
          {(["images", "prompts"] as const).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              onClick={() => setView(id)}
              className={cn(
                "min-h-8 px-3 text-sm",
                FOCUS,
                view === id
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground",
              )}
            >
              {t(
                id === "images"
                  ? "STUDIO.GALLERY.IMAGES"
                  : "STUDIO.COMMON.PROMPT",
              )}
            </button>
          ))}
        </div>
      </div>
      <ul
        className={cn(
          "mt-2 gap-2.5",
          view === "prompts" || scene === "favorites"
            ? "space-y-3"
            : props.workspace
              ? "columns-2 @lg/canvas:columns-3 @3xl/canvas:columns-4"
              : cn(
                  "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3",
                  visibleCount > 6 && "xl:grid-cols-4",
                ),
        )}
      >
        {scene === "favorites" &&
          favorites.map((entry) => (
            <li
              key={entry.id}
              className="border-border bg-card space-y-3 border p-4"
            >
              <h3 className="text-base font-semibold">{entry.title}</h3>
              <p className="max-h-48 overflow-y-auto text-sm whitespace-pre-wrap">
                {entry.prompt}
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  className={cn(CTA_GHOST, FOCUS)}
                  onClick={() => {
                    props.onPrompt?.(entry.prompt);
                    toast.success(t("STUDIO.WORKSPACE.APPLIED"));
                  }}
                >
                  {t("STUDIO.LIBRARY.PROMPT_ONLY")}
                </button>
                <button
                  type="button"
                  className={cn(CTA_GHOST, FOCUS)}
                  onClick={() => props.onDeleteFavorite?.(entry.id)}
                >
                  {t("STUDIO.LIBRARY.DELETE")}
                </button>
              </div>
            </li>
          ))}
        {scene === "favorites" && !favorites.length && (
          <li className="text-muted-foreground py-6 text-sm">
            {t("STUDIO.LIBRARY.EMPTY")}
          </li>
        )}
        {demos.map((entry, index) => (
          <DemoCard
            {...props}
            key={entry.id}
            hidden={scene !== "all" && entry.scene !== scene}
            demo={entry}
            eager={index < 4}
            promptView={view === "prompts"}
          />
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

function DemoPoster({
  demo,
  locale,
  eager = false,
  contain = false,
  crop = false,
  onError,
}: {
  demo: StudioDemo;
  locale: StudioLocale;
  eager?: boolean;
  contain?: boolean;
  crop?: boolean;
  onError?: () => void;
}) {
  const media = resolveDemoMediaUrl(demo);
  return (
    <picture
      className={cn(
        crop ? "absolute inset-0 block h-full w-full" : "block",
        contain && "flex h-full items-center justify-center",
      )}
    >
      <source srcSet={media.posterAvif} type="image/avif" />
      {/* eslint-disable-next-line @next/next/no-img-element -- static pre-sized AVIF/WebP poster pair */}
      <img
        src={media.posterWebp}
        width={media.width}
        height={media.height}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        alt={demo.alt[locale]}
        onError={onError}
        className={cn(
          "block w-full",
          contain
            ? "h-auto max-h-[70vh] object-contain"
            : crop
              ? "h-full object-cover object-center"
              : "h-auto",
        )}
      />
    </picture>
  );
}

function DemoModel({ demo }: { demo: StudioDemo }) {
  const catalog = useStudioCatalog();
  const listed = findStudioModel(catalog.models, demo.modelId);
  const vendor = resolveModelVendor(listed?.vendor, demo.modelId);
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-xs">
      <VendorIcon vendor={vendor} size={14} className="shrink-0" color />
      {listed ? (
        <Link
          href={modelHref(listed.model_name, listed.vendor)}
          prefetch={false}
          className={cn("min-w-0 truncate hover:underline", FOCUS)}
        >
          {demo.modelId}
        </Link>
      ) : (
        <span className="truncate">{demo.modelId}</span>
      )}
    </span>
  );
}

function DemoActions(
  props: GalleryProps & {
    demo: StudioDemo;
    compact?: boolean;
    close?: () => void;
    availabilityId?: string;
  },
) {
  const t = useTranslations();
  const catalog = useStudioCatalog();
  const entry = props.demo;
  const listed = findStudioModel(catalog.models, entry.modelId);
  const favorited = props.favorites?.some(
    (favorite) =>
      favorite.prompt === entry.prompt[props.locale] &&
      favorite.mediaType === entry.mediaType,
  );
  const action = cn(
    CTA_GHOST,
    FOCUS,
    "h-auto min-h-9 px-2 py-1 text-xs disabled:cursor-not-allowed disabled:opacity-50",
  );
  const apply = (callback: () => void) => {
    callback();
    props.close?.();
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(entry.prompt[props.locale]);
      toast.success(t("COMMON.COPIED"));
    } catch {
      toast.error(t("ERRORS.COPY_FAILED"));
    }
  };
  return (
    <div
      className="flex flex-wrap items-center gap-2"
      onClick={(event) => event.stopPropagation()}
    >
      {props.workspace ? (
        <button
          type="button"
          disabled={!listed}
          title={!listed ? t("STUDIO.COMMON.NOT_LISTED") : undefined}
          aria-describedby={!listed ? props.availabilityId : undefined}
          className={action}
          onClick={() => apply(() => props.onRecreate?.(entry))}
        >
          {t("STUDIO.WORKSPACE.SAME")}
        </button>
      ) : (
        <Link
          href={buildSafeStudioHref({ templateId: entry.id })}
          prefetch={false}
          className={action}
        >
          {t("STUDIO.COMMON.RECREATE")}
        </Link>
      )}
      {props.workspace && !props.compact && (
        <button
          type="button"
          className={action}
          onClick={() =>
            apply(() => {
              props.onPrompt?.(entry.prompt[props.locale]);
              toast.success(t("STUDIO.WORKSPACE.APPLIED"));
            })
          }
        >
          {t("STUDIO.LIBRARY.PROMPT_ONLY")}
        </button>
      )}
      {(!props.compact || props.workspace) && (
        <button type="button" className={action} onClick={copy}>
          {t("STUDIO.GALLERY.COPY_PROMPT")}
        </button>
      )}
      {props.workspace && (
        <button
          type="button"
          aria-pressed={favorited ?? false}
          disabled={favorited}
          className={action}
          onClick={() => props.onFavorite?.(entry)}
        >
          {favorited ? "★" : "☆"}
          <span className={props.compact ? "sr-only" : ""}>
            {t("STUDIO.LIBRARY.SAVE")}
          </span>
        </button>
      )}
      {!props.compact && props.onAnimate && entry.mediaType === "image" && (
        <button
          type="button"
          className={action}
          onClick={() =>
            apply(() =>
              props.onAnimate?.(resolveDemoMediaUrl(entry).posterWebp),
            )
          }
        >
          {t("STUDIO.WORKSPACE.TO_VIDEO")}
        </button>
      )}
    </div>
  );
}

function DemoText(
  props: GalleryProps & { demo: StudioDemo; close?: () => void },
) {
  const t = useTranslations();
  const entry = props.demo;
  const availabilityId = useId();
  return (
    <>
      <DemoModel demo={entry} />
      <div id={availabilityId}>
        <LivePrice modelId={entry.modelId} />
      </div>
      {entry.mediaType === "video" &&
        !resolveDemoMediaUrl(entry).previewVideoUrl && (
          <p className="text-muted-foreground text-xs">
            {t("STUDIO.GALLERY.REFERENCE_NOTE")}
          </p>
        )}
      <DemoActions {...props} availabilityId={availabilityId} />
      <p
        className="border-border bg-muted/40 max-h-52 overflow-y-auto border p-3 text-sm leading-relaxed whitespace-pre-wrap"
        tabIndex={0}
        aria-label={t("STUDIO.COMMON.PROMPT")}
      >
        {entry.prompt[props.locale]}
      </p>
      <div className="flex flex-wrap gap-2">
        <ParamPills pills={studioParamPills(entry.params)} />
      </div>
    </>
  );
}

function DemoCard(
  props: GalleryProps & {
    demo: StudioDemo;
    eager: boolean;
    promptView: boolean;
    hidden: boolean;
  },
) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(props.demo);
  const [failed, setFailed] = useState(false);
  const catalog = useStudioCatalog();
  const entry = props.demo;
  const listed = findStudioModel(catalog.models, entry.modelId);
  const media = resolveDemoMediaUrl(entry);
  const selectedMedia = resolveDemoMediaUrl(selected);
  const related = demosFor(selected.mediaType)
    .filter((demo) => demo.scene === selected.scene && demo.id !== selected.id)
    .slice(0, 3);
  if (!media.posterWebp || failed) return null;
  const action = cn(
    CTA_GHOST,
    FOCUS,
    "h-auto min-h-7 shrink-0 whitespace-nowrap px-2 py-0.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-50",
  );
  return (
    <li
      hidden={props.hidden}
      data-scene={entry.scene}
      className={
        props.workspace || props.promptView
          ? "mb-2.5 break-inside-avoid"
          : "h-full"
      }
    >
      <Dialog
        open={open}
        onOpenChange={(value) => {
          setOpen(value);
          if (value) setSelected(entry);
        }}
      >
        <article
          data-demo-id={entry.id}
          className={cn(
            "group border-border bg-card relative min-w-0 overflow-hidden border",
            props.promptView
              ? "flex items-start gap-4 p-3"
              : !props.workspace && "flex h-full flex-col",
          )}
        >
          <div
            className={cn(
              "relative",
              props.promptView
                ? "w-24 shrink-0 sm:w-36"
                : !props.workspace &&
                    (entry.mediaType === "video"
                      ? "aspect-[16/10] shrink-0 overflow-hidden"
                      : "aspect-[4/3] shrink-0 overflow-hidden"),
            )}
          >
            <DemoPoster
              demo={entry}
              locale={props.locale}
              eager={props.eager}
              crop={!props.workspace && !props.promptView}
              onError={() => setFailed(true)}
            />
            <DialogTrigger
              aria-label={entry.title[props.locale]}
              className={cn("absolute inset-0 cursor-pointer", FOCUS)}
            />
            {entry.mediaType === "video" && (
              <div className="pointer-events-none absolute top-2 right-2 flex max-w-[calc(100%-1rem)] flex-wrap justify-end gap-1">
                <span className="bg-card/95 text-foreground inline-flex items-center gap-1 rounded px-2 py-1 text-xs">
                  <Icon name="play" className="size-3" aria-hidden />
                  {entry.durationSeconds}s · {entry.params.resolution}
                </span>
                {!media.previewVideoUrl && (
                  <span className="bg-card/95 text-foreground rounded px-2 py-1 text-xs">
                    {t("STUDIO.COMMON.COVER_BADGE")}
                  </span>
                )}
              </div>
            )}
          </div>
          {props.promptView ? (
            <div className="grid min-w-0 flex-1 gap-3">
              <DialogTrigger
                className={cn("text-start text-base font-semibold", FOCUS)}
              >
                {entry.title[props.locale]}
              </DialogTrigger>
              <DemoText {...props} demo={entry} />
            </div>
          ) : (
            <div className="border-border bg-card flex flex-1 flex-col gap-1.5 border-t px-2.5 py-2">
              <DialogTrigger
                className={cn(
                  "text-muted-foreground line-clamp-2 text-start text-xs leading-relaxed",
                  FOCUS,
                )}
              >
                {entry.prompt[props.locale]}
              </DialogTrigger>
              <div className="mt-auto flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <DemoModel demo={entry} />
                </div>
                {props.workspace ? (
                  <button
                    type="button"
                    disabled={!listed}
                    title={!listed ? t("STUDIO.COMMON.NOT_LISTED") : undefined}
                    className={action}
                    onClick={() => props.onRecreate?.(entry)}
                  >
                    {t("STUDIO.WORKSPACE.SAME")}
                  </button>
                ) : (
                  <Link
                    href={buildSafeStudioHref({ templateId: entry.id })}
                    prefetch={false}
                    className={action}
                  >
                    {t("STUDIO.COMMON.RECREATE")}
                  </Link>
                )}
              </div>
            </div>
          )}
        </article>
        <DialogContent
          className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl"
          aria-describedby={undefined}
        >
          <div className="h-14 shrink-0 border-b sm:hidden" aria-hidden />
          <div className="min-h-0 overflow-y-auto" data-demo-detail-scroll>
            <div className="grid min-w-0 sm:grid-cols-2">
              <div className="bg-muted flex min-w-0 items-center justify-center p-4">
                {selectedMedia.previewVideoUrl ? (
                  <video
                    key={selected.id}
                    controls
                    playsInline
                    preload="none"
                    src={selectedMedia.previewVideoUrl}
                    poster={selectedMedia.posterWebp}
                    aria-label={selected.alt[props.locale]}
                    className="max-h-[70vh] w-full object-contain"
                  />
                ) : (
                  <DemoPoster
                    demo={selected}
                    locale={props.locale}
                    contain
                    eager
                  />
                )}
              </div>
              <div className="grid min-w-0 content-start gap-4 p-5 pt-12 sm:p-6 sm:pt-12">
                <span className="text-muted-foreground text-xs">
                  {
                    DEMO_SCENES.find((scene) => scene.id === selected.scene)
                      ?.label[props.locale]
                  }
                </span>
                <DialogTitle className="text-xl leading-snug">
                  {selected.title[props.locale]}
                </DialogTitle>
                <DemoText
                  {...props}
                  demo={selected}
                  close={() => setOpen(false)}
                />
                {related.length > 0 && (
                  <div className="space-y-3 border-t pt-4">
                    <h3 className="text-sm font-medium">
                      {t("STUDIO.GALLERY.SIMILAR")}
                    </h3>
                    <div className="flex gap-2">
                      {related.map((demo) => (
                        <button
                          type="button"
                          key={demo.id}
                          onClick={() => setSelected(demo)}
                          aria-label={demo.title[props.locale]}
                          className={cn(
                            "bg-muted h-20 w-20 overflow-hidden",
                            FOCUS,
                          )}
                        >
                          <DemoPoster
                            demo={demo}
                            locale={props.locale}
                            contain
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </li>
  );
}
