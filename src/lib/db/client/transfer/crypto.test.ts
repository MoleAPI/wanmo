import { expect, spyOn, test } from "bun:test";
import { decryptTransfer, encryptTransfer } from "./crypto";

const bytes = new TextEncoder().encode("SQLite format 3\0synthetic");
const secret = "SyntheticTransferSecret";
const webdavSalt = "wanmo-webdav-v1:synthetic-salt";

test("migration defaults retain the current 100k salt and legacy compatibility", async () => {
  const current = await encryptTransfer(bytes.buffer, secret);
  expect(
    new Uint8Array(
      await decryptTransfer(current.buffer, secret, "wanmo-transfer", 100_000),
    ),
  ).toEqual(bytes);
  const legacy = await encryptTransfer(
    bytes.buffer,
    secret,
    "unorouter-transfer",
  );
  expect(new Uint8Array(await decryptTransfer(legacy.buffer, secret))).toEqual(
    bytes,
  );
  await expect(decryptTransfer(legacy.buffer, "wrong")).rejects.toThrow(
    "ERRORS.TRANSFER_BAD_CODE",
  );
});

test("explicit WebDAV salt and 600k iterations never fall back or downgrade", async () => {
  const encrypted = await encryptTransfer(
    bytes.buffer,
    secret,
    webdavSalt,
    600_000,
  );
  expect(
    new Uint8Array(
      await decryptTransfer(encrypted.buffer, secret, webdavSalt, 600_000),
    ),
  ).toEqual(bytes);
  await expect(decryptTransfer(encrypted.buffer, secret)).rejects.toThrow(
    "ERRORS.TRANSFER_BAD_CODE",
  );
  await expect(
    decryptTransfer(encrypted.buffer, secret, webdavSalt, 100_000),
  ).rejects.toThrow("ERRORS.TRANSFER_BAD_CODE");
  const weaker = await encryptTransfer(
    bytes.buffer,
    secret,
    webdavSalt,
    100_000,
  );
  await expect(
    decryptTransfer(weaker.buffer, secret, webdavSalt, 600_000),
  ).rejects.toThrow("ERRORS.TRANSFER_BAD_CODE");
  for (const salt of ["wanmo-transfer", "unorouter-transfer"]) {
    const transfer = await encryptTransfer(bytes.buffer, secret, salt, 600_000);
    await expect(
      decryptTransfer(transfer.buffer, secret, webdavSalt, 600_000),
    ).rejects.toThrow("ERRORS.TRANSFER_BAD_CODE");
  }
});

test("non-authentication failures preserve the original DOMException handling", async () => {
  const encrypted = await encryptTransfer(bytes.buffer, secret);
  for (const error of [
    new TypeError("synthetic failure"),
    new DOMException("synthetic failure", "InvalidAccessError"),
  ]) {
    const decrypt = spyOn(crypto.subtle, "decrypt").mockRejectedValueOnce(
      error,
    );
    try {
      await expect(decryptTransfer(encrypted.buffer, secret)).rejects.toBe(
        error,
      );
    } finally {
      decrypt.mockRestore();
    }
  }
});
