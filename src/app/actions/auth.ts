"use server";
// "use server" = semua fungsi di file ini berjalan HANYA di server,
// tapi bisa dipanggil dari form di browser (Server Actions).
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import * as z from "zod";
import { db } from "@/lib/db";
import { buatSesi, hapusSesi } from "@/lib/session";
import { SkemaDaftar, SkemaMasuk } from "@/lib/validation";

export type StateForm = {
  errors?: Record<string, string[]>;
  pesan?: string;
  username?: string; // dikembalikan supaya input tidak kosong saat gagal
  name?: string;
} | undefined;

// Kategori bawaan untuk pengguna baru. Warnanya dipakai di chart nanti.
const KATEGORI_BAWAAN = [
  { name: "Makan", color: "#f97316" },
  { name: "Bensin", color: "#ef4444" },
  { name: "Jajan", color: "#eab308" },
  { name: "Kuota", color: "#06b6d4" },
  { name: "Belanja Online", color: "#a855f7" },
  { name: "Langganan", color: "#3b82f6" },
  { name: "Hiburan", color: "#ec4899" },
  { name: "Member Gym", color: "#14b8a6" },
  { name: "Tabungan", color: "#22c55e", type: "SAVING" as const },
];

export async function daftar(_prev: StateForm, formData: FormData): Promise<StateForm> {
  const mentah = Object.fromEntries(formData);
  const hasil = SkemaDaftar.safeParse(mentah);
  if (!hasil.success) {
    return {
      errors: z.flattenError(hasil.error).fieldErrors,
      username: String(mentah.username ?? ""),
      name: String(mentah.name ?? ""),
    };
  }
  const { name, username, password } = hasil.data;

  const sudahAda = await db.user.findUnique({ where: { username } });
  if (sudahAda) {
    return { errors: { username: ["Username sudah dipakai."] }, username, name };
  }

  // bcrypt: hash satu arah + "salt" acak. 10 = tingkat kesulitan (cost factor).
  const passwordHash = await bcrypt.hash(password, 10);

  const user = await db.user.create({
    data: {
      name,
      username,
      passwordHash,
      categories: { create: KATEGORI_BAWAAN },
    },
  });

  await buatSesi(user.id);
  redirect("/dashboard");
}

export async function masuk(_prev: StateForm, formData: FormData): Promise<StateForm> {
  const mentah = Object.fromEntries(formData);
  const hasil = SkemaMasuk.safeParse(mentah);
  if (!hasil.success) {
    return {
      errors: z.flattenError(hasil.error).fieldErrors,
      username: String(mentah.username ?? ""),
    };
  }
  const { username, password } = hasil.data;

  const user = await db.user.findUnique({ where: { username } });
  const cocok = user ? await bcrypt.compare(password, user.passwordHash) : false;

  // Pesan sengaja dibuat sama untuk "username salah" dan "password salah"
  // agar penyerang tidak bisa menebak username mana yang terdaftar.
  if (!user || !cocok) {
    return { pesan: "Username atau password salah.", username };
  }

  await buatSesi(user.id);
  redirect("/dashboard");
}

export async function keluar() {
  await hapusSesi();
  redirect("/login");
}
