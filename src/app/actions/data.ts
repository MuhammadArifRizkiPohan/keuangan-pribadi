"use server";
// Server Action untuk tambah / ubah / hapus data. PENTING: Server Action adalah endpoint publik
// (siapa pun bisa memanggilnya). Karena itu SETIAP action cek login sendiri,
// dan setiap query memfilter userId, tidak cukup hanya menyembunyikan tombol di UI.
import { revalidatePath } from "next/cache";
import * as z from "zod";
import { db } from "@/lib/db";
import { getUser } from "@/lib/session";
import { dariInput } from "@/lib/periode";

export type StateData = { errors?: Record<string, string[]>; pesan?: string; ok?: number } | undefined;

const MAKS = 2_000_000_000; // batas Int Postgres ~2,1 miliar

// Input "25.000" / "25000" / "Rp 25.000" -> 25000
const nominal = z
  .string()
  .transform((s) => Number(s.replace(/\D/g, "")))
  .pipe(
    z
      .number()
      .int()
      .min(1, { error: "Nominal harus lebih dari 0." })
      .max(MAKS, { error: "Nominal terlalu besar." }),
  );

const tanggal = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Tanggal tidak valid." });
const nama = z.string().trim().min(1, { error: "Nama wajib diisi." }).max(80, { error: "Maksimal 80 karakter." });
// Hidden input `id` hanya ada saat mengubah data (mode edit)
const idOpsional = z.string().optional();

async function wajibLogin() {
  const user = await getUser();
  if (!user) throw new Error("Belum login.");
  return user;
}

const gagal = (e: z.ZodError): StateData => ({ errors: z.flattenError(e).fieldErrors });
const sukses = (): StateData => {
  revalidatePath("/dashboard");
  return { ok: Date.now() };
};
const tidakAda = { pesan: "Data tidak ditemukan (mungkin sudah dihapus)." } satisfies StateData;

// ---------- Pemasukan ----------
const SkemaPemasukan = z.object({
  id: idOpsional,
  name: nama,
  amount: nominal,
  period: z.enum(["MONTHLY", "WEEKLY"], { error: "Pilih periode." }),
  date: tanggal,
});

// Satu action untuk tambah DAN ubah: kalau ada `id` berarti mode edit.
export async function simpanPemasukan(_: StateData, fd: FormData): Promise<StateData> {
  const user = await wajibLogin();
  const r = SkemaPemasukan.safeParse(Object.fromEntries(fd));
  if (!r.success) return gagal(r.error);
  const { id, date, ...isi } = r.data;
  const data = { ...isi, date: dariInput(date) };

  if (id) {
    // updateMany + userId: kalau id milik orang lain, count = 0 (tidak ada yang berubah)
    const { count } = await db.income.updateMany({ where: { id, userId: user.id }, data });
    if (count === 0) return tidakAda;
  } else {
    await db.income.create({ data: { ...data, userId: user.id } });
  }
  return sukses();
}

export async function hapusPemasukan(fd: FormData) {
  const user = await wajibLogin();
  const id = String(fd.get("id") ?? "");
  // deleteMany + userId: kalau id milik orang lain, tidak ada yang terhapus
  await db.income.deleteMany({ where: { id, userId: user.id } });
  revalidatePath("/dashboard");
}

// ---------- Transaksi ----------
const SkemaTransaksi = z.object({
  id: idOpsional,
  name: nama,
  amount: nominal,
  date: tanggal,
  // Jika <select> belum dipilih, field tidak terkirim (undefined): beri pesan untuk kasus itu juga
  categoryId: z.string({ error: "Pilih kategori." }).min(1, { error: "Pilih kategori." }),
  goalId: z.string().optional(),
});

