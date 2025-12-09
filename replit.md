# VAULT-7 Encrypted File Storage

## Overview

VAULT-7 is a secure encrypted file storage application with a terminal/hacker aesthetic. The system provides military-grade file encryption using AES-256-GCM, hardware-based authentication via WebAuthn/FIDO2 (with Trezor hardware wallet support), and a retro command-line inspired user interface. Files are encrypted client-side before storage, with user-specific key derivation using PBKDF2.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React with TypeScript, bundled via Vite
- **Routing**: Wouter for lightweight client-side routing
- **State Management**: TanStack React Query for server state and caching
- **UI Components**: shadcn/ui component library built on Radix UI primitives
- **Styling**: Tailwind CSS with custom terminal-themed design system (monospace fonts, green terminal glow effects, scanline overlays)
- **Design Theme**: Dark mode terminal aesthetic with JetBrains Mono/Fira Code fonts

### Backend Architecture
- **Runtime**: Node.js with Express
- **API Pattern**: RESTful JSON API under `/api` prefix
- **Session Management**: express-session with PostgreSQL store (connect-pg-simple)
- **Authentication**: WebAuthn/FIDO2 passwordless authentication using @simplewebauthn libraries
- **File Encryption**: Server-side AES-256-GCM encryption with PBKDF2 key derivation (600,000 iterations)

### Data Storage
- **Database**: PostgreSQL via Drizzle ORM
- **Schema Location**: `shared/schema.ts` defines all tables
- **Key Tables**:
  - `users` - User accounts
  - `webauthn_credentials` - FIDO2/WebAuthn credential storage
  - `encrypted_files` - Encrypted file metadata and data (base64 encoded)
  - `audit_logs` - Security event logging
  - `webauthn_challenges` - Temporary challenge storage for auth flows
  - `user_sessions` - Session persistence

### Security Model
- Passwordless authentication only (WebAuthn/FIDO2)
- Per-file encryption with user-specific key derivation
- Each encrypted file stores: IV, auth tag, salt, and encrypted data
- Session timeout with configurable duration
- Audit logging for all security-relevant actions

### Build System
- Development: Vite dev server with HMR, proxied through Express
- Production: Vite builds static assets to `dist/public`, esbuild bundles server to `dist/index.cjs`
- Database migrations: Drizzle Kit with `db:push` command

## External Dependencies

### Database
- **PostgreSQL**: Primary data store, connection via `DATABASE_URL` environment variable

### Authentication Services
- **WebAuthn/FIDO2**: Hardware authenticator support via @simplewebauthn/server and @simplewebauthn/browser
- **Environment Variables**: `RP_ID` (relying party ID), `ORIGIN` (application origin), `SESSION_SECRET`

### Third-Party Libraries
- **Drizzle ORM**: Database queries and schema management
- **Radix UI**: Accessible component primitives
- **TanStack Query**: Data fetching and caching
- **Zod**: Schema validation for API inputs