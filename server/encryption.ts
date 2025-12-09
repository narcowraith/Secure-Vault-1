import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";
const KEY_LENGTH = 32;
const IV_LENGTH = 16;
const SALT_LENGTH = 32;
const TAG_LENGTH = 16;
const PBKDF2_ITERATIONS = 600000;

function getMasterKey(): string {
  const masterKey = process.env.ENCRYPTION_MASTER_KEY;
  if (!masterKey) {
    throw new Error("ENCRYPTION_MASTER_KEY environment variable is required for security");
  }
  if (masterKey.length < 32) {
    throw new Error("ENCRYPTION_MASTER_KEY must be at least 32 characters");
  }
  return masterKey;
}

export function generateSalt(): string {
  return crypto.randomBytes(SALT_LENGTH).toString("base64");
}

export function generateIV(): string {
  return crypto.randomBytes(IV_LENGTH).toString("base64");
}

export function deriveKey(userId: string, salt: string): Buffer {
  const masterKey = getMasterKey();
  const combinedSecret = `${masterKey}:${userId}`;
  const saltBuffer = Buffer.from(salt, "base64");
  return crypto.pbkdf2Sync(combinedSecret, saltBuffer, PBKDF2_ITERATIONS, KEY_LENGTH, "sha256");
}

export function encryptData(data: Buffer, userId: string): {
  encryptedData: string;
  iv: string;
  authTag: string;
  salt: string;
} {
  const salt = generateSalt();
  const iv = crypto.randomBytes(IV_LENGTH);
  const key = deriveKey(userId, salt);

  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(data), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    encryptedData: encrypted.toString("base64"),
    iv: iv.toString("base64"),
    authTag: authTag.toString("base64"),
    salt,
  };
}

export function decryptData(
  encryptedData: string,
  iv: string,
  authTag: string,
  salt: string,
  userId: string
): Buffer {
  const key = deriveKey(userId, salt);
  const ivBuffer = Buffer.from(iv, "base64");
  const encryptedBuffer = Buffer.from(encryptedData, "base64");
  const authTagBuffer = Buffer.from(authTag, "base64");

  const decipher = crypto.createDecipheriv(ALGORITHM, key, ivBuffer);
  decipher.setAuthTag(authTagBuffer);

  const decrypted = Buffer.concat([decipher.update(encryptedBuffer), decipher.final()]);
  return decrypted;
}

export function generateEncryptedFileName(): string {
  return crypto.randomBytes(16).toString("hex") + ".enc";
}

export function hashForAudit(data: string): string {
  return crypto.createHash("sha256").update(data).digest("hex").substring(0, 16);
}
