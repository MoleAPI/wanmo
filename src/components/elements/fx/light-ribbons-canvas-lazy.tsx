"use client";

import dynamic from "next/dynamic";

// A client module of its own: server components may not use ssr:false.
export const LightRibbonsCanvasLazy = dynamic(
  () => import("./light-ribbons-canvas").then((m) => m.LightRibbonsCanvas),
  { ssr: false },
);
