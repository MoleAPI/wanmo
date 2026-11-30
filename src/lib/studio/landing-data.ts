import { API_KEY_ENV_VAR } from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import {
  demosFor,
  type StudioLocale,
  type StudioMediaType,
} from "./demo-manifest";
import { studioApiSnippets, type StudioSnippet } from "./snippets";
import { studioApiPath } from "./studio-params";

/**
 * The code samples a landing page prints: the first demo of its kind, as a
 * real request. `siteOrigin` is the origin of the request being served.
 */
export function landingSnippets(input: {
  mediaType: StudioMediaType;
  locale: StudioLocale;
  siteOrigin: string;
}): { endpoint: string; snippets: StudioSnippet[] } {
  const sample = demosFor(input.mediaType)[0];
  return {
    endpoint: `${env.apiUrl}${studioApiPath(input.mediaType)}`,
    snippets: studioApiSnippets({
      mediaType: input.mediaType,
      model: sample.modelId,
      prompt: sample.prompt[input.locale],
      aspectRatio: sample.params.aspectRatio,
      apiUrl: env.apiUrl,
      siteOrigin: input.siteOrigin,
      keyVar: API_KEY_ENV_VAR,
    }),
  };
}
