/** Site URL the "Send to your AI" prompt points at (`{siteUrl}/llms.txt`). */
export function quickConnectSiteUrl(siteUrl: string): string {
  return siteUrl.replace(/\/+$/, "");
}

/** The OpenAI-compatible Base URL shown in the manual setup: <host>/v1. */
export function quickConnectBaseUrl(apiUrl: string): string {
  return `${apiUrl.replace(/\/+$/, "")}/v1`;
}

/** Three env lines: OpenAI SDKs take <host>/v1, Anthropic clients the root
 *  host (they append /v1/messages themselves). */
export function quickConnectEnvSnippet(apiUrl: string): string {
  const host = apiUrl.replace(/\/+$/, "");
  return [
    `export OPENAI_BASE_URL="${host}/v1"`,
    `export ANTHROPIC_BASE_URL="${host}"`,
    `export OPENAI_API_KEY="sk-..."`,
  ].join("\n");
}
