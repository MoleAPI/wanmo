import { expect, test } from "bun:test";
import { env } from "@/lib/config/env";
import { singleDbPath } from "@/lib/db/client/data-migrate/adopt-single-db";
import { mapOrpgImport } from "@/lib/db/client/data/transfer/map";
import { sahPoolDirName } from "@/lib/db/client/sahpool/pool-name";
import { listLocalDatabases } from "@/lib/db/client/sahpool/salvage";
import {
  decryptTransfer,
  encryptTransfer,
} from "@/lib/db/client/transfer/crypto";

test("transfer reads both the previous and current salt and rejects a wrong code", async () => {
  const bytes = new TextEncoder().encode("SQLite format 3\0fixture");
  const secret = "ArchiveCode1";
  const old = await encryptTransfer(bytes.buffer, secret, "unorouter-transfer");
  const current = await encryptTransfer(bytes.buffer, secret);

  for (const { buffer } of [old, current]) {
    expect(new Uint8Array(await decryptTransfer(buffer, secret))).toEqual(
      bytes,
    );
    await expect(decryptTransfer(buffer, "wrong")).rejects.toThrow(
      "ERRORS.TRANSFER_BAD_CODE",
    );
  }
});

test("older ORPG exports retain their lorebooks", () => {
  const imported = mapOrpgImport({
    _unorouter_extension: { lorebooks: [{ id: "book", name: "Old lorebook" }] },
  });

  expect(imported.lorebooks.map(({ lorebook }) => lorebook.name)).toEqual([
    "Old lorebook",
  ]);
});

test("keeps older OPFS pools intact without opening them for any account", async () => {
  const previous = Object.getOwnPropertyDescriptor(navigator, "storage");
  const legacy = "unorouter.sqlite";
  const current = `${env.appName.toLowerCase()}.sqlite`;
  const names = [
    sahPoolDirName(legacy),
    sahPoolDirName("unorouter-42.sqlite3"),
  ];
  const directory = {
    kind: "directory",
    async *entries() {},
  };
  Object.defineProperty(navigator, "storage", {
    configurable: true,
    value: {
      getDirectory: async () => ({
        async *entries() {
          for (const name of names) yield [name, directory];
        },
      }),
    },
  });

  try {
    expect(singleDbPath(42)).not.toBe(legacy);
    expect((await listLocalDatabases()).map((db) => db.dbPath)).toEqual([
      legacy,
      "unorouter-42.sqlite3",
    ]);
    names.push(sahPoolDirName(current));
    expect(singleDbPath(42)).not.toBe(current);
    names.splice(0, names.length, legacy);
    expect(singleDbPath(42)).not.toBe(legacy);
    names.length = 0;
    expect(singleDbPath(42)).not.toBe(singleDbPath(43));
    expect(singleDbPath(42)).not.toBe(singleDbPath(0));
    expect(singleDbPath(42)).not.toBe(current);
  } finally {
    if (previous) Object.defineProperty(navigator, "storage", previous);
    else Reflect.deleteProperty(navigator, "storage");
  }
});
