import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import app from "../src/app";
import { prisma } from "../src/lib/prisma";
import { hashPassword } from "../src/services/auth.service";

const newBook = { title: "Dune", author: "Frank Herbert", genre: "Sci-Fi" };

let userToken: string;
let adminToken: string;
let bookId: number;

// Log in and return the access token
async function loginAs(email: string, password: string): Promise<string> {
  const res = await request(app).post("/auth/login").send({ email, password });
  return res.body.accessToken;
}

beforeEach(async () => {
  await prisma.book.deleteMany();
  await prisma.user.deleteMany();

  // A normal user (through the API) and an admin (created directly, like the seed does)
  await request(app).post("/auth/register").send({ email: "user@test.com", password: "secret123" });
  await prisma.user.create({
    data: { email: "admin@test.com", passwordHash: await hashPassword("admin1234"), role: "ADMIN" },
  });

  userToken = await loginAs("user@test.com", "secret123");
  adminToken = await loginAs("admin@test.com", "admin1234");

  const book = await prisma.book.create({ data: newBook });
  bookId = book.id;
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("Guest (no token) gets 401 on every book endpoint", () => {
  it.each([
    ["get", "/books"],
    ["get", "/books/1"],
    ["post", "/books"],
    ["patch", "/books/1"],
    ["delete", "/books/1"],
  ] as const)("%s %s -> 401", async (method, url) => {
    const res = await request(app)[method](url).send({ title: "x" });
    expect(res.status).toBe(401);
  });

  it("an invalid token also gets 401", async () => {
    const res = await request(app).get("/books").set("Authorization", "Bearer not-a-real-token");
    expect(res.status).toBe(401);
  });
});

describe("USER", () => {
  it("can list books and view one book", async () => {
    const list = await request(app).get("/books").set("Authorization", `Bearer ${userToken}`);
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(1);

    const one = await request(app).get(`/books/${bookId}`).set("Authorization", `Bearer ${userToken}`);
    expect(one.status).toBe(200);
    expect(one.body).toMatchObject(newBook);
  });

  it("gets 403 when adding a book", async () => {
    const res = await request(app).post("/books").set("Authorization", `Bearer ${userToken}`).send(newBook);
    expect(res.status).toBe(403);
  });

  it("gets 403 when updating a book", async () => {
    const res = await request(app)
      .patch(`/books/${bookId}`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ available: false });
    expect(res.status).toBe(403);
  });

  it("gets 403 when deleting a book", async () => {
    const res = await request(app).delete(`/books/${bookId}`).set("Authorization", `Bearer ${userToken}`);
    expect(res.status).toBe(403);
    expect(await prisma.book.count()).toBe(1); // still there
  });
});

describe("ADMIN", () => {
  it("can add a book (201)", async () => {
    const res = await request(app).post("/books").set("Authorization", `Bearer ${adminToken}`).send(newBook);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ ...newBook, available: true });
  });

  it("can update a book (200)", async () => {
    const res = await request(app)
      .patch(`/books/${bookId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ available: false });
    expect(res.status).toBe(200);
    expect(res.body.available).toBe(false);
  });

  it("can delete a book (204)", async () => {
    const res = await request(app).delete(`/books/${bookId}`).set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(204);
    expect(await prisma.book.count()).toBe(0);
  });

  it("still gets the old Zod validation errors (400)", async () => {
    const res = await request(app).post("/books").set("Authorization", `Bearer ${adminToken}`).send({ title: "" });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Invalid data");
  });
});
