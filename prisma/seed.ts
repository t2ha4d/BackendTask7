// Creates (or updates) ONE admin account from ADMIN_EMAIL / ADMIN_PASSWORD in .env.
// Run with: npm run seed
import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { hashPassword } from "../src/services/auth.service";
import { passwordField } from "../src/validation/auth.schema";

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD in your .env file.");
  }

  // The admin password must follow the same rules as everyone else
  const check = passwordField.safeParse(password);
  if (!check.success) {
    throw new Error(`ADMIN_PASSWORD is too weak: ${check.error.issues[0].message}`);
  }

  const passwordHash = await hashPassword(password);

  // upsert = update if the email exists, otherwise create
  await prisma.user.upsert({
    where: { email },
    update: { passwordHash, role: "ADMIN" },
    create: { email, passwordHash, role: "ADMIN" },
  });

  console.log(`Admin account ready: ${email}`); // never print the password
}

main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
