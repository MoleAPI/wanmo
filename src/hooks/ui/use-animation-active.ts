"use client";

import { useEffect, useState, type RefObject } from "react";

export function observeAnimationActivity(
  element: Element,
  onChange: (active: boolean) => void,
) {
  let intersecting = false;
  const update = () =>
    onChange(intersecting && document.visibilityState === "visible");
  const observer = new IntersectionObserver((entries) => {
    intersecting = entries.at(-1)?.isIntersecting ?? false;
    update();
  });
  observer.observe(element);
  document.addEventListener("visibilitychange", update);
  return () => {
    observer.disconnect();
    document.removeEventListener("visibilitychange", update);
  };
}

export function useAnimationActive(ref: RefObject<Element | null>) {
  const [active, setActive] = useState(false);
  useEffect(() => {
    if (ref.current) return observeAnimationActivity(ref.current, setActive);
  }, [ref]);
  return active;
}
