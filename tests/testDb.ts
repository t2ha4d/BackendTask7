import "dotenv/config";

// Returns TEST_DATABASE_URL and refuses to run against a non-test database,
// so tests can never delete real data.
export function getTestDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error("TEST_DATABASE_URL is not set in .env");
  }
  const dbName = new URL(url).pathname.slice(1);
  if (!dbName.includes("test")) {
    throw new Error(`Refusing to run tests: database "${dbName}" does not contain "test"`);
  }
  return url;
}
