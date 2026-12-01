"use client";

import { useEffect, useRef } from "react";
import { SILK_PALETTES, silkRunMode, type SilkPalette } from "@/lib/theme/silk";

const smooth = (a: number, b: number, x: number) => {
  const p = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return p * p * (3 - 2 * p);
};

export default function SilkCanvas({ palette }: { palette: SilkPalette }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const node = canvas.current;
    if (!node) return;
    const ctx = node.getContext("2d");
    if (!ctx) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    let frame = 0;
    let previous = 0;
    let elapsed = 0;
    let phase = 0;
    const paint = (now: number) => {
      frame = 0;
      const mode = silkRunMode(
        "light",
        reduced.matches,
        visible,
        document.hidden,
      );
      if (mode === "paused") {
        previous = 0;
        return;
      }
      const delta = previous ? Math.min(now - previous, 100) : 0;
      if (mode === "animated" && previous && delta < 1000 / 30 - 1) {
        frame = requestAnimationFrame(paint);
        return;
      }
      previous = now;
      elapsed += delta;
      const progress = mode === "static" ? 1 : Math.min(elapsed / 2000, 1);
      phase += (delta / 36000) * Math.PI * 2 * smooth(0, 1, progress);
      const w = node.clientWidth,
        h = node.clientHeight;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      if (
        node.width !== Math.round(w * dpr) ||
        node.height !== Math.round(h * dpr)
      ) {
        node.width = Math.round(w * dpr);
        node.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const colors = SILK_PALETTES[palette];
      const gradient = ctx.createLinearGradient(0, 0, w, 0);
      // The copy and buttons stay quiet; the warm glint occupies only the crossing.
      [
        [0, colors[0]],
        [0.3, colors[1]],
        [0.55, colors[2]],
        [0.59, colors[2]],
        [0.65, colors[4]],
        [0.71, colors[3]],
        [1, colors[3]],
      ].forEach(([at, color]) =>
        gradient.addColorStop(Number(at), String(color)),
      );
      const point = (u: number, s: number) => {
        const theta = Math.PI * smooth(0.22, 1, u) + 0.1 * Math.sin(phase);
        const depth = s * Math.sin(theta);
        return [
          u * w + depth * 22,
          h * (0.5 + 0.12 * Math.sin(u * Math.PI * 1.1 + phase)) +
            s * h * 0.32 * Math.cos(theta) +
            depth * h * 0.08,
        ];
      };
      const path = (s: number, reverse = false) => {
        for (let j = 0; j <= 120; j++) {
          const u = reverse ? 1 - j / 120 : j / 120;
          const [x, y] = point(u, s);
          if (j === 0 && !reverse) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
      };
      ctx.save();
      // A soft travelling mask unfolds the cloth without a straight reveal edge.
      const reveal = ctx.createLinearGradient(0, 0, w, 0);
      const end = 0.04 + progress * 1.2;
      reveal.addColorStop(0, "#fff");
      reveal.addColorStop(Math.min(1, Math.max(0, end - 0.2)), "#fff");
      reveal.addColorStop(Math.min(1, end), "transparent");
      reveal.addColorStop(1, progress === 1 ? "#fff" : "transparent");
      ctx.fillStyle = gradient;
      ctx.globalAlpha = 0.09;
      ctx.beginPath();
      path(-0.5);
      path(0.5, true);
      ctx.closePath();
      ctx.fill();
      const glow = ctx.createRadialGradient(
        w * 0.61,
        h * 0.6,
        0,
        w * 0.61,
        h * 0.6,
        h * 0.18,
      );
      glow.addColorStop(0, colors[4]);
      glow.addColorStop(1, "transparent");
      ctx.fillStyle = glow;
      ctx.globalAlpha = 0.12;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = gradient;
      ctx.lineWidth = 1.3;
      const count = w < 640 ? 48 : 72;
      for (let i = 0; i < count; i++) {
        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        path(i / (count - 1) - 0.5);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "destination-in";
      ctx.fillStyle = reveal;
      ctx.fillRect(0, 0, w, h);
      const quiet = ctx.createLinearGradient(0, 0, w, 0);
      quiet.addColorStop(0, "rgba(0,0,0,.16)");
      quiet.addColorStop(0.43, "rgba(0,0,0,.22)");
      quiet.addColorStop(0.58, "#000");
      quiet.addColorStop(1, "#000");
      ctx.fillStyle = quiet;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
      node.dataset.ready = "true";
      if (mode === "animated") frame = requestAnimationFrame(paint);
    };
    const resume = () => {
      previous = 0;
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible) resume();
        else {
          cancelAnimationFrame(frame);
          frame = 0;
          previous = 0;
        }
      },
      { threshold: 0.1 },
    );
    observer.observe(node);
    const resize = new ResizeObserver(resume);
    resize.observe(node);
    document.addEventListener("visibilitychange", resume);
    reduced.addEventListener("change", resume);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      resize.disconnect();
      document.removeEventListener("visibilitychange", resume);
      reduced.removeEventListener("change", resume);
    };
  }, [palette]);
  return (
    <div
      aria-hidden
      className="silk-backdrop pointer-events-none absolute overflow-hidden"
    >
      <canvas ref={canvas} className="h-full w-full" />
    </div>
  );
}
