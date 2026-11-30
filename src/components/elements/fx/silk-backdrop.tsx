"use client";

import { useEffect, useRef } from "react";

/** Wide woven folds; the CSS ribbons remain visible before the first paint. */
export function SilkBackdrop() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const node = canvas.current;
    if (!node) return;
    const context = node.getContext("2d", { alpha: true });
    if (!context) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let visible = true;
    let phase = 0;
    let previous = 0;
    const paint = (now: number) => {
      if (!visible || document.hidden || node.closest(".dark")) {
        frame = 0;
        return;
      }
      if (previous)
        phase += (Math.min(now - previous, 50) / 26000) * Math.PI * 2;
      previous = now;
      const width = node.clientWidth;
      const height = node.clientHeight;
      const ratio = Math.min(devicePixelRatio || 1, 2);
      if (node.width !== width * ratio || node.height !== height * ratio) {
        node.width = width * ratio;
        node.height = height * ratio;
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      const colors = ["#005EFA", "#22D3EE", "#8B5CF6", "#005EFA"];
      for (let band = 0; band < colors.length; band++) {
        const x = width * (0.48 + band * 0.16);
        const sway = Math.sin(phase + band * 0.6) * 18;
        const thickness = width * (band === 1 ? 0.15 : 0.12);
        context.save();
        context.translate(x + sway, -height * 0.3);
        context.rotate(-0.42);
        const gradient = context.createLinearGradient(0, 0, thickness, 0);
        gradient.addColorStop(0, colors[band]);
        gradient.addColorStop(0.15, band === 2 ? "#FF7A59" : colors[band]);
        gradient.addColorStop(0.38, "#d4f6ff");
        gradient.addColorStop(0.48, colors[band]);
        gradient.addColorStop(0.75, band === 1 ? "#087eae" : "#243b9b");
        gradient.addColorStop(1, colors[band]);
        context.fillStyle = gradient;
        context.beginPath();
        context.moveTo(0, 0);
        context.bezierCurveTo(
          thickness * 1.6,
          height * 0.5,
          -thickness,
          height,
          thickness * 0.5,
          height * 1.8,
        );
        context.lineTo(thickness * 1.5, height * 1.8);
        context.bezierCurveTo(
          0,
          height,
          thickness * 2.6,
          height * 0.5,
          thickness,
          0,
        );
        context.closePath();
        context.fill();
        context.clip();
        // Deterministic fine fibres follow the same fold, without frame noise.
        for (let fibre = 0; fibre < thickness; fibre += 1.2) {
          context.strokeStyle =
            fibre % 3 < 1 ? "rgba(255,255,255,.22)" : "rgba(10,20,80,.12)";
          context.lineWidth = 0.55;
          context.beginPath();
          context.moveTo(fibre, 0);
          context.bezierCurveTo(
            fibre + thickness * 1.6,
            height * 0.5,
            fibre - thickness,
            height,
            fibre + thickness * 0.5,
            height * 1.8,
          );
          context.stroke();
        }
        context.restore();
      }
      node.dataset.ready = "true";
      frame = reduced.matches ? 0 : requestAnimationFrame(paint);
    };
    const resume = () => {
      previous = 0;
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) resume();
      else {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    });
    observer.observe(node);
    const resize = new ResizeObserver(resume);
    resize.observe(node);
    document.addEventListener("visibilitychange", resume);
    reduced.addEventListener("change", resume);
    resume();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      resize.disconnect();
      document.removeEventListener("visibilitychange", resume);
      reduced.removeEventListener("change", resume);
    };
  }, []);
  return (
    <div
      aria-hidden
      className="silk-backdrop pointer-events-none absolute inset-0 overflow-hidden dark:hidden"
    >
      <div className="silk-fallback absolute inset-0" />
      <canvas
        ref={canvas}
        className="absolute inset-0 h-full w-full opacity-0 transition-opacity duration-700 data-[ready=true]:opacity-100"
      />
    </div>
  );
}
