import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import crypto from "crypto";
import { storage } from "./storage";
import {
  generateRegistrationOptionsForUser,
  verifyRegistration,
  generateAuthenticationOptionsForUser,
  verifyAuthentication,
} from "./webauthn";
import { encryptData, decryptData, generateEncryptedFileName } from "./encryption";
import type { RegistrationResponseJSON, AuthenticationResponseJSON } from "@simplewebauthn/types";

declare module "express-session" {
  interface SessionData {
    userId?: string;
    username?: string;
    challenge?: string;
    csrfToken?: string;
  }
}

const MAX_ACCOUNTS_PER_IP = 3;
const MAX_FILE_SIZE = 50 * 1024 * 1024;
const MAX_STORAGE_PER_USER = 500 * 1024 * 1024;
const RATE_LIMIT_WINDOW = 60;
const RATE_LIMIT_MAX_AUTH = 10;
const RATE_LIMIT_MAX_UPLOAD = 30;

const USERNAME_REGEX = /^[a-zA-Z0-9_-]{3,32}$/;
const DANGEROUS_PATTERNS = [
  /<script/i,
  /javascript:/i,
  /on\w+=/i,
  /data:/i,
  /vbscript:/i,
  /expression\(/i,
];

function sanitizeString(input: string): string {
  if (typeof input !== "string") return "";
  return input
    .replace(/[<>]/g, "")
    .replace(/&/g, "&amp;")
    .trim()
    .substring(0, 1000);
}

function isValidFilename(filename: string): boolean {
  if (!filename || typeof filename !== "string") return false;
  if (filename.length > 255) return false;
  if (filename.includes("..") || filename.includes("/") || filename.includes("\\")) return false;
  for (const pattern of DANGEROUS_PATTERNS) {
    if (pattern.test(filename)) return false;
  }
  return true;
}

function getClientIp(req: Request): string {
  const forwardedFor = req.headers["x-forwarded-for"];
  if (forwardedFor) {
    const ips = (Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor).split(",");
    return ips[0].trim();
  }
  return req.socket.remoteAddress || req.ip || "unknown";
}

function generateCsrfToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Authentication required" });
  }
  next();
}

function verifyCsrf(req: Request, res: Response, next: NextFunction) {
  const tokenFromHeader = req.headers["x-csrf-token"] as string;
  const tokenFromSession = req.session.csrfToken;
  
  if (!tokenFromHeader || !tokenFromSession || tokenFromHeader !== tokenFromSession) {
    return res.status(403).json({ error: "Invalid CSRF token" });
  }
  next();
}

