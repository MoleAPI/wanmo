"use client";

import { useAnimationActive } from "@/hooks/ui/use-animation-active";
import { pick } from "@/lib/utils/base";

import { useEffect, useRef, useState } from "react";

const LATIN_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const CJK_CHARS = "アイウエオカキクケコサシスセソタチツテトナニヌネノ01";

function isWideChar(ch: string | undefined): boolean {
  if (!ch) return false;
  const code = ch.codePointAt(0) ?? 0;
  return code >= 0x2e80;
}

function randomGlyph(target: string | undefined): string {
  if (target === " ") return " ";
  return pick(isWideChar(target) ? CJK_CHARS : LATIN_CHARS) ?? "";
}

interface ScrambleTextProps {
  text: string;
  className?: string;
}

export function ScrambleText(props: ScrambleTextProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const active = useAnimationActive(ref);
  const [displayed, setDisplayed] = useState<string[]>(() =>
    props.text.split(""),
  );
  const [settled, setSettled] = useState(0);
  const settledRef = useRef(0);

  useEffect(() => {
    settledRef.current = 0;
    const totalLetters = props.text.length;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset animation state when text changes
    setSettled(0);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- size buffer to current word length, dropping stale tail chars
    setDisplayed(() =>
      Array.from({ length: totalLetters }, (_, i) =>
        randomGlyph(props.text[i]),
      ),
    );
  }, [props.text]);

  useEffect(() => {
    if (!active) return;
    const totalLetters = props.text.length;
    const scrambleInterval = setInterval(() => {
      const s = settledRef.current;
      if (s >= totalLetters) return;
      setDisplayed((prev) => {
        const next = prev.slice(0, totalLetters);
        while (next.length < totalLetters) next.push("");
        for (let i = s; i < totalLetters; i++) {
          next[i] = randomGlyph(props.text[i]);
        }
        return next;
      });
    }, 40);

    const settleInterval = setInterval(() => {
      const s = settledRef.current;
      if (s >= totalLetters) {
        clearInterval(settleInterval);
        clearInterval(scrambleInterval);
        return;
      }
      settledRef.current = s + 1;
      setSettled(s + 1);
      setDisplayed((prev) => {
        const next = prev.slice(0, totalLetters);
        while (next.length < totalLetters) next.push("");
        next[s] = props.text[s] ?? "";
        return next;
      });
    }, 80);

    return () => {
      clearInterval(scrambleInterval);
      clearInterval(settleInterval);
    };
  }, [props.text, active]);

  if (settled >= props.text.length) {
    return (
      <span ref={ref} className={props.className}>
        {props.text}
      </span>
    );
  }

  return (
    <span ref={ref} className={props.className} aria-label={props.text}>
      {displayed.map((char, i) => {
        const wide = isWideChar(props.text[i]);
        return (
          <span
            key={i}
            className={[
              "inline-block",
              wide ? "w-[1em] text-center" : "",
              i < settled ? "transition-opacity duration-150" : "opacity-60",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            {char || "\u00A0"}
          </span>
        );
      })}
    </span>
  );
}
