import { env } from "@/lib/config/env";
import { localeUrl } from "@/i18n/navigation";
import type { Pathname } from "@/i18n/routing";
import { APP_VALUES, type TranslationKey } from "@/lib/config/constants";
import type { Locale } from "next-intl";
import type { SetupCompatibility, SetupGuide } from "./setup-guides";

/**
 * The protocol a guide's steps configure. Chat Completions wins when a client
 * offers several, because that is the route most multi-protocol guides here
 * walk through; a guide marked `responsesFirst` walks through Responses, and
 * single-protocol clients (Claude Code, Codex, Gemini CLI) report their own.
 */
export function guideProtocol(
  compat: SetupCompatibility,
  responsesFirst = false,
): string {
  if (responsesFirst && compat.responses) return "OpenAI Responses";
  if (compat.chatCompletions) return "OpenAI Chat Completions";
  if (compat.responses) return "OpenAI Responses";
  if (compat.messages) return "Anthropic Messages";
  if (compat.gemini) return "Gemini native";
  return "OpenAI Chat Completions";
}

/**
 * The one line under a guide's compatibility badges that says which OpenAI
 * route its steps use and why. Native-protocol guides (Anthropic Messages,
 * Gemini) and guides nobody has checked for a Responses mode get none.
 */
export function guideProtocolNoteKey(
  guide: Pick<
    SetupGuide,
    "compatibility" | "responsesFirst" | "chatCompletionsOnly"
  >,
): TranslationKey | null {
  if (guide.chatCompletionsOnly) return "DOCS.SETUP_GUIDE.PROTOCOL_NOTE_CHAT";
  return guideProtocol(guide.compatibility, guide.responsesFirst) ===
    "OpenAI Responses"
    ? "DOCS.SETUP_GUIDE.PROTOCOL_NOTE_RESPONSES"
    : null;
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
 * getRequestSiteOrigin. Non-indexed sites disable discovery feeds, so use
 * the same host's rendered guide as the source of instructions there.
 */
export function setupPromptValues(
  guide: Omit<SetupGuide, "steps"> & { steps: readonly unknown[] },
  locale: Locale,
  clientName: string,
  siteOrigin: string,
  noindex = env.siteNoindex,
) {
  const origin = siteOrigin.replace(/\/+$/, "");
  const page = (href: Pathname) => origin + localeUrl(locale, href);
  return {
    ...APP_VALUES,
    client: guideClientLabel(clientName, guide.verification?.version),
    protocol:
      guide.slug === "opencode"
        ? "OpenAI Responses / Chat Completions"
        : guideProtocol(guide.compatibility, guide.responsesFirst),
    address: guideAddressText(guide),
    modelsUrl: page("/models"),
    guideUrl: page(guide.href),
    pricingUrl: page("/pricing"),
    llmsUrl: noindex
      ? page(guide.href) + (guide.steps.length ? "#step-1" : "")
      : `${origin}/llms.txt`,
  };
}