export async function simpanTransaksi(_: StateData, fd: FormData): Promise<StateData> {
  const user = await wajibLogin();
  const r = SkemaTransaksi.safeParse(Object.fromEntries(fd));
  if (!r.success) return gagal(r.error);
  const { id, date, name, amount } = r.data;

  // Pastikan kategori benar-benar milik user ini (jangan percaya id dari browser)
  const kategori = await db.category.findFirst({ where: { id: r.data.categoryId, userId: user.id } });
  if (!kategori) return { errors: { categoryId: ["Kategori tidak ditemukan."] } };

  // Target hanya berlaku untuk kategori Tabungan. Kalau kategori diganti ke non-tabungan, target dilepas.
  let goalId: string | null = null;
  if (r.data.goalId && kategori.type === "SAVING") {
    const target = await db.savingGoal.findFirst({ where: { id: r.data.goalId, userId: user.id } });
    if (!target) return { errors: { goalId: ["Target tidak ditemukan."] } };
    goalId = target.id;
  }

  const data = { categoryId: kategori.id, goalId, name, amount, date: dariInput(date) };
  if (id) {
    const { count } = await db.transaction.updateMany({ where: { id, userId: user.id }, data });
    if (count === 0) return tidakAda;
  } else {
    await db.transaction.create({ data: { ...data, userId: user.id } });
  }
  return sukses();
}

export async function hapusTransaksi(fd: FormData) {
  const user = await wajibLogin();
  const id = String(fd.get("id") ?? "");
  await db.transaction.deleteMany({ where: { id, userId: user.id } });
  revalidatePath("/dashboard");
}

// ---------- Target tabungan ----------
const SkemaTarget = z.object({
  id: idOpsional,
  name: nama,
  targetAmount: nominal,
});

export async function simpanTarget(_: StateData, fd: FormData): Promise<StateData> {
  const user = await wajibLogin();
  const r = SkemaTarget.safeParse(Object.fromEntries(fd));
  if (!r.success) return gagal(r.error);
  const { id, ...data } = r.data;

  if (id) {
    const { count } = await db.savingGoal.updateMany({ where: { id, userId: user.id }, data });
    if (count === 0) return tidakAda;
  } else {
    await db.savingGoal.create({ data: { ...data, userId: user.id } });
  }
  return sukses();
}

export async function hapusTarget(fd: FormData) {
  const user = await wajibLogin();
  const id = String(fd.get("id") ?? "");
  // Transaksi terkait tidak ikut terhapus (relasi onDelete: SetNull), hanya lepas dari target
  await db.savingGoal.deleteMany({ where: { id, userId: user.id } });
  revalidatePath("/dashboard");
}

// ---------- Kategori ----------
const SkemaKategori = z.object({
  id: idOpsional,
  name: z.string().trim().min(1, { error: "Nama wajib diisi." }).max(30, { error: "Maksimal 30 karakter." }),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, { error: "Warna tidak valid." }),
});

export async function simpanKategori(_: StateData, fd: FormData): Promise<StateData> {
  const user = await wajibLogin();
  const r = SkemaKategori.safeParse(Object.fromEntries(fd));
  if (!r.success) return gagal(r.error);
  const { id, name, color } = r.data;

  // Nama kategori harus unik per user (tidak boleh sama dengan kategori LAIN)
  const kembar = await db.category.findFirst({
    where: { userId: user.id, name, ...(id ? { NOT: { id } } : {}) },
  });
  if (kembar) return { errors: { name: ["Kategori sudah ada."] } };

  if (id) {
    // Tipe (pengeluaran/tabungan) sengaja tidak bisa diubah supaya perhitungan lama tidak berubah makna
    const { count } = await db.category.updateMany({ where: { id, userId: user.id }, data: { name, color } });
    if (count === 0) return tidakAda;
  } else {
    await db.category.create({ data: { userId: user.id, name, color } });
  }
  return sukses();
}

export async function hapusKategori(fd: FormData) {
  const user = await wajibLogin();
  const id = String(fd.get("id") ?? "");
  // Hanya terhapus bila belum punya transaksi (`none: {}`), selaras dengan aturan database (Restrict)
  await db.category.deleteMany({ where: { id, userId: user.id, transactions: { none: {} } } });
  revalidatePath("/dashboard");
}
