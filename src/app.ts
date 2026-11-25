import express from "express";
import bookRoutes from "./routes/book.routes";
import { notFound } from "./middlewares/notFound";
import { errorHandler } from "./middlewares/errorHandler";

const app = express();

// Parse JSON request bodies into req.body
app.use(express.json());

// All book endpoints start with /books
app.use("/books", bookRoutes);

// Unknown routes -> 404, then the global error handler (must be last)
app.use(notFound);
app.use(errorHandler);

export default app;
