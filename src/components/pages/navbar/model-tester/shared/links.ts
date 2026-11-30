import { env } from "@/lib/config/env";

const ORG = (env.githubUrl ?? "https://github.com/MoleAPI").replace(/\/+$/, "");
const REPO = `${ORG}/wanmo`;
// The detection engine is a separate package, so "read the code" points at
// its published source rather than at a path in this repo.
const VERIFY_SOURCE =
  "https://www.npmjs.com/package/ai-model-verifier?activeTab=code";

export const TESTER_LINKS = {
  discord: env.discordUrl,
  source: VERIFY_SOURCE,
  issuesNew: `${REPO}/issues/new`,
} as const;

export function githubReportUrl(host: string, model: string): string {
  const title = `Model tester dispute: ${host} / ${model}`;
  const body = `Endpoint: ${host}\nRequested model: ${model}\n\nWhy this result is wrong:\n`;
  return `${TESTER_LINKS.issuesNew}?title=${encodeURIComponent(
    title,
  )}&body=${encodeURIComponent(body)}`;
}
