// This versioned allowlist is intentionally independent of future schema additions.
export const SYNC_COLUMNS: Record<string, readonly string[]> =
  Object.fromEntries(
    Object.entries({
      conversations:
        "id title default_model persona_id persona_ids preset_id system_prompt_override draft author_note author_note_depth chat_memory context_tokens temperature top_p top_k min_p top_a frequency_penalty presence_penalty repetition_penalty max_tokens summary_memory summary_anchor memory_enabled first_msg_index group_id created_at updated_at",
      chat_groups: "id name order_index parent_id created_at updated_at",
      messages:
        "id conv_id parent_id character_id persona_id role model branch_index is_active_branch is_edited created_at updated_at",
      message_items:
        "id message_id sequence_index output_index type data created_at",
      characters:
        "id name avatar_media_id background_media_id description personality scenario first_message alternate_greetings example_messages system_prompt post_history_instructions tags assets always_active match_whole_words is_favorite created_at updated_at",
      personas:
        "id name title description personality avatar_media_id notes is_favorite created_at updated_at",
      lorebooks:
        "id name description greeting avatar_media_id scan_depth token_budget recursive_scanning is_favorite created_at updated_at",
      lorebook_entries:
        "id lorebook_id comment keys secondary_keys content constant selective priority enabled order_index match_whole_words injection_role chance created_at updated_at",
      sampling_presets:
        "id name temperature top_p top_k min_p top_a frequency_penalty presence_penalty repetition_penalty max_tokens reasoning_effort chat_memory context_tokens prompt_template main_prompt post_history post_history_role prefill reasoning_prefill continue_prompt impersonate_prompt force_alternate_roles no_system_role must_start_with_user_input keep_reasoning keep_system_roles is_favorite created_at updated_at",
      cards: "id name description persona_id is_favorite created_at updated_at",
      conversation_characters:
        "conv_id character_id order_index is_active talkness created_at",
      conversation_lorebooks: "conv_id lorebook_id order_index created_at",
      card_characters: "card_id character_id order_index",
      card_lorebooks: "card_id lorebook_id order_index",
      media:
        "id conv_id sequence_index data_base64 mime_type size_bytes width height extracted_text focal_x focal_y created_at",
    }).map(([table, columns]) => [table, columns.split(" ")]),
  );

export type SyncRow = Record<string, string | number | null>;
export type SyncQuery = (sql: string, params?: unknown[]) => Promise<SyncRow[]>;
export const quote = (name: string) => `"${name.replaceAll('"', '""')}"`;
export const MAX_SNAPSHOT_BYTES = 64 * 1024 * 1024;

export async function projectSyncSnapshot(
  query: SyncQuery,
  includeMedia: boolean,
) {
  for (const [table, columns] of Object.entries(SYNC_COLUMNS)) {
    const projection = columns.map(quote).join(",");
    const filter =
      !includeMedia && table === "media"
        ? " WHERE 0"
        : !includeMedia && table === "message_items"
          ? " WHERE type NOT IN ('file','image')"
          : "";
    await query(
      `CREATE TABLE davsafe.${quote(table)} AS SELECT ${projection} FROM exp.${quote(table)}${filter} ORDER BY ${projection}`,
    );
  }
}

export class SyncError extends Error {
  constructor(
    public readonly code:
      | "url"
      | "network"
      | "auth"
      | "etag"
      | "conflict"
      | "format"
      | "decrypt"
      | "size"
      | "cancelled"
      | "storage"
      | "initial"
      | "review",
  ) {
    super(code);
  }
}

export async function digest(bytes: ArrayBuffer): Promise<string> {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
}

export async function readSyncRows(query: SyncQuery, schema = "main") {
  const data: Record<string, SyncRow[]> = {};
  for (const [table, columns] of Object.entries(SYNC_COLUMNS)) {
    const names = columns.map(quote).join(",");
    data[table] = await query(
      `SELECT ${names} FROM ${quote(schema)}.${quote(table)} ORDER BY ${names}`,
    );
  }
  return data;
}

export async function rowsDigest(data: Record<string, SyncRow[]>) {
  return digest(new TextEncoder().encode(JSON.stringify(data)).buffer);
}

