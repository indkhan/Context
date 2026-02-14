import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const ENCRYPTION_VERSION = "v1";
const IV_SIZE_BYTES = 12;

function getKeyOrThrow(): Buffer {
  const rawKey = process.env.APP_DATA_ENCRYPTION_KEY;
  if (!rawKey || rawKey.trim().length === 0) {
    throw new Error("APP_DATA_ENCRYPTION_KEY_MISSING");
  }

  return createHash("sha256").update(rawKey, "utf8").digest();
}

export function encryptString(plaintext: string): string {
  const key = getKeyOrThrow();
  const iv = randomBytes(IV_SIZE_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();

  return [
    ENCRYPTION_VERSION,
    iv.toString("base64url"),
    tag.toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}

export function decryptString(payload: string): string {
  const key = getKeyOrThrow();
  const [version, ivPart, tagPart, encryptedPart] = payload.split(".");

  if (
    version !== ENCRYPTION_VERSION ||
    !ivPart ||
    !tagPart ||
    !encryptedPart
  ) {
    throw new Error("INVALID_ENCRYPTED_PAYLOAD");
  }

  const iv = Buffer.from(ivPart, "base64url");
  const tag = Buffer.from(tagPart, "base64url");
  const encrypted = Buffer.from(encryptedPart, "base64url");

  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);

  return Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]).toString("utf8");
}
