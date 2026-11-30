import { NextFunction, Request, Response } from "express";
import { Role } from "../generated/prisma/client";
import { AppError } from "../utils/AppError";
import { verifyAccessToken } from "../utils/jwt";

// Authentication: "Who are you?"
// Reads "Authorization: Bearer <token>". Missing or invalid -> 401.
export function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    throw new AppError("Authentication required", 401);
  }

  try {
    const payload = verifyAccessToken(header.slice("Bearer ".length));
    req.user = { id: payload.sub, role: payload.role };
  } catch {
    throw new AppError("Invalid or expired token", 401);
  }
  next();
}

// Authorization: "Are you allowed to do this?"
// Use after authenticate. Wrong role -> 403.
export function authorize(...allowedRoles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      throw new AppError("You do not have permission to do this", 403);
    }
    next();
  };
}
