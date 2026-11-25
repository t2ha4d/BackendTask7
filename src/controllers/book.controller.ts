import { Request, Response } from "express";
import * as bookService from "../services/book.service";
import { createBookSchema, updateBookSchema } from "../validation/book.schema";
import { AppError } from "../utils/AppError";

// Largest value a PostgreSQL INTEGER column can store
const MAX_DB_INT = 2147483647;

// Read the :id from the URL and make sure it is a positive whole number
function parseId(value: string): number {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError("Book id must be a positive integer", 400);
  }
  // PostgreSQL "Int" columns can't hold bigger numbers, so no such book can exist
  if (id > MAX_DB_INT) {
    throw new AppError(`Book with id ${id} not found`, 404);
  }
  return id;
}

// The handlers are async because the database takes time to answer.
// Express 5 automatically sends errors from async handlers to errorHandler.

// GET /books
export async function getBooks(_req: Request, res: Response) {
  const books = await bookService.getAllBooks();
  res.json(books);
}

// GET /books/:id
export async function getBook(req: Request<{ id: string }>, res: Response) {
  const book = await bookService.getBookById(parseId(req.params.id));
  res.json(book);
}

// POST /books
export async function createBook(req: Request, res: Response) {
  const data = createBookSchema.parse(req.body); // throws ZodError if invalid
  const book = await bookService.createBook(data);
  res.status(201).json(book);
}

// PATCH /books/:id
export async function updateBook(req: Request<{ id: string }>, res: Response) {
  const id = parseId(req.params.id);
  const data = updateBookSchema.parse(req.body);
  const book = await bookService.updateBook(id, data);
  res.json(book);
}

// DELETE /books/:id
export async function deleteBook(req: Request<{ id: string }>, res: Response) {
  await bookService.deleteBook(parseId(req.params.id));
  res.status(204).send(); // 204 = success with no content
}
