import { expect, test } from "bun:test";
import { observeAnimationActivity } from "./use-animation-active";

test("animation activity pauses offscreen and hidden, resumes, and cleans up", () => {
  const previousDocument = globalThis.document;
  const previousObserver = globalThis.IntersectionObserver;
  let intersect: (entries: { isIntersecting: boolean }[]) => void = () => {};
  let visibility = () => {};
  let disconnected = false;
  let removed = false;
  const states: boolean[] = [];
  const doc = {
    visibilityState: "visible",
    addEventListener: (_: string, callback: () => void) => {
      visibility = callback;
    },
    removeEventListener: (_: string, callback: () => void) => {
      removed = callback === visibility;
    },
  };
  Object.assign(globalThis, {
    document: doc,
    IntersectionObserver: class {
      constructor(callback: typeof intersect) {
        intersect = callback;
      }
      observe() {}
      disconnect() {
        disconnected = true;
      }
    },
  });
  try {
    const stop = observeAnimationActivity({} as Element, (active) =>
      states.push(active),
    );
    intersect([{ isIntersecting: true }]);
    intersect([{ isIntersecting: false }]);
    doc.visibilityState = "hidden";
    intersect([{ isIntersecting: true }]);
    doc.visibilityState = "visible";
    visibility();
    expect(states).toEqual([true, false, false, true]);
    stop();
    expect(disconnected && removed).toBe(true);
  } finally {
    Object.assign(globalThis, {
      document: previousDocument,
      IntersectionObserver: previousObserver,
    });
  }
});
