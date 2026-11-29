"use client";

import { useWanmoPalette, type WanmoPalette } from "@/lib/theme/wanmo-palette";
import { useTheme } from "next-themes";
import { useEffect, useRef } from "react";

const GLYPHS =
  "0101010110100101" +
  "0123456789ABCDEF" +
  "ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾜﾝ" +
  "<>/{}[]=+*:;$#_";

const CELL_W_DESKTOP = 24;
const CELL_W_MOBILE = 30;
const CELL_H = 20;
const FONT_PX = 15;
const MOBILE_BREAKPOINT = 768;

const TICK_MS = 48;
const FADE = 0.065;
const GAP_DESKTOP = 1.7;
const GAP_MOBILE = 2.8;
const MAX_DPR_DESKTOP = 2;
const MAX_DPR_MOBILE = 1.5;

type Palette = { head: string; trail: readonly string[] };

const RAIN_PALETTES: Record<WanmoPalette, { dark: Palette; light: Palette }> = {
  mono: {
    dark: { head: "#f4f4f5", trail: ["#a1a1aa", "#71717a"] },
    light: { head: "#18181b", trail: ["#52525b", "#71717a"] },
  },
  blue: {
    dark: { head: "#bfdbfe", trail: ["#005efa", "#3b82f6"] },
    light: { head: "#03194a", trail: ["#005efa", "#2563eb"] },
  },
  green: {
    dark: { head: "#a7f3d0", trail: ["#00ff88", "#10b981"] },
    light: { head: "#047857", trail: ["#059669", "#10b981"] },
  },
};

type Column = {
  row: number;
  period: number;
  wait: number;
  tone: number;
  prev: string;
};

type NavigatorWithConnection = Navigator & {
  connection?: { saveData?: boolean };
};

function glyph(): string {
  return GLYPHS[Math.floor(Math.random() * GLYPHS.length)] ?? "0";
}

function isLowPowerDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as NavigatorWithConnection;
  if (nav.connection?.saveData) return true;
  if (
    typeof navigator.hardwareConcurrency === "number" &&
    navigator.hardwareConcurrency <= 4
  ) {
    return true;
  }
  return false;
}

export function MatrixRainCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const resolvedTheme = useTheme().resolvedTheme;
  const [wanmoPalette] = useWanmoPalette();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const paletteSet = RAIN_PALETTES[wanmoPalette] ?? RAIN_PALETTES.mono;
    const palette =
      resolvedTheme === "dark" ? paletteSet.dark : paletteSet.light;
    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const fontFamily = getComputedStyle(canvas).fontFamily || "monospace";
    const lowPower = isLowPowerDevice();

    let width = 0;
    let height = 0;
    let cellW = CELL_W_DESKTOP;
    let rows = 0;
    let columns: Column[] = [];
    let rafId = 0;
    let lastTick = 0;
    let startHandle = 0;
    let resizeTimer: ReturnType<typeof setTimeout> | undefined;
    let dprQuery: MediaQueryList | undefined;

    const isMobile = () => window.innerWidth < MOBILE_BREAKPOINT;
    const gap = () => (isMobile() ? GAP_MOBILE : GAP_DESKTOP);

    const respawn = (col: Column, initial: boolean) => {
      col.row = initial
        ? Math.floor(rows - Math.random() * rows * (1 + gap()))
        : -1 - Math.floor(Math.random() * rows * gap());
      col.period = 1 + Math.floor(Math.random() * 3);
      col.wait = 1 + Math.floor(Math.random() * col.period);
      col.tone = Math.floor(Math.random() * palette.trail.length);
      col.prev = "";
    };

    const resize = () => {
      const mobile = isMobile();
      const maxDpr = mobile ? MAX_DPR_MOBILE : MAX_DPR_DESKTOP;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      cellW = mobile ? CELL_W_MOBILE : CELL_W_DESKTOP;
      width = window.innerWidth;
      height = window.innerHeight;
      rows = Math.ceil(height / CELL_H);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = `${FONT_PX}px ${fontFamily}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      columns = Array.from({ length: Math.ceil(width / cellW) }, () => {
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

        const x = i * cellW + cellW / 2;
        if (col.prev && col.row >= 0) {
          ctx.clearRect(i * cellW, col.row * CELL_H, cellW, CELL_H);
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

    const drawStatic = () => {
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < columns.length; i++) {
        if (Math.random() > 0.3) continue;
        const length = 4 + Math.floor(Math.random() * 8);
        const head = Math.floor(Math.random() * (rows + length));
        const x = i * cellW + cellW / 2;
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
      lastTick = now - lastTick > TICK_MS * 4 ? now : lastTick + TICK_MS;
      tick();
    };

    const stop = () => {
      cancelAnimationFrame(rafId);
      rafId = 0;
    };

    const play = () => {
      stop();
      if (reducedQuery.matches || lowPower) {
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
      else if (!reducedQuery.matches && !lowPower && rafId === 0) play();
    };

    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (window.innerWidth === width && window.innerHeight <= height) return;
        rebuild();
      }, 150);
    };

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
  }, [resolvedTheme, wanmoPalette]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="matrix-rain-canvas absolute top-0 left-0 font-mono"
    />
  );
}
