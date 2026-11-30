import { Role } from "../generated/prisma/client";

// Tell TypeScript that req.user exists (set by the authenticate middleware)
declare global {
  namespace Express {
    interface Request {
      user?: { id: number; role: Role };
    }
  }
}

export {};
