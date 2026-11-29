/** The chat href that preselects `model` (`/chat?model=<id>`), the one shape
 *  model pages, the catalog and shared links all hand over. */
export function chatHrefForModel(model: string): {
  pathname: "/chat";
  query: { model: string };
} {
  return { pathname: "/chat", query: { model } };
}

/** The same target as a path, for the post-login redirect cookie. */
export function chatPathForModel(model: string): string {
  return `/chat?${new URLSearchParams({ model })}`;
}

/** `/chat?model=<id>`: the id to select, or null when the param is missing or
 *  names no model in the catalog (unknown ids are ignored, never invented). */
export function pickRequestedModel(
  requested: string | null,
  catalog: readonly { model_name: string }[],
): string | null {
  const id = requested?.trim();
  if (!id) return null;
  return catalog.some((m) => m.model_name === id) ? id : null;
}
