import { db } from "./db";
import { eq, and, lt, desc, sql, gte } from "drizzle-orm";
import {
  users,
  webauthnCredentials,
  encryptedFiles,
  auditLogs,
  webauthnChallenges,
  rateLimits,
  userSettings,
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
  type RateLimit,
  type InsertRateLimit,
  type UserSettings,
  type InsertUserSettings,
} from "@shared/schema";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  countUsersByIp(ipAddress: string): Promise<number>;
  
  getCredentialsByUserId(userId: string): Promise<WebauthnCredential[]>;
  getCredentialByCredentialId(credentialId: string): Promise<WebauthnCredential | undefined>;
  createCredential(credential: InsertWebauthnCredential): Promise<WebauthnCredential>;
  updateCredentialCounter(credentialId: string, counter: number): Promise<void>;
  
  createChallenge(challenge: InsertWebauthnChallenge): Promise<WebauthnChallenge>;
  getChallenge(challenge: string): Promise<WebauthnChallenge | undefined>;
  deleteChallenge(challenge: string): Promise<void>;
  cleanupExpiredChallenges(): Promise<void>;
  
  getFilesByUserId(userId: string): Promise<EncryptedFile[]>;
  getFileById(id: string, userId: string): Promise<EncryptedFile | undefined>;
  createFile(file: InsertEncryptedFile): Promise<EncryptedFile>;
  deleteFile(id: string, userId: string): Promise<boolean>;
  getTotalStorageByUserId(userId: string): Promise<number>;
  
  getLogsByUserId(userId: string, limit?: number): Promise<AuditLog[]>;
  createLog(log: InsertAuditLog): Promise<AuditLog>;
  
  checkRateLimit(ipAddress: string, endpoint: string, maxRequests: number, windowSeconds: number): Promise<boolean>;
  incrementRateLimit(ipAddress: string, endpoint: string): Promise<void>;
  cleanupExpiredRateLimits(): Promise<void>;
  
  getUserSettings(userId: string): Promise<UserSettings | undefined>;
  createUserSettings(settings: InsertUserSettings): Promise<UserSettings>;
  updateUserSettings(userId: string, settings: Partial<InsertUserSettings>): Promise<UserSettings | undefined>;
}

export class DatabaseStorage implements IStorage {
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

  async countUsersByIp(ipAddress: string): Promise<number> {
    const result = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(eq(users.registrationIp, ipAddress));
    return result[0]?.count || 0;
  }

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

  async getTotalStorageByUserId(userId: string): Promise<number> {
    const result = await db
      .select({ total: sql<number>`COALESCE(SUM(size), 0)::int` })
      .from(encryptedFiles)
      .where(eq(encryptedFiles.userId, userId));
    return result[0]?.total || 0;
  }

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

  async checkRateLimit(ipAddress: string, endpoint: string, maxRequests: number, windowSeconds: number): Promise<boolean> {
    const windowStart = new Date(Date.now() - windowSeconds * 1000);
    
    const [result] = await db
      .select({ count: sql<number>`COALESCE(SUM(count), 0)::int` })
      .from(rateLimits)
      .where(
        and(
          eq(rateLimits.ipAddress, ipAddress),
          eq(rateLimits.endpoint, endpoint),
          gte(rateLimits.windowStart, windowStart)
        )
      );
    
    return (result?.count || 0) < maxRequests;
  }

  async incrementRateLimit(ipAddress: string, endpoint: string): Promise<void> {
    const windowStart = new Date();
    windowStart.setSeconds(0, 0);
    
    const [existing] = await db
      .select()
      .from(rateLimits)
      .where(
        and(
          eq(rateLimits.ipAddress, ipAddress),
          eq(rateLimits.endpoint, endpoint),
          eq(rateLimits.windowStart, windowStart)
        )
      );
    
    if (existing) {
      await db
        .update(rateLimits)
        .set({ count: existing.count + 1 })
        .where(eq(rateLimits.id, existing.id));
    } else {
      await db.insert(rateLimits).values({
        ipAddress,
        endpoint,
        count: 1,
        windowStart,
      });
    }
  }

  async cleanupExpiredRateLimits(): Promise<void> {
    const expiryTime = new Date(Date.now() - 3600 * 1000);
    await db.delete(rateLimits).where(lt(rateLimits.windowStart, expiryTime));
  }

  async getUserSettings(userId: string): Promise<UserSettings | undefined> {
    const [settings] = await db
      .select()
      .from(userSettings)
      .where(eq(userSettings.userId, userId));
    return settings;
  }

  async createUserSettings(settings: InsertUserSettings): Promise<UserSettings> {
    const [newSettings] = await db.insert(userSettings).values(settings).returning();
    return newSettings;
  }

  async updateUserSettings(userId: string, settings: Partial<InsertUserSettings>): Promise<UserSettings | undefined> {
    const [updated] = await db
      .update(userSettings)
      .set({ ...settings, updatedAt: new Date() })
      .where(eq(userSettings.userId, userId))
      .returning();
    return updated;
  }
}

export const storage = new DatabaseStorage();
