import { z } from "zod";

// Rules for creating a book (POST). All fields are required except "available".
export const createBookSchema = z.object({
  title: z.string().trim().min(1, "Title is required"),
  author: z.string().trim().min(1, "Author is required"),
  genre: z.string().trim().min(1, "Genre is required"),
  available: z.boolean().default(true), // new books are available by default
});

// Rules for updating a book (PATCH). Every field is optional,
// but the body must contain at least one field.
export const updateBookSchema = z
  .object({
    title: z.string().trim().min(1, "Title cannot be empty"),
    author: z.string().trim().min(1, "Author cannot be empty"),
    genre: z.string().trim().min(1, "Genre cannot be empty"),
    available: z.boolean(),
  })
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });

// TypeScript types generated from the schemas
export type CreateBookInput = z.infer<typeof createBookSchema>;
export type UpdateBookInput = z.infer<typeof updateBookSchema>;
