import { inferModalityFromName } from "@/lib/api/model-modality";

export function modelSupportsTools(
  info:
    | {
        chat?: boolean;
        type?: string;
        model_name?: string;
        metadata?: {
          mode?: string;
          outputModalities?: string[] | null;
          supportsTools?: boolean;
          supportedParameters?: string[] | null;
          supportedParametersAll?: string[] | null;
        } | null;
      }
    | null
    | undefined,
): boolean {
  if (!info) return true;
  const metadata = info.metadata;
  if (metadata?.supportsTools === false) return false;
  // A complete parameter list is authoritative, even when empty.
  if (metadata?.supportedParametersAll?.length === 0) return false;
  for (const parameters of [
    metadata?.supportedParameters,
    metadata?.supportedParametersAll,
  ]) {
    if (parameters?.length && !parameters.includes("tools")) return false;
  }
  if (info.chat === false) return false;
  const outputs = metadata?.outputModalities ?? [];
  if (outputs.length && !outputs.includes("text")) return false;
  return (
    inferModalityFromName(info.model_name, info.type ?? metadata?.mode) ===
    "text"
  );
}
