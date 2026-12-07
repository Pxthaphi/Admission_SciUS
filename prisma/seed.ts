import { PrismaClient } from "./generated/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import bcrypt from "bcryptjs";

const pool = new Pool({
  connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL,
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

/**
 * Creates the first admin account if it does not exist yet. Runs on every deploy, so it never
 * changes an existing account (a password changed later in the app stays as it is).
 *
 * ADMIN_USERNAME / ADMIN_PASSWORD come from the environment. In production a password is
 * required; outside production the old development default is still used when none is set.
 */
async function main() {
  const username = process.env.ADMIN_USERNAME?.trim() || "admin";
  let password = process.env.ADMIN_PASSWORD ?? "";

  const existing = await prisma.admin.findUnique({ where: { username } });
  if (existing) {
    console.log(`Seed: admin "${username}" already exists, left unchanged.`);
    return;
  }

  if (!password) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("ADMIN_PASSWORD is not set. Set it in .env before the first deploy.");
    }
    password = "admin123";
    console.warn('Seed: ADMIN_PASSWORD not set, using the development password "admin123".');
  }
  if (password.length < 8 && process.env.NODE_ENV === "production") {
    throw new Error("ADMIN_PASSWORD must be at least 8 characters.");
  }

  await prisma.admin.create({
    data: {
      username,
      password: await bcrypt.hash(password, 12),
      fullName: "ผู้ดูแลระบบ",
      role: "SUPER_ADMIN",
    },
  });
  console.log(`Seed: created admin "${username}".`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
