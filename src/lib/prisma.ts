import "dotenv/config"; // load DATABASE_URL from .env
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is not set. Add it to your .env file.");
}

// The pg adapter lets Prisma talk to PostgreSQL through the "pg" driver
const adapter = new PrismaPg({ connectionString });

// ONE shared PrismaClient for the whole app.
// Every file imports this same object instead of creating its own.
export const prisma = new PrismaClient({ adapter });