async function rateLimit(endpoint: string, max: number) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const ip = getClientIp(req);
    const allowed = await storage.checkRateLimit(ip, endpoint, max, RATE_LIMIT_WINDOW);
    
    if (!allowed) {
      await storage.createLog({
        action: "RATE_LIMIT_EXCEEDED",
        details: `Rate limit exceeded for ${endpoint} from ${ip}`,
        ipAddress: ip,
        userAgent: req.get("user-agent"),
        type: "warning",
      });
      return res.status(429).json({ error: "Too many requests. Please try again later." });
    }
    
    await storage.incrementRateLimit(ip, endpoint);
    next();
  };
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  const PgSession = connectPgSimple(session);

  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("X-XSS-Protection", "1; mode=block");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "geolocation=(), microphone=(), camera=()");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'"
    );
    next();
  });

  app.use(
    session({
      store: new PgSession({
        conString: process.env.DATABASE_URL,
        tableName: "user_sessions",
        createTableIfMissing: true,
        pruneSessionInterval: 60 * 15,
      }),
      secret: process.env.SESSION_SECRET || crypto.randomBytes(64).toString("hex"),
      name: "__vault7_sid",
      resave: false,
      saveUninitialized: false,
      cookie: {
        secure: process.env.NODE_ENV === "production",
        httpOnly: true,
        maxAge: 30 * 60 * 1000,
        sameSite: "strict",
        path: "/",
      },
      rolling: true,
    })
  );

  app.use((req, res, next) => {
    if (!req.session.csrfToken) {
      req.session.csrfToken = generateCsrfToken();
    }
    next();
  });

  app.get("/api/auth/session", (req, res) => {
    if (req.session.userId) {
      res.json({ 
        authenticated: true, 
        username: req.session.username,
        userId: req.session.userId,
        csrfToken: req.session.csrfToken,
      });
    } else {
      res.json({ 
        authenticated: false,
        csrfToken: req.session.csrfToken,
      });
    }
  });

  app.post("/api/auth/register/options", await rateLimit("auth", RATE_LIMIT_MAX_AUTH), async (req, res) => {
    try {
      const { username } = req.body;
      
      if (!username || typeof username !== "string") {
        return res.status(400).json({ error: "Username required" });
      }

      const sanitizedUsername = sanitizeString(username);
      if (!USERNAME_REGEX.test(sanitizedUsername)) {
        return res.status(400).json({ 
          error: "Invalid username. Use 3-32 alphanumeric characters, underscores, or hyphens only." 
        });
      }

      const clientIp = getClientIp(req);
      const ipAccountCount = await storage.countUsersByIp(clientIp);
      
      if (ipAccountCount >= MAX_ACCOUNTS_PER_IP) {
        await storage.createLog({
          action: "REGISTRATION_BLOCKED",
          details: `IP ${clientIp} exceeded max accounts (${MAX_ACCOUNTS_PER_IP})`,
          ipAddress: clientIp,
          userAgent: req.get("user-agent"),
          type: "warning",
        });
        return res.status(403).json({ 
          error: `Maximum number of accounts (${MAX_ACCOUNTS_PER_IP}) reached for this network.` 
        });
      }

      const existingUser = await storage.getUserByUsername(sanitizedUsername);
      if (existingUser) {
        return res.status(400).json({ error: "Username already exists" });
      }

      const user = await storage.createUser({ 
        username: sanitizedUsername,
        registrationIp: clientIp,
      });
      
      await storage.createUserSettings({ userId: user.id });
      
      const options = await generateRegistrationOptionsForUser(user.id, sanitizedUsername);
      
      req.session.userId = user.id;
      req.session.username = sanitizedUsername;
      req.session.challenge = options.challenge;

      await storage.createLog({
        userId: user.id,
        action: "REGISTRATION_STARTED",
        details: `User ${sanitizedUsername} initiated device registration`,
        ipAddress: clientIp,
        userAgent: req.get("user-agent"),
        type: "info",
      });

      res.json(options);
    } catch (error: any) {
      console.error("Registration options error:", error);
      res.status(500).json({ error: "Failed to generate registration options" });
    }
  });

  app.post("/api/auth/register/verify", await rateLimit("auth", RATE_LIMIT_MAX_AUTH), async (req, res) => {
    try {
      const { response } = req.body as { response: RegistrationResponseJSON };
      const userId = req.session.userId;
      const challenge = req.session.challenge;

      if (!userId || !challenge) {
        return res.status(400).json({ error: "No registration in progress" });
      }

      const verification = await verifyRegistration(userId, response, challenge);

      if (verification.verified) {
        req.session.csrfToken = generateCsrfToken();
        
        await storage.createLog({
          userId,
          action: "REGISTRATION_COMPLETE",
          details: "FIDO2 credential registered successfully",
          ipAddress: getClientIp(req),
          userAgent: req.get("user-agent"),
          type: "success",
        });

        res.json({ 
          verified: true, 
          username: req.session.username,
          csrfToken: req.session.csrfToken,
        });
      } else {
        res.status(400).json({ error: "Verification failed" });
      }
    } catch (error: any) {
      console.error("Registration verify error:", error);
      res.status(500).json({ error: "Registration verification failed" });
    }
  });

  app.post("/api/auth/login/options", await rateLimit("auth", RATE_LIMIT_MAX_AUTH), async (req, res) => {
    try {
      const { username } = req.body;
      
      if (!username || typeof username !== "string") {
        return res.status(400).json({ error: "Username required" });
      }

      const sanitizedUsername = sanitizeString(username);
      if (!USERNAME_REGEX.test(sanitizedUsername)) {
        return res.status(400).json({ error: "Invalid username format" });
      }

      const user = await storage.getUserByUsername(sanitizedUsername);
      if (!user) {
        await new Promise(resolve => setTimeout(resolve, 100 + Math.random() * 200));
        return res.status(404).json({ error: "User not found" });
      }

      const options = await generateAuthenticationOptionsForUser(user.id);
      
      req.session.userId = user.id;
      req.session.username = sanitizedUsername;
      req.session.challenge = options.challenge;

      res.json(options);
    } catch (error: any) {
      console.error("Login options error:", error);
      res.status(500).json({ error: "Failed to generate authentication options" });
    }
  });

  app.post("/api/auth/login/verify", await rateLimit("auth", RATE_LIMIT_MAX_AUTH), async (req, res) => {
    try {
      const { response } = req.body as { response: AuthenticationResponseJSON };
      const userId = req.session.userId;
      const challenge = req.session.challenge;

      if (!userId || !challenge) {
        return res.status(400).json({ error: "No authentication in progress" });
      }

      const verification = await verifyAuthentication(userId, response, challenge);

      if (verification.verified) {
        req.session.csrfToken = generateCsrfToken();
        
        await storage.createLog({
          userId,
          action: "LOGIN_SUCCESS",
          details: "FIDO2 authentication successful",
          ipAddress: getClientIp(req),
          userAgent: req.get("user-agent"),
          type: "success",
        });

        res.json({ 
          verified: true, 
          username: req.session.username,
          csrfToken: req.session.csrfToken,
        });
      } else {
        res.status(400).json({ error: "Authentication failed" });
      }
    } catch (error: any) {
      console.error("Login verify error:", error);
      res.status(500).json({ error: "Authentication verification failed" });
    }
  });

  app.post("/api/auth/logout", requireAuth, verifyCsrf, async (req, res) => {
    const userId = req.session.userId;
    
    await storage.createLog({
      userId: userId!,
      action: "LOGOUT",
      details: "User logged out",
      ipAddress: getClientIp(req),
      userAgent: req.get("user-agent"),
      type: "info",
    });

    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ error: "Logout failed" });
      }
      res.clearCookie("__vault7_sid");
      res.json({ success: true });
    });
  });

  app.get("/api/files", requireAuth, async (req, res) => {
    try {
      const files = await storage.getFilesByUserId(req.session.userId!);
      
      const sanitizedFiles = files.map((file) => ({
        id: file.id,
        originalName: sanitizeString(file.originalName),
        encryptedName: file.encryptedName,
        mimeType: file.mimeType,
        size: file.size,
        createdAt: file.createdAt,
        updatedAt: file.updatedAt,
      }));

      res.json(sanitizedFiles);
    } catch (error: any) {
      console.error("Get files error:", error);
      res.status(500).json({ error: "Failed to retrieve files" });
    }
  });

  app.get("/api/storage", requireAuth, async (req, res) => {
    try {
      const totalUsed = await storage.getTotalStorageByUserId(req.session.userId!);
      res.json({ 
        used: totalUsed,
        total: MAX_STORAGE_PER_USER,
        percentage: Math.round((totalUsed / MAX_STORAGE_PER_USER) * 100),
      });
    } catch (error: any) {
      console.error("Get storage error:", error);
      res.status(500).json({ error: "Failed to retrieve storage info" });
    }
  });

  app.post("/api/files/upload", requireAuth, verifyCsrf, await rateLimit("upload", RATE_LIMIT_MAX_UPLOAD), async (req, res) => {
    try {
      const { fileName, fileData, mimeType } = req.body;
      const userId = req.session.userId!;

      if (!fileName || !fileData) {
        return res.status(400).json({ error: "File name and data required" });
      }

      if (!isValidFilename(fileName)) {
        return res.status(400).json({ error: "Invalid file name" });
      }

      const fileBuffer = Buffer.from(fileData, "base64");
      
      if (fileBuffer.length > MAX_FILE_SIZE) {
        return res.status(400).json({ error: `File exceeds maximum size of ${MAX_FILE_SIZE / 1024 / 1024}MB` });
      }

      const currentStorage = await storage.getTotalStorageByUserId(userId);
      if (currentStorage + fileBuffer.length > MAX_STORAGE_PER_USER) {
        return res.status(400).json({ error: "Storage limit exceeded" });
      }

      const sanitizedMimeType = sanitizeString(mimeType || "application/octet-stream");
      const encrypted = encryptData(fileBuffer, userId);
      const encryptedName = generateEncryptedFileName();

      const file = await storage.createFile({
        userId,
        originalName: sanitizeString(fileName),
        encryptedName,
        mimeType: sanitizedMimeType,
        size: fileBuffer.length,
        encryptedData: encrypted.encryptedData,
        iv: encrypted.iv,
        authTag: encrypted.authTag,
        salt: encrypted.salt,
      });

      await storage.createLog({
        userId,
        action: "FILE_UPLOADED",
        details: `Encrypted and stored: ${sanitizeString(fileName)} (${fileBuffer.length} bytes)`,
        ipAddress: getClientIp(req),
        userAgent: req.get("user-agent"),
        type: "success",
      });

      res.json({
        id: file.id,
        originalName: file.originalName,
        encryptedName: file.encryptedName,
        size: file.size,
        createdAt: file.createdAt,
      });
    } catch (error: any) {
      console.error("Upload error:", error);
      res.status(500).json({ error: "Failed to upload file" });
    }
  });

  app.get("/api/files/:id/download", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId!;
      const fileId = req.params.id;

      if (!fileId || typeof fileId !== "string" || fileId.length > 100) {
        return res.status(400).json({ error: "Invalid file ID" });
      }

      const file = await storage.getFileById(fileId, userId);

      if (!file) {
        return res.status(404).json({ error: "File not found" });
      }

      const decrypted = decryptData(
        file.encryptedData,
        file.iv,
        file.authTag,
        file.salt,
        userId
      );

      await storage.createLog({
        userId,
        action: "FILE_DOWNLOADED",
        details: `Decrypted and downloaded: ${file.originalName}`,
        ipAddress: getClientIp(req),
        userAgent: req.get("user-agent"),
        type: "success",
      });

      res.json({
        fileName: file.originalName,
        mimeType: file.mimeType,
        data: decrypted.toString("base64"),
      });
    } catch (error: any) {
      console.error("Download error:", error);
      res.status(500).json({ error: "Failed to download file" });
    }
  });

  app.get("/api/files/:id/view", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId!;
      const fileId = req.params.id;

      if (!fileId || typeof fileId !== "string" || fileId.length > 100) {
        return res.status(400).json({ error: "Invalid file ID" });
      }

      const file = await storage.getFileById(fileId, userId);

      if (!file) {
        return res.status(404).json({ error: "File not found" });
      }

      const decrypted = decryptData(
        file.encryptedData,
        file.iv,
        file.authTag,
        file.salt,
        userId
      );

      await storage.createLog({
        userId,
        action: "FILE_VIEWED",
        details: `Viewed: ${file.originalName}`,
        ipAddress: getClientIp(req),
        userAgent: req.get("user-agent"),
        type: "info",
      });

      res.json({
        fileName: file.originalName,
        mimeType: file.mimeType,
        size: file.size,
        data: decrypted.toString("base64"),
        createdAt: file.createdAt,
      });
    } catch (error: any) {
      console.error("View error:", error);
      res.status(500).json({ error: "Failed to view file" });
    }
  });

  app.delete("/api/files/:id", requireAuth, verifyCsrf, async (req, res) => {
    try {
      const userId = req.session.userId!;
      const fileId = req.params.id;

      if (!fileId || typeof fileId !== "string" || fileId.length > 100) {
        return res.status(400).json({ error: "Invalid file ID" });
      }

      const file = await storage.getFileById(fileId, userId);

      if (!file) {
        return res.status(404).json({ error: "File not found" });
      }

      const deleted = await storage.deleteFile(fileId, userId);

      if (deleted) {
        await storage.createLog({
          userId,
          action: "FILE_DELETED",
          details: `Permanently removed: ${file.originalName}`,
          ipAddress: getClientIp(req),
          userAgent: req.get("user-agent"),
          type: "warning",
        });

        res.json({ success: true });
      } else {
        res.status(500).json({ error: "Failed to delete file" });
      }
    } catch (error: any) {
      console.error("Delete error:", error);
      res.status(500).json({ error: "Failed to delete file" });
    }
  });

  app.get("/api/logs", requireAuth, async (req, res) => {
    try {
      const limitStr = req.query.limit as string;
      const limit = Math.min(Math.max(parseInt(limitStr) || 100, 1), 500);
      const logs = await storage.getLogsByUserId(req.session.userId!, limit);
      res.json(logs);
    } catch (error: any) {
      console.error("Get logs error:", error);
      res.status(500).json({ error: "Failed to retrieve logs" });
    }
  });

  app.get("/api/settings", requireAuth, async (req, res) => {
    try {
      let settings = await storage.getUserSettings(req.session.userId!);
      
      if (!settings) {
        settings = await storage.createUserSettings({ userId: req.session.userId! });
      }

      res.json({
        sessionTimeout: settings.sessionTimeout,
        autoLock: settings.autoLock,
        twoFactorEnabled: settings.twoFactorEnabled,
      });
    } catch (error: any) {
      console.error("Get settings error:", error);
      res.status(500).json({ error: "Failed to retrieve settings" });
    }
  });

  app.patch("/api/settings", requireAuth, verifyCsrf, async (req, res) => {
    try {
      const { sessionTimeout, autoLock, twoFactorEnabled } = req.body;
      const updates: any = {};

      if (typeof sessionTimeout === "number" && sessionTimeout >= 300 && sessionTimeout <= 7200) {
        updates.sessionTimeout = sessionTimeout;
      }
      if (typeof autoLock === "boolean") {
        updates.autoLock = autoLock;
      }
      if (typeof twoFactorEnabled === "boolean") {
        updates.twoFactorEnabled = twoFactorEnabled;
      }

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ error: "No valid settings to update" });
      }

      let settings = await storage.getUserSettings(req.session.userId!);
      
      if (!settings) {
        settings = await storage.createUserSettings({ 
          userId: req.session.userId!,
          ...updates,
        });
      } else {
        settings = await storage.updateUserSettings(req.session.userId!, updates);
      }

      await storage.createLog({
        userId: req.session.userId!,
        action: "SETTINGS_UPDATED",
        details: `Settings updated: ${Object.keys(updates).join(", ")}`,
        ipAddress: getClientIp(req),
        userAgent: req.get("user-agent"),
        type: "info",
      });

      res.json(settings);
    } catch (error: any) {
      console.error("Update settings error:", error);
      res.status(500).json({ error: "Failed to update settings" });
    }
  });

  setInterval(async () => {
    try {
      await storage.cleanupExpiredRateLimits();
    } catch (error) {
      console.error("Rate limit cleanup error:", error);
    }
  }, 5 * 60 * 1000);

  return httpServer;
}
