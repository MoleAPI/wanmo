/**
 * Plain (non-client) helpers for ScrambleRotate, so the server-rendered hero
 * can split its translated list before handing the words to the client
 * component. A function exported from a "use client" module cannot be called
 * on the server.
 */

/** Splits a translated "A,B,C,D" list into trimmed, non-empty phrases. */
export function rotateWords(list: string): string[] {
  return list
    .split(",")
    .map((w) => w.trim())
    .filter(Boolean);
}

export const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
