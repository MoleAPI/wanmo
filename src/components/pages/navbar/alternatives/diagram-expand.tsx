"use client";

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import type { ReactNode } from "react";

/** "View larger" for the C04 drawing: the same SVG in a wide dialog. The
 *  dialog content mounts only while open, so the page holds one copy. */
export function DiagramExpand(props: {
  title: string;
  expandLabel: string;
  closeLabel: string;
  children: ReactNode;
}) {
  return (
    <Dialog>
      <DialogTrigger className="matrix-cta-ghost inline-flex h-9 items-center gap-2 px-3 text-sm font-medium">
        <Icon name="maximize-2" className="size-4" aria-hidden />
        {props.expandLabel}
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="bg-background max-h-[90svh] gap-4 overflow-auto rounded-none p-4 sm:max-w-[min(1400px,calc(100vw-2rem))] sm:p-6"
      >
        <div className="flex items-center justify-between gap-4">
          <DialogTitle className="text-foreground text-base font-semibold">
            {props.title}
          </DialogTitle>
          <DialogClose className="matrix-cta-ghost inline-flex h-9 shrink-0 items-center gap-2 px-3 text-sm font-medium">
            <Icon name="x" className="size-4" aria-hidden />
            {props.closeLabel}
          </DialogClose>
        </div>
        <div className="overflow-x-auto">{props.children}</div>
      </DialogContent>
    </Dialog>
  );
}
