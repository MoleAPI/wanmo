import { appendSyncRows } from "./merge";
import { describe, expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import {
  DavSync,
  snapshotUrl,
  type DavConfig,
  type SnapshotStore,
} from "./client";
import {
  digest,
  quote,
  projectSyncSnapshot,
  readSyncRows,
  SYNC_COLUMNS,
  validateSyncDb,
  type SyncQuery,
} from "./policy";
import { openSnapshot, sealSnapshot } from "./snapshot";
import { poolLog } from "../sahpool/pool-log";
import { runMigrations } from "../schema-migrate/migrations";
import type { SQLocalDrizzle } from "sqlocal/drizzle";
import type { SqlTag, Statement } from "sqlocal";

// Only synthetic SQLite databases and an in-process server are used here.
const config: DavConfig = {
  url: "https://dav.example.test/",
  directory: "conversations",
  username: "test-account",
  password: "synthetic-app-password",
  passphrase: "synthetic-sync-passphrase",
  media: false,
};

function fixture(title: string) {
  const db = new Database(":memory:");
  for (const [table, columns] of Object.entries(SYNC_COLUMNS))
    db.exec(
      `CREATE TABLE ${quote(table)} (${columns.map((c) => `${quote(c)}`).join(",")})`,
    );
  db.query(
    "INSERT INTO conversations (id,title,default_model,created_at,updated_at) VALUES (?,?,?,?,?)",
  ).run("conversation", title, "test-model", 1, 1);
  db.query(
    "INSERT INTO messages (id,conv_id,role,created_at,updated_at) VALUES (?,?,?,?,?)",
  ).run("message", "conversation", "user", 1, 1);
  db.query(
    "INSERT INTO message_items (id,message_id,sequence_index,type,data,created_at) VALUES (?,?,?,?,?,?)",
  ).run("item", "message", 0, "text", JSON.stringify({ text: title }), 1);
  const query: SyncQuery = async (sql, params = []) =>
    db.query(sql).all(...(params as (string | number | null)[])) as Awaited<
      ReturnType<SyncQuery>
    >;
  const bytes = () => new Uint8Array(db.serialize()).buffer;
  return { db, query, bytes };
}

function mockServer() {
  const files = new Map<
    string,
    { bytes: Uint8Array<ArrayBuffer>; etag: string }
  >();
  const calls: { url: string; method: string; init: RequestInit }[] = [];
  let revision = 0;
  let mode = "ok";
  let beforePut: (() => void) | undefined;
  const request = (async (
    input: string | URL | Request,
    init: RequestInit = {},
  ) => {
    const url = String(input),
      method = init.method ?? "GET";
    calls.push({ url, method, init });
    expect(url).toStartWith("https://dav.example.test/");
    expect(init).toMatchObject({
      mode: "cors",
      redirect: "error",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      cache: "no-store",
    });
    if (mode === "offline" || mode === "cors")
      throw new TypeError("synthetic network failure");
    if (mode === "401") return new Response("", { status: 401 });
    if (mode === "redirect")
      return new Response("", {
        status: 302,
        headers: { Location: "https://redirect.example.test/" },
      });
    if (mode === "wait")
      return await new Promise<Response>((_, reject) =>
        init.signal!.addEventListener(
          "abort",
          () => reject(new Error("aborted")),
          { once: true },
        ),
      );
    let file = files.get(url);
    if (method === "PUT") {
      if (beforePut && url.endsWith("wanmo-snapshot-v1.bin")) {
        const action = beforePut;
        beforePut = undefined;
        action();
        file = files.get(url);
      }
      const headers = new Headers(init.headers);
      if (
        mode !== "unconditional" &&
        ((headers.get("If-None-Match") === "*" && file) ||
          (headers.has("If-Match") && file?.etag !== headers.get("If-Match")))
      )
        return new Response(null, { status: 412 });
      const bytes = new Uint8Array(init.body as Uint8Array<ArrayBuffer>);
      file = { bytes, etag: `"revision-${++revision}"` };
      files.set(url, file);
      return new Response(null, {
        status: 201,
        headers: mode === "no-etag" ? {} : { ETag: file.etag },
      });
    }
    if (!file) return new Response(null, { status: 404 });
    const headers =
      mode === "no-etag"
        ? {}
        : { ETag: mode === "weak-etag" ? "W/" + file.etag : file.etag };
    return new Response(method === "HEAD" ? null : file.bytes, { headers });
  }) as typeof fetch;
  return {
    files,
    calls,
    request,
    setMode: (value: string) => {
      mode = value;
    },
    race: (action: () => void) => {
      beforePut = action;
    },
  };
}

function instance(server: ReturnType<typeof mockServer>, title: string) {
  const local = fixture(title);
  let merges = 0;
  const store: SnapshotStore = {
    export: async () => local.bytes(),
    merge: async (bytes) => {
      const incoming = Database.deserialize(new Uint8Array(bytes));
      const query: SyncQuery = async (sql, params = []) =>
        incoming
          .query(sql)
          .all(...(params as (string | number | null)[])) as Awaited<
          ReturnType<SyncQuery>
        >;
      try {
        const rows = await validateSyncDb(query);
        local.db.exec("BEGIN");
        try {
          await appendSyncRows(rows, local.query);
          local.db.exec("COMMIT");
        } catch (e) {
          local.db.exec("ROLLBACK");
          throw e;
        }
        merges++;
      } finally {
        incoming.close();
      }
    },
  };
  return {
    sync: new DavSync(store, () => {}, server.request),
    local,
    merges: () => merges,
  };
}

describe("WebDAV encrypted snapshots", () => {
  test("private worker diagnostics retain only fixed error categories", () => {
    const previous = Object.getOwnPropertyDescriptor(globalThis, "self");
    let diagnostic: unknown;
    Object.defineProperty(globalThis, "self", {
      configurable: true,
      value: {
        name: "private-sync",
        postMessage: (value: unknown) => {
          diagnostic = value;
        },
      },
    });
    try {
      poolLog("db.pool.install.failed", {
        error: "synthetic detail",
        message: "synthetic detail",
        bytes: 512,
      });
      expect(diagnostic).toEqual({
        type: "sahpool-log",
        event: "db.pool.install.failed",
        data: { error: "storage", message: "storage", bytes: 512 },
      });
    } finally {
      if (previous) Object.defineProperty(globalThis, "self", previous);
      else Reflect.deleteProperty(globalThis, "self");
    }
  });
  test("authenticates version, payload and independent passphrase", async () => {
    const local = fixture("synthetic conversation");
    const sealed = await sealSnapshot(local.bytes(), config.passphrase);
    expect(
      await digest(await openSnapshot(sealed.buffer, config.passphrase)),
    ).toBe(await digest(local.bytes()));
    expect(new TextDecoder().decode(sealed)).not.toContain(
      "synthetic conversation",
    );
    await expect(
      openSnapshot(sealed.buffer, "incorrect-passphrase"),
    ).rejects.toThrow("decrypt");
    const damaged = sealed.slice();
    damaged[damaged.length - 1] ^= 1;
    await expect(
      openSnapshot(damaged.buffer, config.passphrase),
    ).rejects.toThrow("decrypt");
    const version = sealed.slice();
    version[10] = 50;
    await expect(
      openSnapshot(version.buffer, config.passphrase),
    ).rejects.toThrow("format");
    await expect(
      openSnapshot(new ArrayBuffer(64 * 1024 * 1024 + 1), config.passphrase),
    ).rejects.toThrow("size");
    local.db.close();
  });

  test("allowlist excludes configuration; validates columns before import", async () => {
    const local = fixture("safe");
    expect(await validateSyncDb(local.query)).toHaveProperty("conversations");
    expect(SYNC_COLUMNS).not.toHaveProperty("custom_providers");
    expect(SYNC_COLUMNS).not.toHaveProperty("js_plugins");
    expect(SYNC_COLUMNS).not.toHaveProperty("voice_settings");
    expect(SYNC_COLUMNS).not.toHaveProperty("request_logs");
    expect(SYNC_COLUMNS.sampling_presets).not.toContain("providers");
    expect(SYNC_COLUMNS.conversations).not.toContain("extra_body");
    local.db.exec("CREATE TABLE local_preferences (id, value)");
    await expect(validateSyncDb(local.query)).rejects.toThrow("format");
    local.db.exec(
      "DROP TABLE local_preferences; ALTER TABLE conversations ADD COLUMN extra_body",
    );
    await expect(validateSyncDb(local.query)).rejects.toThrow("format");
    local.db.close();
  });

  test("rejects unsupported rows and duplicate identities before merge", async () => {
    const local = fixture("synthetic row");
    local.db.exec("UPDATE messages SET role='unsupported'");
    await expect(validateSyncDb(local.query)).rejects.toThrow("format");
    local.db.exec(
      "UPDATE messages SET role='user'; UPDATE message_items SET data='{}'",
    );
    await expect(validateSyncDb(local.query)).rejects.toThrow("format");
    local.db
      .query("UPDATE message_items SET data=?")
      .run(JSON.stringify({ text: "synthetic row" }));
    local.db.exec("INSERT INTO conversations SELECT * FROM conversations");
    await expect(validateSyncDb(local.query)).rejects.toThrow("format");
    local.db.close();
  });

  test("fresh projection excludes private rows and both stored and inline media by default", async () => {
    const local = fixture("safe projection");
    local.db.exec(
      "ATTACH DATABASE ':memory:' AS exp; ATTACH DATABASE ':memory:' AS davsafe",
    );
    for (const table of Object.keys(SYNC_COLUMNS))
      local.db.exec(
        `CREATE TABLE exp.${quote(table)} AS SELECT * FROM main.${quote(table)}`,
      );
    local.db.exec(
      "CREATE TABLE exp.custom_providers(api_key); INSERT INTO exp.custom_providers VALUES ('synthetic-private-key')",
    );
    local.db.exec(
      "INSERT INTO exp.media(id,mime_type,size_bytes) VALUES ('media','image/png',1)",
    );
    local.db
      .query(
        "INSERT INTO exp.message_items (id,message_id,type,data) VALUES (?,?,?,?)",
      )
      .run(
        "attachment",
        "message",
        "file",
        JSON.stringify({ url: "data:image/png;base64,AA==" }),
      );
    await projectSyncSnapshot(local.query, false);
    local.db.exec("VACUUM davsafe");
    expect(
      local.db.query("SELECT count(*) AS n FROM davsafe.media").get(),
    ).toEqual({ n: 0 });
    expect(
      local.db.query("SELECT count(*) AS n FROM davsafe.message_items").get(),
    ).toEqual({ n: 1 });
    const bytes = new TextDecoder().decode(local.db.serialize("davsafe"));
    expect(bytes).not.toContain("synthetic-private-key");
    expect(bytes).not.toContain("data:image/png");
    local.db.exec(
      "DETACH DATABASE davsafe; ATTACH DATABASE ':memory:' AS davsafe",
    );
    await projectSyncSnapshot(local.query, true);
    expect(
      local.db.query("SELECT count(*) AS n FROM davsafe.media").get(),
    ).toEqual({ n: 1 });
    expect(
      local.db.query("SELECT count(*) AS n FROM davsafe.message_items").get(),
    ).toEqual({ n: 2 });
    local.db.close();
  });

  test("copies relationships without rewriting ordinary text equal to an identifier", async () => {
    const local = fixture("local"),
      remote = fixture("conversation");
    remote.db
      .query("UPDATE message_items SET data=?")
      .run(JSON.stringify({ text: "message" }));
    remote.db.exec(
      "INSERT INTO media(id,conv_id,mime_type,size_bytes) VALUES ('media','conversation','image/png',1)",
    );
    remote.db
      .query(
        "INSERT INTO message_items(id,message_id,sequence_index,type,data) VALUES (?,?,?,?,?)",
      )
      .run(
        "media-item",
        "message",
        1,
        "text",
        JSON.stringify({ text: "{{inlay::media}}" }),
      );
    await appendSyncRows(await readSyncRows(remote.query), local.query);
    const copied = local.db
      .query("SELECT title FROM conversations WHERE id <> 'conversation'")
      .get();
    expect(copied).toEqual({ title: "conversation" });
    expect(
      local.db
        .query("SELECT data FROM message_items WHERE id LIKE '%-item'")
        .get(),
    ).toEqual({ data: JSON.stringify({ text: "message" }) });
    const media = local.db
      .query<{ id: string }, []>("SELECT id FROM media")
      .get()!;
    expect(
      local.db
        .query("SELECT data FROM message_items WHERE id = 'media-item'")
        .get(),
    ).toEqual({ data: JSON.stringify({ text: `{{inlay::${media.id}}}` }) });
    local.db.close();
    remote.db.close();
  });

  test("merge retains both graphs, references, local-only configuration and idempotence without clocks", async () => {
    const a = fixture("local"),
      b = fixture("remote");
    a.db.exec(
      "CREATE TABLE custom_providers (api_key); INSERT INTO custom_providers VALUES ('synthetic-private-key')",
    );
    const incoming = await readSyncRows(b.query);
    expect(await appendSyncRows(incoming, a.query)).toBe(3);
    const conversations = a.db
      .query("SELECT title FROM conversations ORDER BY title")
      .all();
    expect(conversations).toEqual([{ title: "local" }, { title: "remote" }]);
    expect(
      a.db
        .query(
          "SELECT count(*) AS n FROM messages m JOIN conversations c ON m.conv_id=c.id JOIN message_items i ON i.message_id=m.id",
        )
        .get(),
    ).toEqual({ n: 2 });
    expect(await appendSyncRows(incoming, a.query)).toBe(0);
    expect(a.db.query("SELECT api_key FROM custom_providers").get()).toEqual({
      api_key: "synthetic-private-key",
    });
    a.db.close();
    b.db.close();
  });
});

describe("two synthetic devices and conditional mock server", () => {
  test("initial choice, upload, download/merge, review, no-change skip and auto lifecycle", async () => {
    const server = mockServer(),
      a = instance(server, "device A"),
      b = instance(server, "device B");
    expect(server.calls).toHaveLength(0);
    await a.sync.connect(config);
    expect(a.sync.state.status).toBe("initial-empty");
    expect(server.calls.every((c) => c.method === "GET")).toBe(true);
    await a.sync.sync();
    expect(a.sync.state.error).toBe("initial");
    await a.sync.connect(config);
    await a.sync.sync(true);
    expect(a.sync.state.status).toBe("ready");
    expect(a.sync.state.lastSync).toBeNumber();
    await b.sync.connect(config);
    expect(b.sync.state.status).toBe("initial-remote");
    await b.sync.sync(true);
    expect(b.sync.state.error).toBe("initial");
    await b.sync.merge();
    expect(b.sync.state.status).toBe("review");
    expect(
      b.local.db.query("SELECT count(*) AS n FROM conversations").get(),
    ).toEqual({ n: 2 });
    await b.sync.sync();
    expect(b.sync.state.error).toBe("review");
    await b.sync.uploadReviewed();
    expect(b.sync.state.status).toBe("ready");
    const before = server.calls.length;
    await b.sync.sync();
    expect(b.sync.state.status).toBe("skipped");
    expect(server.calls.slice(before).map((c) => c.method)).toEqual(["HEAD"]);
    b.sync.setAuto(true);
    expect(b.sync.state.auto).toBe(true);
    await b.sync.tick(Date.now() + 360_000, false);
    expect(server.calls.length).toBe(before + 1);
    await b.sync.tick(Date.now() + 360_000, true);
    expect(b.sync.state.status).toBe("skipped");
    b.sync.setAuto(false);
    const count = server.calls.length;
    await b.sync.tick(Date.now() + 720_000, true);
    expect(server.calls.length).toBe(count);
    b.sync.disconnect();
    expect(b.sync.state.status).toBe("disconnected");
    expect(b.sync.state.lastSync).toBeUndefined();
    expect(server.files.has(snapshotUrl(config))).toBe(true);
    a.local.db.close();
    b.local.db.close();
  }, 30_000);

  test("racing uploads return 412, preserve local/remote, pause auto, then merge and review", async () => {
    const server = mockServer(),
      a = instance(server, "original"),
      b = instance(server, "other");
    await a.sync.connect(config);
    await a.sync.sync(true);
    await b.sync.connect(config);
    await b.sync.merge();
    await b.sync.uploadReviewed();
    await a.sync.merge();
    await a.sync.uploadReviewed();
    a.sync.setAuto(true);
    a.local.db.exec("UPDATE conversations SET title='edited A'");
    const current = server.files.get(snapshotUrl(config))!;
    server.race(() =>
      server.files.set(snapshotUrl(config), {
        ...current,
        etag: '"concurrent-device"',
      }),
    );
    await a.sync.sync();
    expect(a.sync.state).toMatchObject({ status: "conflict", auto: false });
    expect(server.files.get(snapshotUrl(config))!.etag).toBe(
      '"concurrent-device"',
    );
    expect(
      a.local.db
        .query("SELECT title FROM conversations WHERE id='conversation'")
        .get(),
    ).toEqual({ title: "edited A" });
    await a.sync.merge();
    expect(a.sync.state.status).toBe("review");
    await a.sync.uploadReviewed();
    expect(a.sync.state.status).toBe("ready");
    a.local.db.close();
    b.local.db.close();
  }, 30_000);

  test.each(["offline", "cors", "401", "redirect"])(
    "safe connection failure: %s",
    async (mode) => {
      const server = mockServer(),
        a = instance(server, "keep me");
      server.setMode(mode);
      const before = await digest(a.local.bytes());
      await a.sync.connect(config);
      expect(a.sync.state.status).toBe("error");
      expect(a.sync.state.auto).toBe(false);
      expect(await digest(a.local.bytes())).toBe(before);
      expect(a.merges()).toBe(0);
      expect(JSON.stringify(a.sync.state)).not.toContain(config.password);
      expect(JSON.stringify(a.sync.state)).not.toContain(config.url);
      a.local.db.close();
    },
  );

  test.each(["no-etag", "weak-etag", "unconditional"])(
    "blocks unreliable server writes: %s",
    async (mode) => {
      const server = mockServer(),
        a = instance(server, "keep me");
      server.setMode(mode);
      await a.sync.connect(config);
      await a.sync.sync(true);
      expect(a.sync.state.status).toBe("error");
      expect(a.sync.state.auto).toBe(false);
      expect(server.files.has(snapshotUrl(config))).toBe(false);
      a.local.db.close();
    },
  );

  test("wrong passphrase, corruption and remote removal never alter local data", async () => {
    const server = mockServer(),
      a = instance(server, "A"),
      b = instance(server, "B");
    await a.sync.connect(config);
    await a.sync.sync(true);
    const before = await digest(b.local.bytes());
    await b.sync.connect({ ...config, passphrase: "wrong-passphrase" });
    expect(b.sync.state.error).toBe("decrypt");
    expect(await digest(b.local.bytes())).toBe(before);
    const file = server.files.get(snapshotUrl(config))!;
    const damaged = file.bytes.slice();
    damaged[damaged.length - 1] ^= 1;
    server.files.set(snapshotUrl(config), {
      bytes: damaged,
      etag: '"damaged"',
    });
    await b.sync.connect(config);
    expect(b.sync.state.error).toBe("decrypt");
    expect(b.merges()).toBe(0);
    expect(await digest(b.local.bytes())).toBe(before);
    server.files.delete(snapshotUrl(config));
    a.sync.setAuto(true);
    await a.sync.sync();
    expect(a.sync.state).toMatchObject({ status: "conflict", auto: false });
    expect(
      a.local.db.query("SELECT count(*) AS n FROM conversations").get(),
    ).toEqual({ n: 1 });
    a.local.db.close();
    b.local.db.close();
  }, 30_000);

  test("mutual exclusion, cancellation and retry backoff", async () => {
    const server = mockServer(),
      a = instance(server, "A");
    server.setMode("wait");
    const pending = a.sync.connect(config);
    await Bun.sleep(10);
    await a.sync.connect(config);
    expect(server.calls).toHaveLength(1);
    a.sync.cancel();
    await pending;
    expect(a.sync.state.error).toBe("cancelled");
    server.setMode("ok");
    await a.sync.connect(config);
    await a.sync.sync(true);
    a.sync.setAuto(true);
    server.setMode("offline");
    await a.sync.tick(Date.now() + 360_000, true);
    const count = server.calls.length;
    await a.sync.tick(Date.now(), true);
    expect(server.calls.length).toBe(count);
    expect(a.sync.state.auto).toBe(true);
    server.setMode("wait");
    const stopping = a.sync.sync();
    await Bun.sleep(10);
    a.sync.disconnect();
    await stopping;
    expect(a.sync.state.status).toBe("disconnected");
    expect(a.sync.state.lastSync).toBeUndefined();
    a.local.db.close();
  }, 30_000);

  test.each([
    "http://dav.example.test/",
    "https://user:password@dav.example.test/",
    "https://dav.example.test/?token=synthetic",
    "https://dav.example.test/#secret",
  ])("rejects disallowed URL before any request: %s", async (url) => {
    const server = mockServer(),
      a = instance(server, "A");
    await a.sync.connect({ ...config, url });
    expect(a.sync.state.error).toBe("url");
    expect(server.calls).toHaveLength(0);
    a.local.db.close();
  });
});

async function realSchemaDevice(
  server: ReturnType<typeof mockServer>,
  body: string,
) {
  const db = new Database(":memory:");
  const query: SyncQuery = async (sql, params = []) =>
    db.query(sql).all(...(params as (string | number | null)[])) as Awaited<
      ReturnType<SyncQuery>
    >;
  let batches = 0;
  const client = {
    sql: (sql: string | TemplateStringsArray, ...params: unknown[]) =>
      query(typeof sql === "string" ? sql : sql.join("?"), params),
    batch: async (build: (tag: SqlTag) => Statement[]) => {
      batches++;
      const statements = build((sql, ...params) => ({
        sql: typeof sql === "string" ? sql : sql.join("?"),
        params,
      }));
      db.transaction(() => {
        for (const { sql, params } of statements)
          db.query(sql).run(...(params as (string | number | null)[]));
      })();
      return [];
    },
  } as SQLocalDrizzle;
  await runMigrations(client);
  await runMigrations(client);
  expect(batches).toBe(1);
  expect(db.query("PRAGMA foreign_key_check").all()).toEqual([]);
  db.exec(
    "INSERT INTO characters(id,name,created_at,updated_at) VALUES ('character','Synthetic character',1,1); INSERT INTO sampling_presets(id,name,created_at,updated_at) VALUES ('preset','Synthetic preset',1,1)",
  );
  for (const id of ["conflict", "steady"]) {
    db.query(
      "INSERT INTO conversations(id,title,default_model,preset_id,created_at,updated_at) VALUES (?,?,?,?,1,1)",
    ).run(id, id, "synthetic-model", "preset");
    db.query(
      "INSERT INTO messages(id,conv_id,role,created_at,updated_at) VALUES (?,?,?,1,1)",
    ).run(id + "-message", id, "user");
    db.query(
      "INSERT INTO message_items(id,message_id,sequence_index,type,data,created_at) VALUES (?,?,0,'text',?,1)",
    ).run(
      id + "-item",
      id + "-message",
      JSON.stringify({ text: id === "conflict" ? body : "Unchanged history" }),
    );
    db.query(
      "INSERT INTO conversation_characters(conv_id,character_id,created_at) VALUES (?,'character',1)",
    ).run(id);
  }
  const snapshot = async (media = false) => {
    db.exec(
      "ATTACH DATABASE ':memory:' AS exp; ATTACH DATABASE ':memory:' AS davsafe",
    );
    try {
      for (const table of Object.keys(SYNC_COLUMNS))
        db.exec(
          `CREATE TABLE exp.${quote(table)} AS SELECT * FROM main.${quote(table)}`,
        );
      await projectSyncSnapshot(query, media);
      return new Uint8Array(db.serialize("davsafe")).buffer;
    } finally {
      db.exec("DETACH DATABASE davsafe; DETACH DATABASE exp");
    }
  };
  let imported = 0;
  const store: SnapshotStore = {
    export: snapshot,
    merge: async (bytes) => {
      const incoming = Database.deserialize(new Uint8Array(bytes));
      try {
        const rows = await validateSyncDb(
          async (sql, params = []) =>
            incoming
              .query(sql)
              .all(...(params as (string | number | null)[])) as Awaited<
              ReturnType<SyncQuery>
            >,
        );
        db.exec("PRAGMA foreign_keys=OFF; BEGIN");
        try {
          imported = await appendSyncRows(rows, query);
          if (db.query("PRAGMA foreign_key_check").all().length)
            throw new Error("synthetic merge foreign keys");
          db.exec("COMMIT");
        } catch (error) {
          db.exec("ROLLBACK");
          throw error;
        } finally {
          db.exec("PRAGMA foreign_keys=ON");
        }
      } finally {
        incoming.close();
      }
    },
  };
  return {
    db,
    query,
    snapshot,
    imported: () => imported,
    store,
    sync: new DavSync(store, () => {}, server.request),
  };
}

test("real schema: alternating devices converge without copying unchanged history", async () => {
  const server = mockServer(),
    a = await realSchemaDevice(server, "Device A edit"),
    b = await realSchemaDevice(server, "Device B edit");
  try {
    b.db.exec(
      "UPDATE conversations SET updated_at=100000; UPDATE messages SET updated_at=100000; UPDATE characters SET updated_at=100000; UPDATE sampling_presets SET updated_at=100000",
    );
    await a.sync.connect(config);
    await a.sync.sync(true);
    expect(a.sync.state.status).toBe("ready");
    for (let round = 0; round < 6; round++) {
      const device = round % 2 === 0 ? b : a;
      device.sync.disconnect();
      await device.sync.connect(config);
      await device.sync.merge();
      expect(device.sync.state.status).toBe("review");
      expect(
        device.db
          .query("SELECT count(*) AS n FROM conversations WHERE title='steady'")
          .get(),
      ).toEqual({ n: 1 });
      expect(
        device.db.query("SELECT count(*) AS n FROM sampling_presets").get(),
      ).toEqual({ n: 1 });
      expect(
        device.db.query("SELECT count(*) AS n FROM conversations").get(),
      ).toEqual({ n: 3 });
      expect(
        device.db.query("SELECT count(*) AS n FROM messages").get(),
      ).toEqual({ n: 3 });
      expect(
        device.db.query("SELECT count(*) AS n FROM characters").get(),
      ).toEqual({ n: 1 });
      expect(
        device.db
          .query(
            "SELECT data FROM message_items WHERE data LIKE '%Device %' ORDER BY data",
          )
          .all(),
      ).toEqual([
        { data: JSON.stringify({ text: "Device A edit" }) },
        { data: JSON.stringify({ text: "Device B edit" }) },
      ]);
      await device.store.merge(await device.snapshot());
      expect(device.imported()).toBe(0);
      await device.sync.uploadReviewed();
      expect(device.sync.state.status).toBe("ready");
    }
  } finally {
    a.db.close();
    b.db.close();
  }
}, 30000);

test("probe stays in the selected directory when ancestors contain the snapshot filename", async () => {
  const server = mockServer(),
    local = fixture("synthetic");
  const device = new DavSync(
    { export: async () => local.bytes(), merge: async () => {} },
    () => {},
    server.request,
  );
  const nested = {
    ...config,
    url: "https://dav.example.test/wanmo-snapshot-v1.bin/parent/",
  };
  try {
    await device.connect(nested);
    await device.sync(true);
    expect(device.state.status).toBe("ready");
    const parent = new URL(snapshotUrl(nested)).pathname.replace(/[^/]+$/, "");
    const probes = server.calls.filter((call) =>
      new URL(call.url).pathname.split("/").at(-1)!.startsWith("wanmo-check-"),
    );
    expect(probes.length).toBe(4);
    for (const call of probes)
      expect(new URL(call.url).pathname.replace(/[^/]+$/, "")).toBe(parent);
  } finally {
    local.db.close();
  }
});

test("real schema: default media exclusion preserves local avatars and permits missing media references", async () => {
  const server = mockServer(),
    source = await realSchemaDevice(server, "same"),
    target = await realSchemaDevice(server, "same");
  try {
    source.db.exec(
      "INSERT INTO media(id,mime_type,size_bytes) VALUES ('avatar','image/png',1); UPDATE characters SET avatar_media_id='avatar',background_media_id='avatar'",
    );
    source.db
      .query("UPDATE characters SET assets=?")
      .run(JSON.stringify([{ mediaId: "avatar" }]));
    // Add stricter avatar FKs to the real migrated schema, beyond its current constraints.
    target.db.exec("PRAGMA foreign_keys=OFF");
    const create = (
      target.db
        .query(
          "SELECT sql FROM sqlite_master WHERE type='table' AND name='characters'",
        )
        .get() as { sql: string }
    ).sql;
    const indexes = target.db
      .query(
        "SELECT sql FROM sqlite_master WHERE type='index' AND tbl_name='characters' AND sql IS NOT NULL",
      )
      .all() as { sql: string }[];
    target.db.exec(
      "CREATE TEMP TABLE saved_characters AS SELECT * FROM characters; DROP TABLE characters",
    );
    target.db.exec(
      create.replace(
        /\)\s*$/,
        ", FOREIGN KEY(avatar_media_id) REFERENCES media(id), FOREIGN KEY(background_media_id) REFERENCES media(id))",
      ),
    );
    target.db.exec(
      "INSERT INTO characters SELECT * FROM saved_characters; DROP TABLE saved_characters",
    );
    for (const index of indexes) target.db.exec(index.sql);
    target.db.exec("PRAGMA foreign_keys=ON");
    const bytes = await source.snapshot();
    const copy = Database.deserialize(new Uint8Array(bytes));
    expect(copy.query("SELECT count(*) AS n FROM media").get()).toEqual({
      n: 0,
    });
    copy.close();
    target.db.exec(
      "DELETE FROM conversation_characters; DELETE FROM characters",
    );
    await target.store.merge(bytes);
    expect(
      target.db
        .query(
          "SELECT avatar_media_id,background_media_id,assets FROM characters",
        )
        .get(),
    ).toEqual({
      avatar_media_id: null,
      background_media_id: null,
      assets: null,
    });
    target.db.exec(
      "INSERT INTO media(id,mime_type,size_bytes) VALUES ('local-avatar','image/png',1); UPDATE characters SET avatar_media_id='local-avatar',background_media_id='local-avatar'",
    );
    await target.store.merge(bytes);
    expect(target.imported()).toBe(0);
    expect(
      target.db.query("SELECT avatar_media_id FROM characters").get(),
    ).toEqual({ avatar_media_id: "local-avatar" });
    expect(target.db.query("PRAGMA foreign_key_check").all()).toEqual([]);
    expect(target.db.query("PRAGMA integrity_check").get()).toEqual({
      integrity_check: "ok",
    });
  } finally {
    source.db.close();
    target.db.close();
  }
});
