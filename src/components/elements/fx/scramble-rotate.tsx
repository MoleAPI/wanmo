"use client";

import { useEffect, useState } from "react";
import { ScrambleText } from "./scramble-text";

interface ScrambleRotateProps {
  words: string[];
  intervalMs?: number;
  className?: string;
}

export function ScrambleRotate(props: ScrambleRotateProps) {
  const intervalMs = props.intervalMs ?? 2400;
  const [index, setIndex] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      setReducedMotion(query.matches);
      if (query.matches) setIndex(0);
    };
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (reducedMotion || props.words.length <= 1) return;
    const id = setInterval(() => {
      setIndex((i) => (i + 1) % props.words.length);
    }, intervalMs);
    return () => clearInterval(id);
  }, [props.words.length, intervalMs, reducedMotion]);

  const current = props.words[reducedMotion ? 0 : index] ?? props.words[0] ?? "";
  if (reducedMotion) {
    return <span className={props.className}>{current}</span>;
  }
  return <ScrambleText text={current} className={props.className} />;
}
