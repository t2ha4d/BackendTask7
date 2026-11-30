# Library Book Management API (Auth + Roles)

A REST API for managing library books, built with **Express 5**, **TypeScript**, **Prisma ORM 7**, **PostgreSQL** and **Zod**.

This is the Session 7 version of the Library API. It adds:

- user **registration and login**, with passwords hashed using **Argon2id**
- **JWT** access tokens (15 minutes) and refresh tokens (7 days, in an **httpOnly cookie**)
- **roles** (`USER`, `ADMIN`) and **role-based permissions** on the book endpoints
- automated tests with **Vitest + Supertest** against a separate test database

The book routes, Zod validation, response shapes and status codes are the same as in Session 6. The only change is that a valid token is now required.

## Tech stack

- Node.js + Express 5, TypeScript
- Prisma ORM 7 (`prisma`, `@prisma/client`, `@prisma/adapter-pg`) + PostgreSQL
- Zod (validation)
- argon2 (password hashing, Argon2id)
- jsonwebtoken (JWT), cookie-parser (reads the refresh cookie)
- Vitest + Supertest (tests)

## Project structure

```
prisma/
├── schema.prisma             # Book + User models, Role enum
├── migrations/               # SQL migrations (init, add_users_and_roles)
└── seed.ts                   # Creates the first ADMIN from .env
prisma.config.ts              # Prisma config (schema, migrations, seed, DATABASE_URL)
src/
├── app.ts                    # Express app (json, cookies, routes, errors)
├── server.ts                 # Starts the server
├── lib/prisma.ts             # ONE shared PrismaClient
├── routes/                   # auth.routes.ts, book.routes.ts (+ permissions)
├── controllers/              # auth.controller.ts, book.controller.ts
├── services/                 # auth.service.ts (hash, login, tokens), book.service.ts
├── middlewares/
│   ├── auth.ts               # authenticate (401) + authorize(roles) (403)
│   ├── notFound.ts
│   └── errorHandler.ts
├── utils/jwt.ts              # sign / verify access and refresh tokens
├── utils/AppError.ts
├── validation/               # Zod schemas: auth.schema.ts, book.schema.ts
└── types/                    # Book type, req.user type
tests/
├── auth.test.ts              # register, login, wrong password, refresh, logout
├── books.test.ts             # 401 guest, 403 USER, ADMIN success
├── setup.ts / globalSetup.ts # use + migrate the test database
└── testDb.ts                 # refuses to run unless the DB name contains "test"
scripts/test.cjs              # starts Vitest (fixes a Windows drive-letter issue)
```

## Setup

Requirements: Node.js 20+ and PostgreSQL running on `localhost:5432`.

### 1. Install dependencies

```bash
npm install
```

### 2. Create the databases

One database for the app and one for the tests (its name **must contain `test`**):

```bash
psql -U postgres -c "CREATE DATABASE library7_db;"
psql -U postgres -c "CREATE DATABASE library7_test_db;"
```

### 3. Create the `.env` file

Copy the example file, then edit `.env`:

```bash
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
```

`.env.example` is committed and holds only placeholders. `.env` is git-ignored, so your real values are never pushed.

| Variable             | What to put                                                        |
|----------------------|--------------------------------------------------------------------|
| `DATABASE_URL`       | Replace `YOUR_PASSWORD` with your PostgreSQL password (`library7_db`) |
| `TEST_DATABASE_URL`  | Same password; database `library7_test_db` (name must contain `test`) |
| `JWT_SECRET`         | A long random string (see the command below)                       |
| `JWT_REFRESH_SECRET` | A **different** long random string                                 |
| `ADMIN_EMAIL`        | Email of the first admin (used by `npm run seed`)                  |
| `ADMIN_PASSWORD`     | Its password: 8–128 characters, with a letter and a number         |
| `PORT`               | Optional, defaults to `3000`                                       |

Generate each JWT secret with:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

### 4. Migrate, generate, seed

