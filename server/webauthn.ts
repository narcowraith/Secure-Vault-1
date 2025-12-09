import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
  type VerifiedRegistrationResponse,
  type VerifiedAuthenticationResponse,
} from "@simplewebauthn/server";
import type {
  RegistrationResponseJSON,
  AuthenticationResponseJSON,
  AuthenticatorTransportFuture,
} from "@simplewebauthn/types";
import { storage } from "./storage";
import type { WebauthnCredential } from "@shared/schema";

const RP_NAME = "VAULT-7 Secure Storage";

function getWebAuthnConfig() {
  const replitDevDomain = process.env.REPLIT_DEV_DOMAIN;
  const replitDomains = process.env.REPLIT_DOMAINS;
  
  if (replitDevDomain) {
    return {
      rpId: replitDevDomain,
      origin: `https://${replitDevDomain}`,
    };
  }
  
  if (replitDomains) {
    const primaryDomain = replitDomains.split(',')[0];
    return {
      rpId: primaryDomain,
      origin: `https://${primaryDomain}`,
    };
  }
  
  return {
    rpId: process.env.RP_ID || "localhost",
    origin: process.env.ORIGIN || "http://localhost:5000",
  };
}

const { rpId: RP_ID, origin: ORIGIN } = getWebAuthnConfig();

const CHALLENGE_TIMEOUT_MS = 5 * 60 * 1000;

function base64ToUint8Array(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export async function generateRegistrationOptionsForUser(userId: string, username: string) {
  const existingCredentials = await storage.getCredentialsByUserId(userId);
  
  const excludeCredentials = existingCredentials.map((cred) => ({
    id: cred.credentialId,
    transports: (cred.transports || []) as AuthenticatorTransportFuture[],
  }));

  const options = await generateRegistrationOptions({
    rpName: RP_NAME,
    rpID: RP_ID,
    userName: username,
    userDisplayName: username,
    attestationType: "none",
    excludeCredentials,
    authenticatorSelection: {
      residentKey: "preferred",
      userVerification: "preferred",
      authenticatorAttachment: "cross-platform",
    },
    timeout: CHALLENGE_TIMEOUT_MS,
  });

  await storage.createChallenge({
    challenge: options.challenge,
    userId,
    type: "registration",
    expiresAt: new Date(Date.now() + CHALLENGE_TIMEOUT_MS),
  });

  return options;
}

export async function verifyRegistration(
  userId: string,
  response: RegistrationResponseJSON,
  expectedChallenge: string
): Promise<VerifiedRegistrationResponse> {
  const storedChallenge = await storage.getChallenge(expectedChallenge);
  
  if (!storedChallenge || storedChallenge.userId !== userId) {
    throw new Error("Invalid or expired challenge");
  }

  if (new Date() > storedChallenge.expiresAt) {
    await storage.deleteChallenge(expectedChallenge);
    throw new Error("Challenge expired");
  }

  const verification = await verifyRegistrationResponse({
    response,
    expectedChallenge,
    expectedOrigin: ORIGIN,
    expectedRPID: RP_ID,
  });

  await storage.deleteChallenge(expectedChallenge);

  if (verification.verified && verification.registrationInfo) {
    const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo;
    
    await storage.createCredential({
      userId,
      credentialId: credential.id,
      credentialPublicKey: uint8ArrayToBase64(credential.publicKey),
      counter: credential.counter,
      transports: response.response.transports || null,
      deviceType: credentialDeviceType,
      backedUp: credentialBackedUp,
    });
  }

  return verification;
}

export async function generateAuthenticationOptionsForUser(userId: string) {
  const credentials = await storage.getCredentialsByUserId(userId);
  
  if (credentials.length === 0) {
    throw new Error("No registered credentials found");
  }

  const allowCredentials = credentials.map((cred) => ({
    id: cred.credentialId,
    transports: (cred.transports || []) as AuthenticatorTransportFuture[],
  }));

  const options = await generateAuthenticationOptions({
    rpID: RP_ID,
    allowCredentials,
    userVerification: "preferred",
    timeout: CHALLENGE_TIMEOUT_MS,
  });

  await storage.createChallenge({
    challenge: options.challenge,
    userId,
    type: "authentication",
    expiresAt: new Date(Date.now() + CHALLENGE_TIMEOUT_MS),
  });

  return options;
}

export async function verifyAuthentication(
  userId: string,
  response: AuthenticationResponseJSON,
  expectedChallenge: string
): Promise<VerifiedAuthenticationResponse> {
  const storedChallenge = await storage.getChallenge(expectedChallenge);
  
  if (!storedChallenge || storedChallenge.userId !== userId) {
    throw new Error("Invalid or expired challenge");
  }

  if (new Date() > storedChallenge.expiresAt) {
    await storage.deleteChallenge(expectedChallenge);
    throw new Error("Challenge expired");
  }

  const credential = await storage.getCredentialByCredentialId(response.id);
  
  if (!credential || credential.userId !== userId) {
    throw new Error("Credential not found or does not belong to user");
  }

  const verification = await verifyAuthenticationResponse({
    response,
    expectedChallenge,
    expectedOrigin: ORIGIN,
    expectedRPID: RP_ID,
    credential: {
      id: credential.credentialId,
      publicKey: base64ToUint8Array(credential.credentialPublicKey),
      counter: credential.counter,
      transports: (credential.transports || []) as AuthenticatorTransportFuture[],
    },
  });

  await storage.deleteChallenge(expectedChallenge);

  if (verification.verified) {
    await storage.updateCredentialCounter(
      credential.credentialId,
      verification.authenticationInfo.newCounter
    );
  }

  return verification;
}

export async function cleanupExpiredChallenges() {
  await storage.cleanupExpiredChallenges();
}

setInterval(cleanupExpiredChallenges, 60 * 1000);