// Reject unsupported schema and row shapes before the live file is touched.
export async function validateSyncDb(query: SyncQuery) {
  const integrity = await query("PRAGMA integrity_check");
  if (integrity.length !== 1 || integrity[0].integrity_check !== "ok")
    throw new SyncError("format");
  const tables = await query(
    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
  );
  if (
    JSON.stringify(tables.map((r) => r.name).sort()) !==
    JSON.stringify(Object.keys(SYNC_COLUMNS).sort())
  )
    throw new SyncError("format");
  const other = await query(
    "SELECT name FROM sqlite_master WHERE type IN ('view','trigger')",
  );
  if (other.length) throw new SyncError("format");
  for (const [table, columns] of Object.entries(SYNC_COLUMNS)) {
    const actual = await query(`PRAGMA table_info(${quote(table)})`);
    if (JSON.stringify(actual.map((r) => r.name)) !== JSON.stringify(columns))
      throw new SyncError("format");
  }
  const data = await readSyncRows(query);
  for (const [table, rows] of Object.entries(data)) {
    const columns = SYNC_COLUMNS[table];
    const primary = columns.includes("id")
      ? ["id"]
      : columns.filter((column) => column.endsWith("_id"));
    const seen = new Set<string>();
    for (const row of rows) {
      if (
        Object.values(row).some(
          (value) =>
            value !== null &&
            typeof value !== "string" &&
            (typeof value !== "number" || !Number.isFinite(value)),
        )
      )
        throw new SyncError("format");
      if (primary.some((key) => typeof row[key] !== "string" || !row[key]))
        throw new SyncError("format");
      const key = JSON.stringify(primary.map((column) => row[column]));
      if (seen.has(key)) throw new SyncError("format");
      seen.add(key);
      if (
        table === "messages" &&
        !["system", "user", "assistant"].includes(String(row.role))
      )
        throw new SyncError("format");
      if (table === "message_items") {
        if (
          ![
            "text",
            "reasoning",
            "tool_call",
            "tool_result",
            "file",
            "image",
            "task",
            "error",
          ].includes(String(row.type))
        )
          throw new SyncError("format");
        try {
          const item = JSON.parse(String(row.data));
          if (
            !item ||
            typeof item !== "object" ||
            Array.isArray(item) ||
            (["text", "reasoning"].includes(String(row.type)) &&
              typeof item.text !== "string")
          )
            throw 0;
        } catch {
          throw new SyncError("format");
        }
      }
    }
  }
  return data;
}

// Preserve a whole incoming graph as a separate copy on any divergent row.
// Content-derived namespaces make reimporting the same snapshot idempotent.
export async function appendSyncRows(
  source: Record<string, SyncRow[]>,
  query: SyncQuery,
) {
  const current = await readSyncRows(query);
  const differs = Object.entries(source).some(([table, rows]) => {
    const local = new Set(current[table].map((row) => JSON.stringify(row)));
    return rows.some((row) => !local.has(JSON.stringify(row)));
  });
  if (!differs) return 0;
  const prefix = `sync-${await rowsDigest(source)}-`;
  const ids = new Map<string, string>();
  for (const rows of Object.values(source))
    for (const row of rows)
      if (typeof row.id === "string") ids.set(row.id, prefix + row.id);
  const referenceKeys = new Set([
    "mediaId",
    "media_id",
    "messageId",
    "message_id",
    "characterId",
    "character_id",
    "personaId",
    "persona_id",
    "persona_ids",
    "lorebookId",
    "lorebook_id",
    "cardId",
    "card_id",
    "convId",
    "conv_id",
    "parentId",
    "parent_id",
  ]);
  const remapJson = (value: unknown, field: string): unknown => {
    if (typeof value === "string")
      return referenceKeys.has(field)
        ? (ids.get(value) ?? value)
        : remapText(value);
    if (Array.isArray(value))
      return value.map((item) => remapJson(item, field));
    if (value && typeof value === "object")
      return Object.fromEntries(
        Object.entries(value).map(([k, v]) => [k, remapJson(v, k)]),
      );
    return value;
  };
  const remapText = (value: string) =>
    value.replace(/\{\{inlay::([\w-]+)\}\}/g, (token, id: string) =>
      ids.has(id) ? `{{inlay::${ids.get(id)}}}` : token,
    );
  let imported = 0;
  for (const [table, rows] of Object.entries(source)) {
    const columns = SYNC_COLUMNS[table];
    for (const row of rows) {
      const values = columns.map((column) => {
        const value = row[column];
        if (typeof value !== "string") return value;
        if (column === "id" || column.endsWith("_id"))
          return ids.get(value) ?? value;
        if (["data", "assets", "persona_ids"].includes(column)) {
          try {
            return JSON.stringify(remapJson(JSON.parse(value), column));
          } catch {
            throw new SyncError("format");
          }
        }
        return remapText(value);
      });
      const keys = columns.includes("id")
        ? ["id"]
        : columns.filter((c) => c.endsWith("_id"));
      const exists = await query(
        `SELECT 1 AS found FROM ${quote(table)} WHERE ${keys.map((key) => `${quote(key)} = ?`).join(" AND ")}`,
        keys.map((key) => values[columns.indexOf(key)]),
      );
      if (exists.length) continue;
      await query(
        `INSERT INTO ${quote(table)} (${columns.map(quote).join(",")}) VALUES (${columns.map(() => "?").join(",")})`,
        values,
      );
      imported++;
    }
  }
  return imported;
}
