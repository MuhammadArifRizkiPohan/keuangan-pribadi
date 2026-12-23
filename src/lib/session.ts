// Manajemen sesi login.
// Alur: login berhasil -> buat token acak -> simpan HASH token di database ->
// kirim token asli ke browser lewat cookie httpOnly (tidak bisa dibaca JavaScript,
// jadi aman dari pencurian lewat XSS). Setiap request, cookie dicocokkan ke database.
import { cache } from "react";
import { cookies } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
import { db } from "@/lib/db";

export const NAMA_COOKIE = "sesi";
const MASA_SESI_MS = 1000 * 60 * 60 * 24 * 7; // 7 hari

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export async function buatSesi(userId: string) {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + MASA_SESI_MS);

  // Yang disimpan di DB hanya hash-nya: kalau DB bocor, token asli tetap aman.
  await db.session.create({ data: { token: hash(token), userId, expiresAt } });

  const cookieStore = await cookies(); // di Next 16, cookies() bersifat async
  cookieStore.set(NAMA_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    expires: expiresAt,
    path: "/",
  });
}

export async function hapusSesi() {
  const cookieStore = await cookies();
  const token = cookieStore.get(NAMA_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { token: hash(token) } });
  cookieStore.delete(NAMA_COOKIE);
}

// `cache` membuat query ini hanya jalan sekali per request,
// walau dipanggil dari banyak komponen.
export const getUser = cache(async () => {
  const cookieStore = await cookies();
  const token = cookieStore.get(NAMA_COOKIE)?.value;
  if (!token) return null;

  const sesi = await db.session.findUnique({
    where: { token: hash(token) },
    include: { user: { select: { id: true, username: true, name: true } } },
  });
  if (!sesi || sesi.expiresAt < new Date()) return null;
  return sesi.user;
});
