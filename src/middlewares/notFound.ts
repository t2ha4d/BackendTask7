import { Request, Response } from "express";

// Runs when no route matched the request URL
export function notFound(req: Request, res: Response) {
  res.status(404).json({ error: `Route ${req.method} ${req.originalUrl} not found` });
}
