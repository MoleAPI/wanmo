export const DATA_CATEGORIES = {
  CHATS: [
    "conversations",
    "messages",
    "message_items",
    "chat_groups",
    "conversation_characters",
    "conversation_lorebooks",
  ],
  LIBRARY: [
    "characters",
    "personas",
    "sampling_presets",
    "lorebooks",
    "lorebook_entries",
    "cards",
    "card_characters",
    "card_lorebooks",
  ],
  MEDIA: ["media"],
  LOGS: ["request_logs"],
} as const;

export function summarizeLocalData(
  stats:
    | { table: string; rows: number; bytes: number; sizeKnown?: boolean }[]
    | undefined,
) {
  return Object.entries(DATA_CATEGORIES).map(([key, tables]) => {
    const found = stats?.filter((s) =>
      (tables as readonly string[]).includes(s.table),
    );
    return {
      key: key as keyof typeof DATA_CATEGORIES,
      count: found?.reduce((n, s) => n + s.rows, 0) ?? null,
      bytes: found?.some((s) => s.sizeKnown === false)
        ? null
        : (found?.reduce((n, s) => n + s.bytes, 0) ?? null),
    };
  });
}
