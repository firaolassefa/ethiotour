/**
 * JWT utility functions.
 *
 * Provides sign/verify helpers for both access tokens (15 min TTL) and
 * refresh tokens (7 day TTL). The payloads carry the minimal claims
 * needed by the RBAC middleware: user id and role.
 */

import jwt, { SignOptions, JwtPayload } from "jsonwebtoken";
import { env } from "../env";

// ─── Payload types ─────────────────────────────────────────────────────────────

export interface TokenPayload {
  id: string;
  role: string;
}

export interface DecodedToken extends JwtPayload, TokenPayload {}

// ─── TTLs ──────────────────────────────────────────────────────────────────────

const ACCESS_TTL = "15m";
const REFRESH_TTL = "7d";

// ─── Sign ──────────────────────────────────────────────────────────────────────

export function signAccessToken(payload: TokenPayload): string {
  const options: SignOptions = { expiresIn: ACCESS_TTL };
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, options);
}

export function signRefreshToken(payload: TokenPayload): string {
  const options: SignOptions = { expiresIn: REFRESH_TTL };
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, options);
}

// ─── Verify ────────────────────────────────────────────────────────────────────

export function verifyAccessToken(token: string): DecodedToken {
  return jwt.verify(token, env.JWT_ACCESS_SECRET) as DecodedToken;
}

export function verifyRefreshToken(token: string): DecodedToken {
  return jwt.verify(token, env.JWT_REFRESH_SECRET) as DecodedToken;
}
