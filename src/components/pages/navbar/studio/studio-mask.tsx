"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";

export function StudioMask({
  url,
  onChange,
}: {
  url: string;
  onChange: (mask: string | undefined) => void;
}) {
  const t = useTranslations();
  const canvas = useRef<HTMLCanvasElement>(null);
  const history = useRef<ImageData[]>([]);
  const drawing = useRef<{ x: number; y: number } | null>(null);
  const [brush, setBrush] = useState(32);
  const [canUndo, setCanUndo] = useState(false);
  const sync = () => {
    const layer = canvas.current;
    if (!layer) return;
    const mask = document.createElement("canvas");
    mask.width = layer.width;
    mask.height = layer.height;
    const ctx = mask.getContext("2d");
    if (!ctx) return;
    ctx.fillRect(0, 0, mask.width, mask.height);
    ctx.globalCompositeOperation = "destination-out";
    ctx.drawImage(layer, 0, 0);
    onChange(mask.toDataURL("image/png"));
  };
  return (
    <details className="mt-2 text-sm">
      <summary className="cursor-pointer py-2">{t("STUDIO.V2.MASK")}</summary>
      <div className="relative w-full overflow-hidden border">
        {/* eslint-disable-next-line @next/next/no-img-element -- local reference establishes the mask dimensions. */}
        <img
          src={url}
          alt={t("STUDIO.COMMON.REFERENCE")}
          className="block h-auto w-full"
          onLoad={(e) => {
            if (canvas.current) {
              canvas.current.width = e.currentTarget.naturalWidth;
              canvas.current.height = e.currentTarget.naturalHeight;
            }
          }}
        />
        <canvas
          ref={canvas}
          aria-label={t("STUDIO.V2.MASK")}
          className="absolute inset-0 h-full w-full touch-none"
          onPointerDown={(e) => {
            const layer = e.currentTarget,
              ctx = layer.getContext("2d");
            if (!ctx || !layer.width || !layer.height) return;
            history.current = [
              ctx.getImageData(0, 0, layer.width, layer.height),
            ];
            setCanUndo(true);
            layer.setPointerCapture(e.pointerId);
            const bounds = layer.getBoundingClientRect();
            const x = ((e.clientX - bounds.left) * layer.width) / bounds.width,
              y = ((e.clientY - bounds.top) * layer.height) / bounds.height;
            drawing.current = { x, y };
            ctx.fillStyle = "#ef4444";
            ctx.beginPath();
            ctx.arc(
              x,
              y,
              (brush * layer.width) / bounds.width / 2,
              0,
              Math.PI * 2,
            );
            ctx.fill();
          }}
          onPointerMove={(e) => {
            if (!drawing.current) return;
            const layer = e.currentTarget,
              ctx = layer.getContext("2d"),
              bounds = layer.getBoundingClientRect();
            if (!ctx) return;
            const x = ((e.clientX - bounds.left) * layer.width) / bounds.width,
              y = ((e.clientY - bounds.top) * layer.height) / bounds.height;
            ctx.strokeStyle = "#ef4444";
            ctx.lineWidth = (brush * layer.width) / bounds.width;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(drawing.current.x, drawing.current.y);
            ctx.lineTo(x, y);
            ctx.stroke();
            drawing.current = { x, y };
          }}
          onPointerUp={() => {
            if (drawing.current) sync();
            drawing.current = null;
          }}
          onPointerCancel={() => {
            if (drawing.current) sync();
            drawing.current = null;
          }}
        />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-xs">
          {t("STUDIO.V2.BRUSH")}
          <input
            type="range"
            min={4}
            max={128}
            value={brush}
            onChange={(e) => setBrush(Number(e.target.value))}
          />
        </label>
        <button
          type="button"
          className="min-h-9 text-xs"
          disabled={!canUndo}
          onClick={() => {
            const previous = history.current.pop();
            if (previous)
              canvas.current?.getContext("2d")?.putImageData(previous, 0, 0);
            setCanUndo(history.current.length > 0);
            if (
              previous?.data.some(
                (value, index) => index % 4 === 3 && value > 0,
              )
            )
              sync();
            else onChange(undefined);
          }}
        >
          {t("STUDIO.PROMPT_TOOLS.UNDO")}
        </button>
        <button
          type="button"
          className="min-h-9 text-xs"
          onClick={() => {
            const layer = canvas.current;
            if (layer)
              layer
                .getContext("2d")
                ?.clearRect(0, 0, layer.width, layer.height);
            history.current = [];
            setCanUndo(false);
            onChange(undefined);
          }}
        >
          {t("STUDIO.WORKSPACE.CLEAR")}
        </button>
      </div>
    </details>
  );
}
