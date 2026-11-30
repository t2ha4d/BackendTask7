import jwt from "jsonwebtoken";
import { Role } from "../generated/prisma/client";

// Read a secret from .env and stop early if it is missing
function getSecret(name: "JWT_SECRET" | "JWT_REFRESH_SECRET"): string {
  const secret = process.env[name];
  if (!secret) {
    throw new Error(`${name} is not set. Add it to your .env file.`);
  }
  return secret;
}

export const ACCESS_TOKEN_EXPIRES_IN = "15m";
export const REFRESH_TOKEN_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

// What we put inside each token
export interface AccessPayload {
  sub: number; // user id
  role: Role;
}
export interface RefreshPayload {
  sub: number;
  tokenVersion: number;
}

// Short-lived token sent in the "Authorization: Bearer ..." header
export function signAccessToken(payload: AccessPayload): string {
  return jwt.sign(payload, getSecret("JWT_SECRET"), { expiresIn: ACCESS_TOKEN_EXPIRES_IN });
}

// Long-lived token stored only in an httpOnly cookie
export function signRefreshToken(payload: RefreshPayload): string {
  return jwt.sign(payload, getSecret("JWT_REFRESH_SECRET"), { expiresIn: "7d" });
}

// verify() throws if the token is fake, changed, or expired
export function verifyAccessToken(token: string): AccessPayload {
  return jwt.verify(token, getSecret("JWT_SECRET"), { algorithms: ["HS256"] }) as unknown as AccessPayload;
}

export function verifyRefreshToken(token: string): RefreshPayload {
  return jwt.verify(token, getSecret("JWT_REFRESH_SECRET"), { algorithms: ["HS256"] }) as unknown as RefreshPayload;
}
