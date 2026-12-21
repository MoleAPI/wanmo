"use client";
import { beforeSend } from "@/lib/analytics-url";
import { trackerReady } from "@/lib/analytics";
import { env } from "@/lib/config/env";
import Script from "next/script";

export type UmamiConfig = {
  scriptUrl?: string;
  websiteId?: string;
  hostUrl?: string;
  domains?: string;
};

export type UmamiScriptAttributes = {
  src: string;
  "data-website-id": string;
  "data-before-send": string;
  "data-host-url"?: string;
  "data-domains"?: string;
};

function isScriptUrl(value: string): boolean {
  return /^https?:\/\//i.test(value) || /^\/(?!\/)/.test(value);
}

/** Script attributes, or null unless both the script URL and website id are set. */
export function umamiScriptAttributes(
  config: UmamiConfig,
): UmamiScriptAttributes | null {
  const src = config.scriptUrl?.trim();
  const websiteId = config.websiteId?.trim();
  if (!src || !websiteId || !isScriptUrl(src)) return null;
  const hostUrl = config.hostUrl?.trim().replace(/\/+$/, "");
  const domains = config.domains
    ?.split(",")
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean)
    .join(",");
  return {
    src,
    "data-website-id": websiteId,
    "data-before-send": "wanmoBeforeSend",
    ...(hostUrl && { "data-host-url": hostUrl }),
    ...(domains && { "data-domains": domains }),
  };
}

/** Renders nothing (and loads nothing) until NEXT_PUBLIC_UMAMI_* is configured. */
const attributes = umamiScriptAttributes({
  scriptUrl: env.umamiScriptUrl,
  websiteId: env.umamiWebsiteId,
  hostUrl: env.umamiHostUrl,
  domains: env.umamiDomains,
});
// Register before Next can execute the first automatic page view.
if (attributes && typeof window !== "undefined")
  window.wanmoBeforeSend = beforeSend;

export function UmamiScript() {
  if (!attributes) return null;
  return (
    <Script
      id="wanmo-tracker"
      onReady={trackerReady}
      strategy="afterInteractive"
      {...attributes}
    />
  );
}
