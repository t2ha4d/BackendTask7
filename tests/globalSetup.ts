import { execSync } from "node:child_process";
import { getTestDatabaseUrl } from "./testDb";

// Before all tests: make sure the test database has the latest tables
export default function setup() {
  execSync("npx prisma migrate deploy", {
    env: { ...process.env, DATABASE_URL: getTestDatabaseUrl() },
    stdio: "ignore",
  });
}
