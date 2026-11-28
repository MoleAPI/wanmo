import { ParamError } from "../types";

const apiUrl = process.env.NEXT_PUBLIC_API_URL;
const appUrl = process.env.NEXT_PUBLIC_URL;
const appName = process.env.NEXT_PUBLIC_APP_NAME;
const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;
const cardsUrl = process.env.NEXT_PUBLIC_CARDS_URL;

if (!apiUrl)
  throw new ParamError("ERRORS.MISSING_ENV", { var: "NEXT_PUBLIC_API_URL" });
if (!cardsUrl)
  throw new ParamError("ERRORS.MISSING_ENV", { var: "NEXT_PUBLIC_CARDS_URL" });
if (!appUrl)
  throw new ParamError("ERRORS.MISSING_ENV", { var: "NEXT_PUBLIC_URL" });
if (!appName)
  throw new ParamError("ERRORS.MISSING_ENV", { var: "NEXT_PUBLIC_APP_NAME" });
if (!supportEmail)
  throw new ParamError("ERRORS.MISSING_ENV", {
    var: "NEXT_PUBLIC_SUPPORT_EMAIL",
  });

export const env = {
  apiUrl: apiUrl.replace(/\/+$/, ""),
  cardsUrl,
  appName,
  appUrl,
  siteOrigin: new URL(appUrl).origin,
  apiOrigin: new URL(apiUrl).origin,
  statusUrl: process.env.NEXT_PUBLIC_STATUS_URL || "/status",
  supportEmail,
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
