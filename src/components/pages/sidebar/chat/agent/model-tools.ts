export function modelSupportsTools(
  info:
    | {
        metadata?: {
          supportsTools?: boolean;
          supportedParameters?: string[] | null;
          supportedParametersAll?: string[] | null;
        } | null;
      }
    | null
    | undefined,
): boolean {
  if (!info) return true;
  return (
    info.metadata?.supportsTools === true ||
    (info.metadata?.supportedParameters ?? []).includes("tools") ||
    (info.metadata?.supportedParametersAll ?? []).includes("tools")
  );
}
