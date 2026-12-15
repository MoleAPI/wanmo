"use client";

import dynamic from "next/dynamic";

// A client module of its own: server components may not use ssr:false.
export const MatrixRainCanvasLazy = dynamic(
  () => import("./matrix-rain-canvas").then((m) => m.MatrixRainCanvas),
  { ssr: false },
);
