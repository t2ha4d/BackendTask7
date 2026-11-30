import "dotenv/config"; // load .env (JWT secrets, DATABASE_URL) before anything else
import express from "express";
import cookieParser from "cookie-parser";
import authRoutes from "./routes/auth.routes";
import bookRoutes from "./routes/book.routes";
import { notFound } from "./middlewares/notFound";
import { errorHandler } from "./middlewares/errorHandler";

const app = express();

// Parse JSON request bodies into req.body
app.use(express.json());

// Parse cookies into req.cookies (needed for the refresh token cookie)
app.use(cookieParser());

// Register, login, refresh, logout
app.use("/auth", authRoutes);

// All book endpoints start with /books (login required)
app.use("/books", bookRoutes);

// Unknown routes -> 404, then the global error handler (must be last)
app.use(notFound);
app.use(errorHandler);

export default app;
