"use client";

import { useTheme } from "next-themes";
import { useEffect, useRef } from "react";

// Binary first so the rain reads as data, then hex, half-width katakana (one
// cell wide, unlike the full-width forms) and a few code symbols.
const GLYPHS =
  "0101010110100101" +
  "0123456789ABCDEF" +
  "ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾜﾝ" +
  "<>/{}[]=+*:;$#_";

const CELL_W = 24;
const CELL_H = 20;
const FONT_PX = 15;
const MOBILE_BREAKPOINT = 768;

// One tick moves the fastest drops one cell. A fixed step keeps the fade rate
// independent of the display refresh rate.
const TICK_MS = 48;
// Share of alpha removed per tick. Below ~0.05 the 8-bit alpha channel stops
// decaying and leaves a permanent haze of old glyphs.
const FADE = 0.065;
// Off-screen wait before a column falls again, in screen heights. This is what
// keeps the rain sparse: most columns are empty at any moment.
const GAP_DESKTOP = 1.7;
const GAP_MOBILE = 2.8;
const MAX_DPR = 2;

type Palette = { head: string; trail: readonly string[] };

const DARK: Palette = { head: "#a7f3d0", trail: ["#00ff88", "#10b981"] };
const LIGHT: Palette = { head: "#047857", trail: ["#059669", "#10b981"] };

type Column = {
  row: number;
  period: number;
  wait: number;
  tone: number;
  prev: string;
};

function glyph(): string {
  return GLYPHS[Math.floor(Math.random() * GLYPHS.length)] ?? "0";
}

