import { msg } from "@/lib/config/constants";

const IV_BYTES = 12;
const PBKDF2_ITERATIONS = 100_000;
const SALT = "wanmo-transfer";
const LEGACY_SALT = "unorouter-transfer";

async function deriveKey(
  secret: string,
  salt: string,
  iterations: number,
): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const material = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: enc.encode(salt),
      iterations,
    },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptTransfer(
  bytes: ArrayBuffer,
  secret: string,
  salt = SALT,
  iterations = PBKDF2_ITERATIONS,
): Promise<Uint8Array<ArrayBuffer>> {
  const key = await deriveKey(secret, salt, iterations);
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    bytes,
  );
  const out = new Uint8Array(IV_BYTES + cipher.byteLength);
  out.set(iv, 0);
  out.set(new Uint8Array(cipher), IV_BYTES);
  return out;
}

export async function decryptTransfer(
  payload: ArrayBuffer,
  secret: string,
  salt?: string,
  iterations = PBKDF2_ITERATIONS,
): Promise<ArrayBuffer> {
  if (payload.byteLength <= IV_BYTES)
    throw new Error(msg("ERRORS.TRANSFER_BAD_CODE"));
  const iv = payload.slice(0, IV_BYTES);
  const ciphertext = payload.slice(IV_BYTES);
  // Only legacy transfers may retry a salt; explicit WebDAV parameters are exact.
  for (const candidate of salt === undefined ? [SALT, LEGACY_SALT] : [salt]) {
    const key = await deriveKey(secret, candidate, iterations);
    try {
      return await crypto.subtle.decrypt(
        { name: "AES-GCM", iv },
        key,
        ciphertext,
      );
    } catch (err) {
      if (!(err instanceof DOMException) || err.name !== "OperationError")
        throw err;
    }
  }
  throw new Error(msg("ERRORS.TRANSFER_BAD_CODE"));
}
