import { db } from "./db";
import { eq, and, lt, desc } from "drizzle-orm";
import {
  users,
  webauthnCredentials,
  encryptedFiles,
  auditLogs,
  webauthnChallenges,
  type User,
  type InsertUser,
  type WebauthnCredential,
  type InsertWebauthnCredential,
  type EncryptedFile,
  type InsertEncryptedFile,
  type AuditLog,
  type InsertAuditLog,
  type WebauthnChallenge,
  type InsertWebauthnChallenge,
} from "@shared/schema";

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  // WebAuthn Credentials
  getCredentialsByUserId(userId: string): Promise<WebauthnCredential[]>;
  getCredentialByCredentialId(credentialId: string): Promise<WebauthnCredential | undefined>;
  createCredential(credential: InsertWebauthnCredential): Promise<WebauthnCredential>;
  updateCredentialCounter(credentialId: string, counter: number): Promise<void>;
  
  // WebAuthn Challenges
  createChallenge(challenge: InsertWebauthnChallenge): Promise<WebauthnChallenge>;
  getChallenge(challenge: string): Promise<WebauthnChallenge | undefined>;
  deleteChallenge(challenge: string): Promise<void>;
  cleanupExpiredChallenges(): Promise<void>;
  
  // Encrypted Files
  getFilesByUserId(userId: string): Promise<EncryptedFile[]>;
  getFileById(id: string, userId: string): Promise<EncryptedFile | undefined>;
  createFile(file: InsertEncryptedFile): Promise<EncryptedFile>;
  deleteFile(id: string, userId: string): Promise<boolean>;
  
  // Audit Logs
  getLogsByUserId(userId: string, limit?: number): Promise<AuditLog[]>;
  createLog(log: InsertAuditLog): Promise<AuditLog>;
}

export class DatabaseStorage implements IStorage {
  // Users
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async createUser(user: InsertUser): Promise<User> {
    const [newUser] = await db.insert(users).values(user).returning();
    return newUser;
  }

  // WebAuthn Credentials
  async getCredentialsByUserId(userId: string): Promise<WebauthnCredential[]> {
    return db.select().from(webauthnCredentials).where(eq(webauthnCredentials.userId, userId));
  }

  async getCredentialByCredentialId(credentialId: string): Promise<WebauthnCredential | undefined> {
    const [credential] = await db
      .select()
      .from(webauthnCredentials)
      .where(eq(webauthnCredentials.credentialId, credentialId));
    return credential;
  }

  async createCredential(credential: InsertWebauthnCredential): Promise<WebauthnCredential> {
    const [newCredential] = await db.insert(webauthnCredentials).values(credential).returning();
    return newCredential;
  }

  async updateCredentialCounter(credentialId: string, counter: number): Promise<void> {
    await db
      .update(webauthnCredentials)
      .set({ counter })
      .where(eq(webauthnCredentials.credentialId, credentialId));
  }

  // WebAuthn Challenges
  async createChallenge(challenge: InsertWebauthnChallenge): Promise<WebauthnChallenge> {
    const [newChallenge] = await db.insert(webauthnChallenges).values(challenge).returning();
    return newChallenge;
  }

  async getChallenge(challenge: string): Promise<WebauthnChallenge | undefined> {
    const [found] = await db
      .select()
      .from(webauthnChallenges)
      .where(eq(webauthnChallenges.challenge, challenge));
    return found;
  }

  async deleteChallenge(challenge: string): Promise<void> {
    await db.delete(webauthnChallenges).where(eq(webauthnChallenges.challenge, challenge));
  }

  async cleanupExpiredChallenges(): Promise<void> {
    await db.delete(webauthnChallenges).where(lt(webauthnChallenges.expiresAt, new Date()));
  }

  // Encrypted Files
  async getFilesByUserId(userId: string): Promise<EncryptedFile[]> {
    return db
      .select()
      .from(encryptedFiles)
      .where(eq(encryptedFiles.userId, userId))
      .orderBy(desc(encryptedFiles.createdAt));
  }

  async getFileById(id: string, userId: string): Promise<EncryptedFile | undefined> {
    const [file] = await db
      .select()
      .from(encryptedFiles)
      .where(and(eq(encryptedFiles.id, id), eq(encryptedFiles.userId, userId)));
    return file;
  }

  async createFile(file: InsertEncryptedFile): Promise<EncryptedFile> {
    const [newFile] = await db.insert(encryptedFiles).values(file).returning();
    return newFile;
  }

  async deleteFile(id: string, userId: string): Promise<boolean> {
    const result = await db
      .delete(encryptedFiles)
      .where(and(eq(encryptedFiles.id, id), eq(encryptedFiles.userId, userId)))
      .returning();
    return result.length > 0;
  }

  // Audit Logs
  async getLogsByUserId(userId: string, limit: number = 100): Promise<AuditLog[]> {
    return db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.userId, userId))
      .orderBy(desc(auditLogs.createdAt))
      .limit(limit);
  }

  async createLog(log: InsertAuditLog): Promise<AuditLog> {
    const [newLog] = await db.insert(auditLogs).values(log).returning();
    return newLog;
  }
}

export const storage = new DatabaseStorage();
