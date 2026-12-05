"use client";

import { useMediaQuery } from "@/hooks/ui/use-media-query";
import { useAnimationActive } from "@/hooks/ui/use-animation-active";
import { cn } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";
import { REDUCED_MOTION } from "./rotate-words";
import { ScrambleText } from "./scramble-text";

export const SCRAMBLE_ROTATE_INTERVAL_MS = 2800;

interface ScrambleRotateProps {
  words: readonly string[];
  intervalMs?: number;
  className?: string;
}

/**
 * The hero's rotating second line (spec v2.4 §1): steps through `words`,
 * decoding each new one through ScrambleText.
 *
 * Hydration (React #418): the server and the first client render both show
 * `words[0]` as plain text, no glyph noise and no random state. The timer
 * starts in an effect, after hydration, and the first scramble only plays on
 * the first step, so nothing random ever reaches the server HTML.
 *
 * Reduced motion pins the first phrase: no timer, no scramble, and it
 * follows the setting if it changes while the page is open. Screen readers get every
 * phrase once from a stable sr-only copy; the animated span is aria-hidden so
 * nothing is announced on each step.
 */
export function ScrambleRotate(props: ScrambleRotateProps) {
  const intervalMs = props.intervalMs ?? SCRAMBLE_ROTATE_INTERVAL_MS;
  const count = props.words.length;
  // False on the server and during hydration (useSyncExternalStore), so the
  // reduced-motion branch never changes the hydrated HTML.
  const reduced = useMediaQuery(REDUCED_MOTION);
  const ref = useRef<HTMLSpanElement>(null);
  const active = useAnimationActive(ref);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (count <= 1 || reduced || !active) return;
    const id = setInterval(() => setStep((s) => s + 1), intervalMs);
    return () => clearInterval(id);
  }, [count, intervalMs, reduced, active]);

  const index = reduced ? 0 : step % Math.max(count, 1);
  const current = props.words[index] ?? "";

  return (
    <>
      <span className="sr-only">{props.words.join(" ")}</span>
      <span
        aria-hidden
        ref={ref}
        data-scramble-rotate=""
        className={cn("whitespace-nowrap", props.className)}
      >
        {reduced || step === 0 ? current : <ScrambleText text={current} />}
      </span>
    </>
  );
}
