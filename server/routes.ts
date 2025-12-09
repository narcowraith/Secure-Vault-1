import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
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
  }
}

function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Authentication required" });
  }
  next();
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  const PgSession = connectPgSimple(session);

  app.use(
    session({
      store: new PgSession({
        conString: process.env.DATABASE_URL,
        tableName: "user_sessions",
        createTableIfMissing: true,
      }),
      secret: process.env.SESSION_SECRET || "vault-7-secure-session-secret-change-in-production",
      resave: false,
      saveUninitialized: false,
      cookie: {
        secure: process.env.NODE_ENV === "production",
        httpOnly: true,
        maxAge: 30 * 60 * 1000,
        sameSite: "lax",
      },
    })
  );

  app.get("/api/auth/session", (req, res) => {
    if (req.session.userId) {
      res.json({ 
        authenticated: true, 
        username: req.session.username,
        userId: req.session.userId 
      });
    } else {
      res.json({ authenticated: false });
    }
  });

  app.post("/api/auth/register/options", async (req, res) => {
    try {
      const { username } = req.body;
      if (!username || typeof username !== "string") {
        return res.status(400).json({ error: "Username required" });
      }

      const existingUser = await storage.getUserByUsername(username);
      if (existingUser) {
        return res.status(400).json({ error: "Username already exists" });
      }

      const user = await storage.createUser({ username });
      const options = await generateRegistrationOptionsForUser(user.id, username);
      
      req.session.userId = user.id;
      req.session.username = username;
      req.session.challenge = options.challenge;

      await storage.createLog({
        userId: user.id,
        action: "REGISTRATION_STARTED",
        details: `User ${username} initiated device registration`,
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
        type: "info",
      });

      res.json(options);
    } catch (error: any) {
      console.error("Registration options error:", error);
      res.status(500).json({ error: error.message || "Failed to generate registration options" });
    }
  });

  app.post("/api/auth/register/verify", async (req, res) => {
    try {
      const { response } = req.body as { response: RegistrationResponseJSON };
      const userId = req.session.userId;
      const challenge = req.session.challenge;

      if (!userId || !challenge) {
        return res.status(400).json({ error: "No registration in progress" });
      }

      const verification = await verifyRegistration(userId, response, challenge);

      if (verification.verified) {
        await storage.createLog({
          userId,
          action: "REGISTRATION_COMPLETE",
          details: "FIDO2 credential registered successfully",
          ipAddress: req.ip,
          userAgent: req.get("user-agent"),
          type: "success",
        });

        res.json({ verified: true, username: req.session.username });
      } else {
        res.status(400).json({ error: "Verification failed" });
      }
    } catch (error: any) {
      console.error("Registration verify error:", error);
      res.status(500).json({ error: error.message || "Registration verification failed" });
    }
  });

  app.post("/api/auth/login/options", async (req, res) => {
    try {
      const { username } = req.body;
      if (!username || typeof username !== "string") {
        return res.status(400).json({ error: "Username required" });
      }

      const user = await storage.getUserByUsername(username);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      const options = await generateAuthenticationOptionsForUser(user.id);
      
      req.session.userId = user.id;
      req.session.username = username;
      req.session.challenge = options.challenge;

      res.json(options);
    } catch (error: any) {
      console.error("Login options error:", error);
      res.status(500).json({ error: error.message || "Failed to generate authentication options" });
    }
  });

  app.post("/api/auth/login/verify", async (req, res) => {
    try {
      const { response } = req.body as { response: AuthenticationResponseJSON };
      const userId = req.session.userId;
      const challenge = req.session.challenge;

      if (!userId || !challenge) {
        return res.status(400).json({ error: "No authentication in progress" });
      }

      const verification = await verifyAuthentication(userId, response, challenge);

      if (verification.verified) {
        await storage.createLog({
          userId,
          action: "LOGIN_SUCCESS",
          details: "FIDO2 authentication successful",
          ipAddress: req.ip,
          userAgent: req.get("user-agent"),
          type: "success",
        });

        res.json({ verified: true, username: req.session.username });
      } else {
        res.status(400).json({ error: "Authentication failed" });
      }
    } catch (error: any) {
      console.error("Login verify error:", error);
      res.status(500).json({ error: error.message || "Authentication verification failed" });
    }
  });

  app.post("/api/auth/logout", requireAuth, async (req, res) => {
    const userId = req.session.userId;
    
    await storage.createLog({
      userId: userId!,
      action: "LOGOUT",
      details: "User logged out",
      ipAddress: req.ip,
      userAgent: req.get("user-agent"),
      type: "info",
    });

    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ error: "Logout failed" });
      }
      res.json({ success: true });
    });
  });

  app.get("/api/files", requireAuth, async (req, res) => {
    try {
      const files = await storage.getFilesByUserId(req.session.userId!);
      
      const sanitizedFiles = files.map((file) => ({
        id: file.id,
        originalName: file.originalName,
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

  app.post("/api/files/upload", requireAuth, async (req, res) => {
    try {
      const { fileName, fileData, mimeType } = req.body;
      const userId = req.session.userId!;

      if (!fileName || !fileData) {
        return res.status(400).json({ error: "File name and data required" });
      }

      const fileBuffer = Buffer.from(fileData, "base64");
      const encrypted = encryptData(fileBuffer, userId);
      const encryptedName = generateEncryptedFileName();

      const file = await storage.createFile({
        userId,
        originalName: fileName,
        encryptedName,
        mimeType: mimeType || "application/octet-stream",
        size: fileBuffer.length,
        encryptedData: encrypted.encryptedData,
        iv: encrypted.iv,
        authTag: encrypted.authTag,
        salt: encrypted.salt,
      });

      await storage.createLog({
        userId,
        action: "FILE_UPLOADED",
        details: `Encrypted and stored: ${fileName} (${fileBuffer.length} bytes)`,
        ipAddress: req.ip,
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
      const file = await storage.getFileById(req.params.id, userId);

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
        ipAddress: req.ip,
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

  app.delete("/api/files/:id", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId!;
      const file = await storage.getFileById(req.params.id, userId);

      if (!file) {
        return res.status(404).json({ error: "File not found" });
      }

      const deleted = await storage.deleteFile(req.params.id, userId);

      if (deleted) {
        await storage.createLog({
          userId,
          action: "FILE_DELETED",
          details: `Permanently removed: ${file.originalName}`,
          ipAddress: req.ip,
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
      const limit = parseInt(req.query.limit as string) || 100;
      const logs = await storage.getLogsByUserId(req.session.userId!, limit);
      res.json(logs);
    } catch (error: any) {
      console.error("Get logs error:", error);
      res.status(500).json({ error: "Failed to retrieve logs" });
    }
  });

  return httpServer;
}
