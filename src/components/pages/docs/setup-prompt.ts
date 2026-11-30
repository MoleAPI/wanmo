import { localeUrl } from "@/i18n/navigation";
import type { Pathname } from "@/i18n/routing";
import { APP_VALUES } from "@/lib/config/constants";
import type { Locale } from "next-intl";
import type { SetupCompatibility, SetupGuide } from "./setup-guides";

/**
 * The protocol a guide's steps configure. Chat Completions wins when a client
 * offers several, because that is the route every multi-protocol guide here
 * walks through; single-protocol clients (Claude Code, Codex, Gemini CLI)
 * report their own.
 */
export function guideProtocol(compat: SetupCompatibility): string {
  if (compat.chatCompletions) return "OpenAI Chat Completions";
  if (compat.responses) return "OpenAI Responses";
  if (compat.messages) return "Anthropic Messages";
  if (compat.gemini) return "Gemini native";
  return "OpenAI Chat Completions";
}

/**
 * The address lines a reader copies into the client. A client that splits the
 * address (host and path, or one form per switch position) keeps its own
 * labelled lines, so a base address and a full address are never merged.
 */
export function guideAddressLines(
  guide: Pick<SetupGuide, "baseUrl" | "apiPath" | "quickConfig">,
): { label?: string; value: string }[] {
  if (guide.quickConfig?.length) return guide.quickConfig;
  return [{ value: `${guide.baseUrl}${guide.apiPath ?? ""}` }];
}

/** Address lines flattened for the one-line "send to your AI" prompt. */
export function guideAddressText(
  guide: Pick<SetupGuide, "baseUrl" | "apiPath" | "quickConfig">,
): string {
  return guideAddressLines(guide)
    .map((line) => (line.label ? `${line.label}: ${line.value}` : line.value))
    .join("; ");
}

/** Client name plus the build the guide was checked against, when pinned. */
export function guideClientLabel(name: string, version?: string): string {
  return version ? `${name} (${version})` : name;
}

/**
 * Values for DOCS.SETUP_GUIDE.AI_PROMPT. Public fields only: the client, the
 * protocol, the address form and site URLs. Never a key or a model the
 * reader did not choose.
 *
 * `siteOrigin` is the request's origin, resolved by the SERVER caller with
 * getRequestSiteOrigin (spec v2.5 item 4), so "Send to your AI" on
 * test.wanmo.ai copies test.wanmo.ai/llms.txt. Required on purpose: a caller
 * that forgets it would silently point the test site at production.
 */
export function setupPromptValues(
  guide: SetupGuide,
  locale: Locale,
  clientName: string,
  siteOrigin: string,
) {
  const origin = siteOrigin.replace(/\/+$/, "");
  const page = (href: Pathname) => origin + localeUrl(locale, href);
  return {
    ...APP_VALUES,
    client: guideClientLabel(clientName, guide.verification?.version),
    protocol: guideProtocol(guide.compatibility),
    address: guideAddressText(guide),
    modelsUrl: page("/models"),
    guideUrl: page(guide.href),
    pricingUrl: page("/pricing"),
    llmsUrl: `${origin}/llms.txt`,
  };
}
