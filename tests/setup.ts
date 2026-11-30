import { getTestDatabaseUrl } from "./testDb";

// Point the app at the test database BEFORE src/lib/prisma.ts is loaded.
// (dotenv never overwrites a variable that is already set.)
process.env.DATABASE_URL = getTestDatabaseUrl();
