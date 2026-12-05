import { decryptTransfer, encryptTransfer } from "../transfer/crypto";
import { digest, MAX_SNAPSHOT_BYTES, SyncError } from "./policy";

const MAGIC = new TextEncoder().encode("WANMO-DAV-1\0");
const ITERATIONS = 600_000;
const SALT_BYTES = 16;
const enc = new TextEncoder();
const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

export function checkSize(size: number) {
  if (size > MAX_SNAPSHOT_BYTES || size < 512) throw new SyncError("size");
}

export async function sealSnapshot(bytes: ArrayBuffer, passphrase: string) {
  checkSize(bytes.byteLength);
  if (passphrase.length < 12) throw new SyncError("decrypt");
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const hash = enc.encode(await digest(bytes));
  const plain = new Uint8Array(MAGIC.length + hash.length + bytes.byteLength);
  plain.set(MAGIC);
  plain.set(hash, MAGIC.length);
  plain.set(new Uint8Array(bytes), MAGIC.length + hash.length);
  const cipher = await encryptTransfer(
    plain.buffer,
    passphrase,
    `wanmo-webdav-v1:${hex(salt)}`,
    ITERATIONS,
  );
  const out = new Uint8Array(MAGIC.length + SALT_BYTES + cipher.length);
  out.set(MAGIC);
  out.set(salt, MAGIC.length);
  out.set(cipher, MAGIC.length + SALT_BYTES);
  if (out.length > MAX_SNAPSHOT_BYTES) throw new SyncError("size");
  return out;
}

export async function openSnapshot(payload: ArrayBuffer, passphrase: string) {
  checkSize(payload.byteLength);
  const bytes = new Uint8Array(payload);
  if (!MAGIC.every((b, i) => bytes[i] === b)) throw new SyncError("format");
  let plain: Uint8Array;
  try {
    plain = new Uint8Array(
      await decryptTransfer(
        payload.slice(MAGIC.length + SALT_BYTES),
        passphrase,
        `wanmo-webdav-v1:${hex(bytes.slice(MAGIC.length, MAGIC.length + SALT_BYTES))}`,
        ITERATIONS,
      ),
    );
  } catch {
    throw new SyncError("decrypt");
  }
  if (!MAGIC.every((b, i) => plain[i] === b)) throw new SyncError("format");
  const result = plain.slice(MAGIC.length + 64).buffer;
  checkSize(result.byteLength);
  if (
    new TextDecoder().decode(plain.slice(MAGIC.length, MAGIC.length + 64)) !==
    (await digest(result))
  )
    throw new SyncError("format");
  if (new TextDecoder().decode(result.slice(0, 16)) !== "SQLite format 3\0")
    throw new SyncError("format");
  return result;
}
