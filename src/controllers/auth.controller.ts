import { CookieOptions, Request, Response } from "express";
import * as authService from "../services/auth.service";
import { registerSchema, loginSchema } from "../validation/auth.schema";
import { REFRESH_TOKEN_MAX_AGE_MS } from "../utils/jwt";

export const REFRESH_COOKIE = "refreshToken";

// httpOnly = JavaScript in the browser can't read the cookie
const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production", // HTTPS only in production
  sameSite: "strict",
  path: "/auth", // the browser sends it only to /auth/... URLs
};

// POST /auth/register
export async function register(req: Request, res: Response) {
  const data = registerSchema.parse(req.body);
  const user = await authService.register(data);
  res.status(201).json(user);
}

// POST /auth/login
export async function login(req: Request, res: Response) {
  const data = loginSchema.parse(req.body);
  const { accessToken, refreshToken, user } = await authService.login(data);
  res.cookie(REFRESH_COOKIE, refreshToken, { ...cookieOptions, maxAge: REFRESH_TOKEN_MAX_AGE_MS });
  res.json({ accessToken, user });
}

// POST /auth/refresh
export async function refresh(req: Request, res: Response) {
  const result = await authService.refresh(req.cookies?.[REFRESH_COOKIE]);
  res.json(result);
}

// POST /auth/logout
export async function logout(req: Request, res: Response) {
  await authService.logout(req.cookies?.[REFRESH_COOKIE]);
  res.clearCookie(REFRESH_COOKIE, cookieOptions);
  res.json({ message: "Logged out" });
}