```bash
npx prisma migrate dev     # creates the Book and User tables
npx prisma generate        # generates the client into src/generated/prisma
npm run seed               # creates the ADMIN account from .env
```

### 5. Start the server

```bash
npm run dev                # development (auto-restart)
# or
npm run build && npm start
```

The server runs on `http://localhost:3000` (change it with `PORT`).

### 6. Run the tests

```bash
npm test
```

The tests use `TEST_DATABASE_URL`. They apply the migrations to it and empty its tables, so your real data is never touched. If the database name does not contain `test`, the tests refuse to run.

## How authentication works

1. **Register** → creates an account. The password is hashed with **Argon2id** and the hash is never sent back.
2. **Login** → returns an `accessToken` (valid **15 minutes**) in the JSON body and sets a `refreshToken` cookie (valid **7 days**, `httpOnly`, `sameSite=strict`, path `/auth`, `secure` in production).
3. Send the access token on every book request:
   `Authorization: Bearer <accessToken>`
4. When the access token expires, call **refresh** to get a new one. The browser or Postman sends the cookie automatically.
5. **Logout** clears the cookie and increases the user's `tokenVersion`, so any old copy of the refresh token stops working.

## Auth endpoints

| Method | URL              | Body                  | Success                                 | Errors |
|--------|------------------|-----------------------|-----------------------------------------|--------|
| POST   | `/auth/register` | `{ email, password }` | `201` user (`id, email, role, createdAt`) | `400` invalid data, `409` email taken |
| POST   | `/auth/login`    | `{ email, password }` | `200` `{ accessToken, user }` + cookie  | `400` invalid data, `401` wrong email/password |
| POST   | `/auth/refresh`  | none (uses cookie)    | `200` `{ accessToken }`                 | `401` missing/invalid/revoked cookie |
| POST   | `/auth/logout`   | none (uses cookie)    | `200` `{ message: "Logged out" }`       | none |

Validation rules (Zod):

- `email`: a valid email. Spaces are trimmed and it is stored in lowercase.
- `password` (register): 8–128 characters, with at least one letter and one number.
- Any `role` field in the register body is **ignored**. New accounts are always `USER`.

Examples:

```bash
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email": "sara@example.com", "password": "secret123"}'
# 201 {"id":2,"email":"sara@example.com","role":"USER","createdAt":"..."}

curl -X POST http://localhost:3000/auth/login -c cookies.txt \
  -H "Content-Type: application/json" \
  -d '{"email": "sara@example.com", "password": "secret123"}'
# 200 {"accessToken":"eyJ...","user":{...}}

curl http://localhost:3000/books -H "Authorization: Bearer eyJ..."

curl -X POST http://localhost:3000/auth/refresh -b cookies.txt
curl -X POST http://localhost:3000/auth/logout  -b cookies.txt
```

Login uses the same message (`Invalid email or password`) for an unknown email and for a wrong password, so nobody can find out which emails are registered.

## Permissions

| Endpoint             | Action            | Guest (no token) | USER    | ADMIN   |
|----------------------|-------------------|------------------|---------|---------|
| `GET /books`         | View books        | 401              | ✅ 200  | ✅ 200  |
| `GET /books/:id`     | View book details | 401              | ✅ 200  | ✅ 200  |
| `POST /books`        | Add a book        | 401              | ❌ 403  | ✅ 201  |
| `PATCH /books/:id`   | Update a book     | 401              | ❌ 403  | ✅ 200  |
| `DELETE /books/:id`  | Delete a book     | 401              | ❌ 403  | ✅ 204  |

- **401 Unauthorized** = "we don't know who you are" (no token, a fake token, or an expired one).
- **403 Forbidden** = "we know who you are, but you are not allowed to do this".

The check order is: token first (401), then role (403), then the normal validation and 404 logic.

## How to get an ADMIN

Registration always creates a `USER`, so admins are created by the seed script:

1. Put `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env` (the password follows the same rules as registration).
2. Run `npm run seed`.
3. Log in with that email and password. The token you get has the `ADMIN` role.

Running the seed again is safe: it updates the same account and resets its password to the value in `.env`.
The seed never prints the password.

