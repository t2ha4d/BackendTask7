import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import app from "../src/app";
import { prisma } from "../src/lib/prisma";

const user = { email: "user@test.com", password: "secret123" };

// Pull the refreshToken cookie out of a response
function getRefreshCookie(res: request.Response): string {
  const cookies = res.headers["set-cookie"] as unknown as string[];
  return cookies.find((c) => c.startsWith("refreshToken="))!.split(";")[0];
}

beforeEach(async () => {
  await prisma.user.deleteMany(); // start every test with an empty table
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("POST /auth/register", () => {
  it("creates a USER and never returns the password hash", async () => {
    const res = await request(app).post("/auth/register").send(user);

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ email: user.email, role: "USER" });
    expect(res.body).not.toHaveProperty("passwordHash");
    expect(res.body).not.toHaveProperty("password");

    // Stored as an Argon2id hash, not as plain text
    const saved = await prisma.user.findUnique({ where: { email: user.email } });
    expect(saved!.passwordHash).toMatch(/^\$argon2id\$/);
  });

  it("ignores a role sent by the client (always USER)", async () => {
    const res = await request(app).post("/auth/register").send({ ...user, role: "ADMIN" });
    expect(res.status).toBe(201);
    expect(res.body.role).toBe("USER");
  });

  it("rejects an invalid email and a weak password (400)", async () => {
    const res = await request(app).post("/auth/register").send({ email: "nope", password: "123" });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Invalid data");
  });

  it("rejects a duplicate email (409)", async () => {
    await request(app).post("/auth/register").send(user);
    const res = await request(app).post("/auth/register").send(user);
    expect(res.status).toBe(409);
  });
});

describe("POST /auth/login", () => {
  beforeEach(async () => {
    await request(app).post("/auth/register").send(user);
  });

  it("returns an access token and sets an httpOnly refresh cookie", async () => {
    const res = await request(app).post("/auth/login").send(user);

    expect(res.status).toBe(200);
    expect(typeof res.body.accessToken).toBe("string");
    expect(res.body.user).not.toHaveProperty("passwordHash");

    const cookie = (res.headers["set-cookie"] as unknown as string[])[0];
    expect(cookie).toMatch(/^refreshToken=/);
    expect(cookie).toMatch(/HttpOnly/);
  });

  it("rejects a wrong password (401)", async () => {
    const res = await request(app).post("/auth/login").send({ ...user, password: "wrongpass1" });
    expect(res.status).toBe(401);
    expect(res.body).not.toHaveProperty("accessToken");
  });
});

describe("POST /auth/refresh and /auth/logout", () => {
  it("gives a new access token from the refresh cookie", async () => {
    await request(app).post("/auth/register").send(user);
    const login = await request(app).post("/auth/login").send(user);

    const res = await request(app).post("/auth/refresh").set("Cookie", getRefreshCookie(login));
    expect(res.status).toBe(200);
    expect(typeof res.body.accessToken).toBe("string");
  });

  it("returns 401 when there is no refresh cookie", async () => {
    const res = await request(app).post("/auth/refresh");
    expect(res.status).toBe(401);
  });

  it("logout clears the cookie and the old refresh token stops working", async () => {
    await request(app).post("/auth/register").send(user);
    const login = await request(app).post("/auth/login").send(user);
    const cookie = getRefreshCookie(login);

    const out = await request(app).post("/auth/logout").set("Cookie", cookie);
    expect(out.status).toBe(200);
    expect(getRefreshCookie(out)).toBe("refreshToken="); // emptied

    // Even if someone kept a copy of the old token, it is now rejected
    const res = await request(app).post("/auth/refresh").set("Cookie", cookie);
    expect(res.status).toBe(401);
  });
});
