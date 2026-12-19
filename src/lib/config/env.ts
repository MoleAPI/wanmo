import { ParamError } from "../types";
import { resolveAppVersion, resolveGitSha } from "./version";

const apiUrl = process.env.NEXT_PUBLIC_API_URL;
const appUrl = process.env.NEXT_PUBLIC_URL;
const appName = process.env.NEXT_PUBLIC_APP_NAME;
const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;
const cardsUrl = process.env.NEXT_PUBLIC_CARDS_URL;

export function isSiteNoindex({
  appUrl,
  noindexEnv,
  serverNoindexEnv,
}: {
  appUrl: string;
  noindexEnv?: string;
  serverNoindexEnv?: string;
}): boolean {
  if (noindexEnv === "true" || serverNoindexEnv === "true") return true;
  if (noindexEnv === "false") return false;
  try {
    const url = new URL(appUrl);
    return (
      !["https:", "http:"].includes(url.protocol) ||
      url.hostname.toLowerCase() !== "wanmo.ai"
    );
  } catch {
    return true;
  }
}

if (!apiUrl)
  throw new ParamError("ERRORS.MISSING_ENV", { var: "NEXT_PUBLIC_API_URL" });
if (!cardsUrl)
  throw new ParamError("ERRORS.MISSING_ENV", { var: "NEXT_PUBLIC_CARDS_URL" });
if (appUrl === undefined)
  throw new ParamError("ERRORS.MISSING_ENV", { var: "NEXT_PUBLIC_URL" });
if (!appName)
  throw new ParamError("ERRORS.MISSING_ENV", { var: "NEXT_PUBLIC_APP_NAME" });
if (!supportEmail)
  throw new ParamError("ERRORS.MISSING_ENV", {
    var: "NEXT_PUBLIC_SUPPORT_EMAIL",
  });

const siteNoindex = isSiteNoindex({
  appUrl,
  noindexEnv: process.env.NEXT_PUBLIC_SITE_NOINDEX,
  serverNoindexEnv: process.env.SITE_NOINDEX,
});

const siteUrl = (() => {
  try {
    const url = new URL(appUrl);
    return ["http:", "https:"].includes(url.protocol) ? url : null;
  } catch {
    return null;
  }
})();

export const env = {
  siteNoindex,
  get siteNoindexHeaders(): Record<string, string> {
    return this.siteNoindex
      ? { "X-Robots-Tag": "noindex, nofollow, noarchive" }
      : {};
  },
  apiUrl: apiUrl.replace(/\/+$/, ""),
  cardsUrl,
  appName,
  appUrl: siteUrl ? appUrl : "https://wanmo.ai",
  siteOrigin: siteUrl?.origin ?? "https://wanmo.ai",
  apiOrigin: new URL(apiUrl).origin,
  statusUrl: process.env.NEXT_PUBLIC_STATUS_URL || "/status",
  supportEmail,
  // Footer build identity. NEXT_PUBLIC_APP_VERSION overrides package.json
  // "version", which next.config.ts injects as NEXT_PUBLIC_PACKAGE_VERSION
  // (importing package.json here ships the whole file to the browser). Both
  // normalise to one leading "v" (v0.1.0-dev.1).
  appVersion: resolveAppVersion(
    process.env.NEXT_PUBLIC_APP_VERSION,
    process.env.NEXT_PUBLIC_PACKAGE_VERSION ?? "",
  ),
  // Short commit from the Dockerfile's GIT_SHA build arg, "" when unset.
  gitSha: resolveGitSha(process.env.NEXT_PUBLIC_GIT_SHA),
  githubUrl: process.env.NEXT_PUBLIC_GITHUB_URL,
  glitchtipDsn: process.env.NEXT_PUBLIC_GLITCHTIP_DSN,
  discordUrl: process.env.NEXT_PUBLIC_DISCORD_URL,
  discordRewardsEnabled:
    process.env.NEXT_PUBLIC_DISCORD_REWARDS_ENABLED === "true",
  twitterHandle: process.env.NEXT_PUBLIC_TWITTER_HANDLE,
  twitterUrl: process.env.NEXT_PUBLIC_TWITTER_HANDLE
    ? `https://x.com/${process.env.NEXT_PUBLIC_TWITTER_HANDLE.replace(/^@/, "")}`
    : undefined,
  trustpilotUrl: process.env.NEXT_PUBLIC_TRUSTPILOT_URL,
  redditUrl: process.env.NEXT_PUBLIC_REDDIT_URL,
  youtubeUrl: process.env.NEXT_PUBLIC_YOUTUBE_URL,
  telegramUrl: process.env.NEXT_PUBLIC_TELEGRAM_URL,
  instagramUrl: process.env.NEXT_PUBLIC_INSTAGRAM_URL,
  googleSiteVerification: process.env.GOOGLE_SITE_VERIFICATION,
  // "ca-pub-..." once the site has its own AdSense account; unset emits no tag.
  adsenseAccount: process.env.NEXT_PUBLIC_ADSENSE_ACCOUNT,
  // Self-hosted Umami (traffic + funnel events, spec Layer 2). The script loads
  // only when both the URL and the website id are set; unset means no <script>,
  // no request and trackEvent() stays a no-op.
  umamiScriptUrl: process.env.NEXT_PUBLIC_UMAMI_SCRIPT_URL?.trim() || undefined,
  umamiWebsiteId: process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID?.trim() || undefined,
  // Report host for a same-origin reverse proxy (e.g. https://wanmo.ai/t).
  umamiHostUrl: process.env.NEXT_PUBLIC_UMAMI_HOST_URL?.trim() || undefined,
  // Comma-separated hostnames Umami reports from; keeps previews out of prod stats.
  umamiDomains: process.env.NEXT_PUBLIC_UMAMI_DOMAINS?.trim() || undefined,
  // Impressum identity comes from build secrets so it stays out of this public repo.
  legalName: process.env.NEXT_PUBLIC_LEGAL_NAME?.trim() ?? "",
  legalAddress: (process.env.NEXT_PUBLIC_LEGAL_ADDRESS ?? "").replaceAll(
    "\\n",
    "\n",
  ),
  legalRegNo: process.env.NEXT_PUBLIC_LEGAL_REG_NO?.trim() ?? "",
  legalIncorpDate: process.env.NEXT_PUBLIC_LEGAL_INCORP_DATE?.trim() ?? "",
  legalVatId: process.env.NEXT_PUBLIC_LEGAL_VAT_ID ?? "",
} as const;
