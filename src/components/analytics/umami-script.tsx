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
    ...(hostUrl && { "data-host-url": hostUrl }),
    ...(domains && { "data-domains": domains }),
  };
}

/** Renders nothing (and loads nothing) until NEXT_PUBLIC_UMAMI_* is configured. */
export function UmamiScript() {
  const attributes = umamiScriptAttributes({
    scriptUrl: env.umamiScriptUrl,
    websiteId: env.umamiWebsiteId,
    hostUrl: env.umamiHostUrl,
    domains: env.umamiDomains,
  });
  if (!attributes) return null;
  return <Script id="umami" strategy="afterInteractive" {...attributes} />;
}
