"use client";

import Image from "next/image";
import { useRef } from "react";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/icon";
import { docImageWidth } from "./doc-image-size";

export function DocImage(props: {
  src: string;
  alt: string;
  width: number;
  height: number;
  natural?: boolean;
  priority?: boolean;
  sizes?: string;
}) {
  const t = useTranslations();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const maxWidth = docImageWidth(props.width, props.height);
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="group focus-visible:outline-primary relative block w-full cursor-zoom-in rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4"
        style={{ maxWidth }}
        onClick={() => dialog.current?.showModal()}
      >
        <Image
          src={props.src}
          alt={props.alt}
          width={props.width}
          height={props.height}
          priority={props.priority}
          sizes={
            props.sizes ??
            (typeof maxWidth === "number"
              ? `(max-width: ${maxWidth}px) 100vw, ${maxWidth}px`
              : "100vw")
          }
          className="border-border h-auto w-full rounded-lg border"
        />
        <span
          aria-hidden
          className="bg-background/90 text-primary absolute right-2 bottom-2 rounded p-1.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
        >
          <Icon name="zoom-in" className="size-4" />
        </span>
      </button>
      <dialog
        ref={dialog}
        aria-label={props.alt}
        className="border-border bg-background text-foreground m-auto max-h-[94vh] max-w-[96vw] overflow-auto rounded-lg border p-3 backdrop:bg-black/70"
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
        onClose={() => trigger.current?.focus()}
      >
        <div className="sticky top-0 left-0 z-10 mb-2 flex w-full justify-end">
          <button
            type="button"
            autoFocus
            aria-label={t("COMMON.CLOSE")}
            onClick={() => dialog.current?.close()}
            className="bg-background border-border flex size-9 cursor-pointer items-center justify-center rounded-md border"
          >
            <Icon name="x" className="size-5" />
          </button>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={props.src}
          alt={props.alt}
          width={props.width}
          height={props.height}
          className="block h-auto max-w-none"
        />
      </dialog>
    </>
  );
}
