import { z } from "zod";

// Email: trim spaces, lowercase it, then check it looks like an email
const emailField = z
  .string({ error: "Email is required" })
  .trim()
  .toLowerCase()
  .pipe(z.email("Invalid email address"));

// Strong password rules for new accounts
export const passwordField = z
  .string({ error: "Password is required" })
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must be at most 128 characters")
  .regex(/[a-zA-Z]/, "Password must contain a letter")
  .regex(/[0-9]/, "Password must contain a number");

// POST /auth/register
// Note: there is no "role" field. Zod removes unknown keys,
// so a user can never choose their own role.
export const registerSchema = z.object({
  email: emailField,
  password: passwordField,
});

// POST /auth/login (only check that a password was sent)
export const loginSchema = z.object({
  email: emailField,
  password: z.string({ error: "Password is required" }).min(1, "Password is required"),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
