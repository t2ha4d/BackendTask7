import { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { AppError } from "../utils/AppError";

// Global error middleware: every thrown error ends up here.
// Express knows it is an error handler because it has 4 parameters.
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  // Invalid request body (from Zod) -> 400
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: "Invalid data",
      details: err.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  // Our own errors (404, 400, ...)
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ error: err.message });
  }

  // Broken JSON in the request body -> 400
  if (err instanceof SyntaxError && "body" in err) {
    return res.status(400).json({ error: "Malformed JSON in request body" });
  }

  // Anything else is an unexpected bug -> 500
  console.error(err);
  return res.status(500).json({ error: "Internal server error" });
}