export function MatrixRainCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const resolvedTheme = useTheme().resolvedTheme;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const palette = resolvedTheme === "dark" ? DARK : LIGHT;
    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const fontFamily = getComputedStyle(canvas).fontFamily || "monospace";

    let width = 0;
    let height = 0;
    let rows = 0;
    let columns: Column[] = [];
    let rafId = 0;
    let lastTick = 0;
    let startHandle = 0;
    let resizeTimer: ReturnType<typeof setTimeout> | undefined;
    let dprQuery: MediaQueryList | undefined;

    const gap = () =>
      window.innerWidth < MOBILE_BREAKPOINT ? GAP_MOBILE : GAP_DESKTOP;

    const respawn = (col: Column, initial: boolean) => {
      // Initial drops start anywhere, including on screen, so the first frames
      // are not an empty canvas followed by one synchronized wave.
      col.row = initial
        ? Math.floor(rows - Math.random() * rows * (1 + gap()))
        : -1 - Math.floor(Math.random() * rows * gap());
      col.period = 1 + Math.floor(Math.random() * 3);
      col.wait = 1 + Math.floor(Math.random() * col.period);
      col.tone = Math.floor(Math.random() * palette.trail.length);
      col.prev = "";
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      width = window.innerWidth;
      height = window.innerHeight;
      rows = Math.ceil(height / CELL_H);
      // Explicit CSS size: a mobile URL bar that shrinks the viewport must
      // crop the bitmap, not squash it.
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = `${FONT_PX}px ${fontFamily}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      columns = Array.from({ length: Math.ceil(width / CELL_W) }, () => {
        const col: Column = { row: 0, period: 1, wait: 1, tone: 0, prev: "" };
        respawn(col, true);
        return col;
      });
    };

    const tick = () => {
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = `rgba(0,0,0,${FADE})`;
      ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = "source-over";

      for (let i = 0; i < columns.length; i++) {
        const col = columns[i];
        if (!col) continue;
        col.wait -= 1;
        if (col.wait > 0) continue;
        col.wait = col.period;

        const x = i * CELL_W + CELL_W / 2;
        if (col.prev && col.row >= 0) {
          // The old head becomes the first trail cell: repaint it in the
          // trail colour or the pale head tint stays baked into the tail.
          ctx.clearRect(i * CELL_W, col.row * CELL_H, CELL_W, CELL_H);
          ctx.fillStyle = palette.trail[col.tone] ?? palette.head;
          ctx.fillText(col.prev, x, col.row * CELL_H + CELL_H / 2);
        }

        col.row += 1;
        if (col.row > rows) {
          respawn(col, false);
          continue;
        }
        if (col.row < 0) continue;

        col.prev = glyph();
        ctx.fillStyle = palette.head;
        ctx.fillText(col.prev, x, col.row * CELL_H + CELL_H / 2);
      }
    };

    // Reduced motion: one still frame of short, already-faded runs.
    const drawStatic = () => {
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < columns.length; i++) {
        if (Math.random() > 0.3) continue;
        const length = 4 + Math.floor(Math.random() * 8);
        const head = Math.floor(Math.random() * (rows + length));
        const x = i * CELL_W + CELL_W / 2;
        const tone = Math.floor(Math.random() * palette.trail.length);
        for (let n = 0; n < length; n++) {
          const row = head - n;
          if (row < 0 || row >= rows) continue;
          ctx.globalAlpha = n === 0 ? 0.9 : 0.7 * (1 - n / length);
          ctx.fillStyle =
            n === 0 ? palette.head : (palette.trail[tone] ?? palette.head);
          ctx.fillText(glyph(), x, row * CELL_H + CELL_H / 2);
        }
      }
      ctx.globalAlpha = 1;
    };

    const frame = (now: number) => {
      rafId = requestAnimationFrame(frame);
      if (now - lastTick < TICK_MS) return;
      // After a long stall run one tick, never a catch-up burst.
      lastTick = now - lastTick > TICK_MS * 4 ? now : lastTick + TICK_MS;
      tick();
    };

    const stop = () => {
      cancelAnimationFrame(rafId);
      rafId = 0;
    };

    const play = () => {
      stop();
      if (reducedQuery.matches) {
        drawStatic();
        return;
      }
      if (document.visibilityState === "hidden") return;
      lastTick = performance.now();
      rafId = requestAnimationFrame(frame);
    };

    const rebuild = () => {
      resize();
      play();
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") stop();
      else if (!reducedQuery.matches && rafId === 0) play();
    };

    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        // Mobile browsers fire resize as the URL bar slides. Same width and a
        // viewport no taller than the bitmap means nothing needs redrawing.
        if (window.innerWidth === width && window.innerHeight <= height) return;
        rebuild();
      }, 150);
    };

    // Dragging the window to a display with another pixel ratio fires no
    // resize, and a query only matches one ratio, so re-arm after each change.
    const onDprChange = () => {
      watchDpr();
      rebuild();
    };
    const watchDpr = () => {
      dprQuery?.removeEventListener("change", onDprChange);
      dprQuery = window.matchMedia(
        `(resolution: ${window.devicePixelRatio || 1}dppx)`,
      );
      dprQuery.addEventListener("change", onDprChange);
    };

    const start = () => {
      startHandle = 0;
      rebuild();
      canvas.dataset.ready = "true";
      document.addEventListener("visibilitychange", onVisibilityChange);
      window.addEventListener("resize", onResize);
      reducedQuery.addEventListener("change", rebuild);
      watchDpr();
    };

    // Yield to hydration and first paint; the rain is decoration.
    const idle = typeof window.requestIdleCallback === "function";
    startHandle = idle
      ? window.requestIdleCallback(start, { timeout: 1200 })
      : window.setTimeout(start, 200);

    return () => {
      if (startHandle !== 0) {
        if (idle) window.cancelIdleCallback(startHandle);
        else window.clearTimeout(startHandle);
      }
      stop();
      clearTimeout(resizeTimer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("resize", onResize);
      reducedQuery.removeEventListener("change", rebuild);
      dprQuery?.removeEventListener("change", onDprChange);
    };
  }, [resolvedTheme]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="matrix-rain-canvas absolute top-0 left-0 font-mono"
    />
  );
}
