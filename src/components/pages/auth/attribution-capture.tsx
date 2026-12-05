"use client";

import {
  captureAttribution,
  CLICK_ID_PRIORITY,
  UTM_KEYS,
} from "@/lib/attribution";
import { usePathname } from "next/navigation";
import { parseAsString, useQueryStates } from "nuqs";
import { useEffect } from "react";

const SIGNAL_PARAMS = Object.fromEntries(
  [...UTM_KEYS, ...CLICK_ID_PRIORITY].map((key) => [key, parseAsString]),
);

// document.referrer survives client-side navigation, so only the first capture
// of a page load may read it (see captureAttribution).
let referrerConsumed = false;

/** Test hook: a fresh page load. */
export function resetAttributionCaptureForTests() {
  referrerConsumed = false;
}

/**
 * Records first/last-touch attribution into the wanmo_attr cookie on landing
 * and on each navigation. READ-ONLY on the URL: it must never strip utm_* or
 * click ids, Umami loads later and reads them from the address bar. Only
 * AffiliateCapture cleans its own `aff` param.
 */
export function AttributionCapture() {
  const pathname = usePathname();
  const [signals] = useQueryStates(SIGNAL_PARAMS);
  const signalKey = JSON.stringify(signals);

  useEffect(() => {
    const useReferrer = !referrerConsumed;
    referrerConsumed = true;
    captureAttribution({ useReferrer });
  }, [pathname, signalKey]);

  return null;
}
