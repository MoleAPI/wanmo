import { flushSync } from "react-dom";

export function createThemeTransitionCss(
  x: number,
  y: number,
  width: number,
  height: number,
): string {
  const radius = Math.ceil(
    Math.hypot(Math.max(x, width - x), Math.max(y, height - y)),
  );
  return `
    ::view-transition-group(root) { animation: none; }
    ::view-transition-image-pair(root) { isolation: auto; }
    ::view-transition-old(root) { animation: none; mix-blend-mode: normal; z-index: 0; }
    ::view-transition-new(root) {
      mix-blend-mode: normal;
      z-index: 1;
      animation: theme-reveal 380ms cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    @keyframes theme-reveal {
      from { clip-path: circle(0px at ${x}px ${y}px); }
      to { clip-path: circle(${radius}px at ${x}px ${y}px); }
    }
    @media (prefers-reduced-motion: reduce) {
      ::view-transition-old(root), ::view-transition-new(root) { animation: none; }
    }
  `;
}

export function applyThemeWithTransition(
  theme: string,
  setTheme: (theme: string) => void,
  trigger?: HTMLElement | { currentTarget: EventTarget | null } | null,
) {
  if (
    !document.startViewTransition ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    setTheme(theme);
    return;
  }
  const element =
    trigger && "currentTarget" in trigger ? trigger.currentTarget : trigger;
  const rect =
    element instanceof HTMLElement ? element.getBoundingClientRect() : null;
  const x = rect ? rect.left + rect.width / 2 : window.innerWidth - 48;
  const y = rect ? rect.top + rect.height / 2 : 28;
  let style = document.getElementById("theme-transition-styles");
  if (!style) {
    style = document.createElement("style");
    style.id = "theme-transition-styles";
    document.head.appendChild(style);
  }
  style.textContent = createThemeTransitionCss(
    x,
    y,
    window.innerWidth,
    window.innerHeight,
  );
  document.startViewTransition(() => {
    flushSync(() => setTheme(theme));
  });
}
