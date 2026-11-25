import { Book } from "../types/book";
import { CreateBookInput, UpdateBookInput } from "../validation/book.schema";
import { AppError } from "../utils/AppError";
import { prisma } from "../lib/prisma";
import { Prisma } from "../generated/prisma/client";

// Books are now stored in PostgreSQL through Prisma,
// so data survives a server restart.

// Prisma throws error code P2025 when update/delete can't find the row.
// We turn it into our own 404 error so the API response stays the same.
function isNotFoundError(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025";
}

export async function getAllBooks(): Promise<Book[]> {
  return prisma.book.findMany({ orderBy: { id: "asc" } });
}

export async function getBookById(id: number): Promise<Book> {
  const book = await prisma.book.findUnique({ where: { id } });
  if (!book) {
    throw new AppError(`Book with id ${id} not found`, 404);
  }
  return book;
}

export async function createBook(data: CreateBookInput): Promise<Book> {
  return prisma.book.create({ data });
}

export async function updateBook(id: number, data: UpdateBookInput): Promise<Book> {
  try {
    return await prisma.book.update({ where: { id }, data });
  } catch (err) {
    if (isNotFoundError(err)) {
      throw new AppError(`Book with id ${id} not found`, 404);
    }
    throw err;
  }
}

export async function deleteBook(id: number): Promise<void> {
  try {
    await prisma.book.delete({ where: { id } });
  } catch (err) {
    if (isNotFoundError(err)) {
      throw new AppError(`Book with id ${id} not found`, 404);
    }
    throw err;
  }
}
