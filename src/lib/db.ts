// Koneksi database (Prisma 7 memakai "driver adapter" untuk Postgres).
// Trik `globalThis`: saat `next dev`, file di-reload berkali-kali. Tanpa ini
// setiap reload membuat koneksi baru dan database bisa kehabisan koneksi.
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function buatClient() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  return new PrismaClient({ adapter });
}

export const db = globalForPrisma.prisma ?? buatClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
