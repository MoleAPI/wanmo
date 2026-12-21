import { CLICK_ID_PRIORITY } from "./attribution";

const clickIds = new Set<string>(CLICK_ID_PRIORITY);

function cleanUrl(value: string) {
  const [url] = value.split("#", 1);
  const index = url.indexOf("?");
  if (index < 0) return url;
  const allowed = new URLSearchParams();
  for (const [key, entry] of new URLSearchParams(url.slice(index + 1))) {
    if (key.startsWith("utm_") || clickIds.has(key)) allowed.append(key, entry);
  }
  const qs = allowed.toString();
  return url.slice(0, index) + (qs ? "?" + qs : "");
}

export function beforeSend(_type: string, payload: Record<string, unknown>) {
  const clean = { ...payload };
  for (const key of ["url", "referrer"]) {
    if (typeof clean[key] === "string") clean[key] = cleanUrl(clean[key]);
  }
  return clean;
}
