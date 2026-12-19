import {
  digest,
  quote,
  readSyncRows,
  rowsDigest,
  SYNC_COLUMNS,
  SyncError,
  type SyncQuery,
  type SyncRow,
} from "./policy";

const origin = (id: string): string =>
  id.replace(/^(?:sync-[a-f0-9]{64}-)+/, "");
const key = (table: string, ids: unknown[]) => JSON.stringify([table, ...ids]);
const primary = (table: string) =>
  SYNC_COLUMNS[table].includes("id")
    ? ["id"]
    : SYNC_COLUMNS[table].filter((column) => column.endsWith("_id"));
const references: Record<string, string> = {
  conv_id: "conversations",
  convId: "conversations",
  message_id: "messages",
  messageId: "messages",
  character_id: "characters",
  characterId: "characters",
  persona_id: "personas",
  personaId: "personas",
  persona_ids: "personas",
  preset_id: "sampling_presets",
  group_id: "chat_groups",
  lorebook_id: "lorebooks",
  lorebookId: "lorebooks",
  card_id: "cards",
  cardId: "cards",
  avatar_media_id: "media",
  background_media_id: "media",
  mediaId: "media",
  media_id: "media",
};
const ownership: Record<string, [string, string]> = {
  messages: ["conversations", "conv_id"],
  message_items: ["messages", "message_id"],
  conversation_characters: ["conversations", "conv_id"],
  conversation_lorebooks: ["conversations", "conv_id"],
  lorebook_entries: ["lorebooks", "lorebook_id"],
  card_characters: ["cards", "card_id"],
  card_lorebooks: ["cards", "card_id"],
  media: ["conversations", "conv_id"],
};
const mediaMetadata = new Set([
  "avatar_media_id",
  "background_media_id",
  "assets",
]);
type Ref = { column: string; key: string };
type Vertex = {
  table: string;
  row: SyncRow;
  key: string;
  family: string;
  fields: SyncRow;
  refs: Ref[];
  children: string[];
  omitted: Set<string>;
};

function rewrite(
  table: string,
  row: SyncRow,
  ref: (target: string, id: string, column: string) => string | null,
): SyncRow {
  const result: SyncRow = {};
  for (const column of SYNC_COLUMNS[table]) {
    const visit = (value: unknown, field: string): unknown => {
      if (typeof value === "string") {
        const target =
          field === "parent_id" || field === "parentId"
            ? table
            : references[field];
        return target
          ? ref(target, value, column)
          : value.replace(/\{\{inlay::([\w-]+)\}\}/g, (token, id: string) => {
              const mapped = ref("media", id, column);
              return mapped ? `{{inlay::${mapped}}}` : token;
            });
      }
      if (Array.isArray(value)) return value.map((item) => visit(item, field));
      if (value && typeof value === "object")
        return Object.fromEntries(
          Object.entries(value)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([name, item]) => [name, visit(item, name)]),
        );
      return value;
    };
    const value = row[column];
    if (typeof value !== "string" || column === "id") result[column] = value;
    else if (["data", "assets", "persona_ids"].includes(column)) {
      try {
        result[column] = JSON.stringify(visit(JSON.parse(value), column));
      } catch {
        throw new SyncError("format");
      }
    } else result[column] = visit(value, column) as string | null;
  }
  return result;
}

function vertices(data: Record<string, SyncRow[]>, withMedia: boolean) {
  const result = new Map<string, Vertex>();
  for (const [table, rows] of Object.entries(data))
    for (const row of rows) {
      const ids = primary(table).map((column) => row[column]);
      const id = key(table, ids);
      result.set(id, {
        table,
        row,
        key: id,
        family: key(
          table,
          ids.map((value) => origin(String(value))),
        ),
        fields: {},
        refs: [],
        children: [],
        omitted: new Set(),
      });
    }
  for (const vertex of result.values()) {
    const owner = ownership[vertex.table];
    if (
      !owner ||
      (!withMedia &&
        (vertex.table === "media" ||
          (vertex.table === "message_items" &&
            ["file", "image"].includes(String(vertex.row.type)))))
    )
      continue;
    result
      .get(key(owner[0], [vertex.row[owner[1]]]))
      ?.children.push(vertex.key);
  }
  return result;
}

// An owned history must match as a whole; independent unchanged libraries stay shared.
function sameChildren(
  source: string[],
  local: string[],
  candidates: Map<string, Set<string>>,
) {
  if (source.length !== local.length) return false;
  const allowed = new Set(local),
    matched = new Map<string, string>();
  for (const start of source) {
    const queue = [start],
      seen = new Set([start]),
      seenLocal = new Set<string>();
    const previous = new Map<string, { source: string; local: string }>();
    let found = false;
    for (let i = 0; i < queue.length && !found; i++) {
      const current = queue[i];
      for (const target of candidates.get(current) ?? []) {
        if (!allowed.has(target) || seenLocal.has(target)) continue;
        seenLocal.add(target);
        const occupied = matched.get(target);
        if (occupied) {
          if (!seen.has(occupied)) {
            seen.add(occupied);
            previous.set(occupied, { source: current, local: target });
            queue.push(occupied);
          }
        } else {
          let sourceId = current,
            localId = target;
          for (;;) {
            matched.set(localId, sourceId);
            const step = previous.get(sourceId);
            if (!step) break;
            sourceId = step.source;
            localId = step.local;
          }
          found = true;
          break;
        }
      }
    }
    if (!found) return false;
  }
  return true;
}