## Book endpoints

Same as Session 6. All of them now need `Authorization: Bearer <token>`.

| Method | URL          | Description   | Success |
|--------|--------------|---------------|---------|
| GET    | `/books`     | Get all books | 200     |
| GET    | `/books/:id` | Get one book  | 200     |
| POST   | `/books`     | Create a book | 201     |
| PATCH  | `/books/:id` | Update a book | 200     |
| DELETE | `/books/:id` | Delete a book | 204     |

Book body: `title`, `author`, `genre` (non-empty strings), and `available` (boolean, default `true`). PATCH needs at least one field.

## Error responses

Every error is JSON:

| Status | When |
|--------|------|
| 400 | Invalid body (Zod), malformed JSON, or an id that is not a positive integer |
| 401 | Missing/invalid/expired access token, wrong login, bad refresh cookie |
| 403 | Logged in, but the role is not allowed (USER trying to add/update/delete) |
| 404 | Book not found, or unknown route |
| 409 | Email already registered |
| 500 | Unexpected server error |

```json
{ "error": "Authentication required" }
{ "error": "You do not have permission to do this" }
{ "error": "Invalid data", "details": [{ "field": "email", "message": "Invalid email address" }] }
```

## Postman

Import `library-api.postman_collection.json`.

1. Run `npm run seed`, then set the collection variable **`adminPassword`** to the `ADMIN_PASSWORD` from your `.env`.
2. Run the folders in order (or use the Collection Runner):
   - **Auth**: register (a new email each run; tries `role: ADMIN` and still gets `USER`), duplicate (409), invalid (400), wrong password (401), login as USER, login as ADMIN, refresh, logout, refresh after logout (401). The tokens are saved into `userToken` / `adminToken`.
   - **Books as ADMIN**: create (201), list, get, update.
   - **Books as USER**: list and get (200); create, update and delete (403).
   - **Books as Guest**: every endpoint returns 401, and so does an invalid token.
   - **Errors**: the 400/404 cases from Session 6.
   - **Cleanup**: deletes the book (204).

Every request has a test script that checks the expected status code.

## AI Usage & Verification

**What AI did:**

- Claude Code (Anthropic's AI coding assistant) set up the project for Session 7: it pointed the git remote to `BackendTask7`, created the `library7_db` and `library7_test_db` databases, and generated the JWT secrets in `.env`.
- It wrote the `User` model, `Role` enum and migration; the register/login/refresh/logout code (Zod, Argon2id, JWT, httpOnly cookie); the `authenticate` / `authorize` middlewares; the role rules on the book routes; the admin seed script; the Vitest/Supertest tests; the Postman collection; and this README.
- It found and worked around a Windows problem: Vitest fails when the folder path starts with a lowercase drive letter (`d:\` instead of `D:\`). `scripts/test.cjs` fixes the drive letter before starting Vitest.

**What was verified:**

- `npm run build` compiles with no TypeScript errors.
- `npm test`: **23 tests pass**. They cover register (USER role only, no hash returned, Argon2id hash stored), invalid input (400), duplicate email (409), login, wrong password (401), refresh, logout (and the old refresh token is rejected afterwards), 401 for guests and invalid tokens on all 5 book endpoints, 403 for USER on add/update/delete, and ADMIN success on add/update/delete.
- The tests use only `library7_test_db`. After the test run, `library7_db` still held exactly the data created by hand (2 users, 1 book), and pointing `TEST_DATABASE_URL` at `library7_db` makes the tests refuse to start.
- Manual `curl` checks against the running server: guest 401, USER 403 on create, ADMIN 201 on create, the cookie is set with `HttpOnly` and `Path=/auth`, refresh returns a new token, and the server log contains no passwords.

**What I should still check myself:**

- Read through the auth code and make sure I understand each step (hash → verify → sign token → check token → check role).
- Run the Postman collection after setting `adminPassword`, and look at the `User` table in pgAdmin to confirm the passwords are stored as `$argon2id$...` hashes.
