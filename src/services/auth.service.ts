import argon2 from "argon2";
import { prisma } from "../lib/prisma";
import { Prisma } from "../generated/prisma/client";
import { AppError } from "../utils/AppError";
import { RegisterInput, LoginInput } from "../validation/auth.schema";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../utils/jwt";

// Only these fields are ever sent back. passwordHash is never selected.
const publicUserFields = { id: true, email: true, role: true, createdAt: true } as const;

// Argon2id = the recommended password hashing algorithm
export function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, { type: argon2.argon2id });
}

export async function register(data: RegisterInput) {
  const passwordHash = await hashPassword(data.password);
  try {
    // role is NOT set here, so the database default (USER) is always used
    return await prisma.user.create({
      data: { email: data.email, passwordHash },
      select: publicUserFields,
    });
  } catch (err) {
    // P2002 = unique constraint failed (email already used)
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new AppError("Email is already registered", 409);
    }
    throw err;
  }
}

export async function login(data: LoginInput) {
  const user = await prisma.user.findUnique({ where: { email: data.email } });

  // Same message for "no such email" and "wrong password",
  // so attackers can't learn which emails exist.
  const ok = user ? await argon2.verify(user.passwordHash, data.password) : false;
  if (!user || !ok) {
    throw new AppError("Invalid email or password", 401);
  }

  return {
    accessToken: signAccessToken({ sub: user.id, role: user.role }),
    refreshToken: signRefreshToken({ sub: user.id, tokenVersion: user.tokenVersion }),
    user: { id: user.id, email: user.email, role: user.role, createdAt: user.createdAt },
  };
}

// Check a refresh token and give back a new access token
export async function refresh(refreshToken: string | undefined) {
  if (!refreshToken) {
    throw new AppError("Refresh token missing", 401);
  }

  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw new AppError("Invalid or expired refresh token", 401);
  }

  // The user must still exist and must not have logged out since
  const user = await prisma.user.findUnique({ where: { id: payload.sub } });
  if (!user || user.tokenVersion !== payload.tokenVersion) {
    throw new AppError("Invalid or expired refresh token", 401);
  }

  return { accessToken: signAccessToken({ sub: user.id, role: user.role }) };
}

// Logout: bump tokenVersion so every old refresh token stops working
export async function logout(refreshToken: string | undefined) {
  if (!refreshToken) return;
  try {
    const payload = verifyRefreshToken(refreshToken);
    await prisma.user.updateMany({
      where: { id: payload.sub, tokenVersion: payload.tokenVersion },
      data: { tokenVersion: { increment: 1 } },
    });
  } catch {
    // Bad or expired token: nothing to revoke, the cookie is cleared anyway
  }
}