export async function appendSyncRows(
  data: Record<string, SyncRow[]>,
  query: SyncQuery,
) {
  const withMedia =
    data.media.length > 0 ||
    data.message_items.some((row) =>
      ["file", "image"].includes(String(row.type)),
    );
  const incoming = vertices(data, withMedia),
    current = vertices(await readSyncRows(query), withMedia);
  for (const [graph, isIncoming] of [
    [incoming, true],
    [current, false],
  ] as const)
    for (const vertex of graph.values()) {
      vertex.fields = rewrite(
        vertex.table,
        vertex.row,
        (target, id, column) => {
          const targetKey = key(target, [id]);
          if (
            isIncoming &&
            target === "media" &&
            !incoming.has(targetKey) &&
            mediaMetadata.has(column)
          )
            vertex.omitted.add(column);
          vertex.refs.push({ column, key: targetKey });
          return origin(id);
        },
      );
    }
  const families = new Map<string, Vertex[]>();
  for (const vertex of current.values()) {
    const group = families.get(vertex.family) ?? [];
    group.push(vertex);
    families.set(vertex.family, group);
  }
  const candidates = new Map<string, Set<string>>();
  for (const vertex of incoming.values())
    candidates.set(
      vertex.key,
      new Set(
        (families.get(vertex.family) ?? [])
          .filter((local) =>
            SYNC_COLUMNS[vertex.table].every(
              (column) =>
                column === "id" ||
                column === "updated_at" ||
                vertex.omitted.has(column) ||
                vertex.fields[column] === local.fields[column],
            ),
          )
          .map((local) => local.key),
      ),
    );

  const dependents = new Map<string, Set<string>>();
  for (const vertex of incoming.values())
    for (const target of [
      ...vertex.children,
      ...vertex.refs
        .filter((ref) => !vertex.omitted.has(ref.column))
        .map((ref) => ref.key),
    ]) {
      const parents = dependents.get(target) ?? new Set();
      parents.add(vertex.key);
      dependents.set(target, parents);
    }
  const queue = [...incoming.keys()],
    queued = new Set(queue);
  for (let i = 0; i < queue.length; i++) {
    const id = queue[i],
      source = incoming.get(id)!,
      choices = candidates.get(id)!;
    queued.delete(id);
    const refs = source.refs.filter((ref) => !source.omitted.has(ref.column));
    let changed = false;
    for (const target of choices) {
      const local = current.get(target)!,
        localRefs = local.refs.filter((ref) => !source.omitted.has(ref.column));
      if (
        refs.length !== localRefs.length ||
        refs.some(
          (ref, index) =>
            incoming.has(ref.key) &&
            !candidates.get(ref.key)!.has(localRefs[index].key),
        ) ||
        !sameChildren(source.children, local.children, candidates)
      ) {
        choices.delete(target);
        changed = true;
      }
    }
    if (changed)
      for (const parent of dependents.get(id) ?? [])
        if (!queued.has(parent)) {
          queued.add(parent);
          queue.push(parent);
        }
  }

  const mapped = new Map<string, string>(),
    reserved = new Set(current.keys());
  let seed: string | undefined;
  for (const vertex of incoming.values()) {
    if (!SYNC_COLUMNS[vertex.table].includes("id")) continue;
    const choices = candidates.get(vertex.key)!;
    if (choices.size)
      mapped.set(
        vertex.key,
        String(
          current.get(
            choices.has(vertex.key) ? vertex.key : [...choices].sort()[0],
          )!.row.id,
        ),
      );
    else {
      let id = String(vertex.row.id),
        attempt = 0;
      while (reserved.has(key(vertex.table, [id]))) {
        seed ??= await rowsDigest(data);
        id = `sync-${await digest(new TextEncoder().encode(JSON.stringify([seed, vertex.key, attempt++])).buffer)}-${origin(String(vertex.row.id))}`;
      }
      reserved.add(key(vertex.table, [id]));
      mapped.set(vertex.key, id);
    }
  }
  let imported = 0;
  for (const vertex of incoming.values()) {
    if (candidates.get(vertex.key)!.size) continue;
    const row = { ...vertex.row };
    // Omitted media is unknown, never a request to erase a local avatar or asset.
    for (const column of vertex.omitted) row[column] = null;
    const rewritten = rewrite(
      vertex.table,
      row,
      (table, id) => mapped.get(key(table, [id])) ?? id,
    );
    if ("id" in rewritten) rewritten.id = mapped.get(vertex.key)!;
    const columns = SYNC_COLUMNS[vertex.table],
      pk = primary(vertex.table);
    const exists = await query(
      `SELECT 1 AS found FROM ${quote(vertex.table)} WHERE ${pk.map((column) => `${quote(column)} = ?`).join(" AND ")}`,
      pk.map((column) => rewritten[column]),
    );
    if (exists.length) throw new SyncError("format");
    await query(
      `INSERT INTO ${quote(vertex.table)} (${columns.map(quote).join(",")}) VALUES (${columns.map(() => "?").join(",")})`,
      columns.map((column) => rewritten[column]),
    );
    imported++;
  }
  return imported;
}
