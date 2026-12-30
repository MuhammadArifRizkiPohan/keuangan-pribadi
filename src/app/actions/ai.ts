"use server";
// Server Action untuk fitur LLM (Vercel AI SDK + Google Gemini).
// - Memakai `generateText` + `Output.object` (pola standar AI SDK terbaru).
// - Setiap panggilan mengecek sesi login dan membatasi kuota harian per user (rate limit).
import { revalidatePath } from "next/cache";
import { google } from "@ai-sdk/google";
import { generateText, Output } from "ai";
import * as z from "zod";
import { ambilDashboard } from "@/lib/data";
import { db } from "@/lib/db";
import { rupiah } from "@/lib/format";
import { dariInput, hariIni, hitungPeriode } from "@/lib/periode";
import { getUser } from "@/lib/session";

const MODEL = google("gemini-3.5-flash-lite");
const BATAS_HARIAN = 30;
const MAKS_NOMINAL = 2_000_000_000;

export type ItemCepat = {
  jenis: "TRANSAKSI" | "PEMASUKAN";
  name: string;
  amount: number;
  date: string;
  categoryId: string;
  goalId: string;
  period: "MONTHLY" | "WEEKLY";
};

async function wajibLoginDanCekKuota() {
  const user = await getUser();
  if (!user) return { error: "Sesi habis. Silakan masuk ulang." } as const;

  const awalHari = dariInput(hariIni());
  const dipakai = await db.aiLog.count({
    where: { userId: user.id, createdAt: { gte: awalHari } },
  });
  if (dipakai >= BATAS_HARIAN) {
    return {
      error: `Batas penggunaan AI hari ini (${BATAS_HARIAN}x) sudah tercapai. Coba lagi besok ya.`,
    } as const;
  }
  return { user, sisaKuota: BATAS_HARIAN - dipakai - 1 } as const;
}

const SkemaAI = z.object({
  items: z.array(
    z.object({
      jenis: z.enum(["TRANSAKSI", "PEMASUKAN"]),
      name: z.string(),
      amount: z.number().int().positive().max(MAKS_NOMINAL),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      categoryId: z.string().nullable(),
      goalId: z.string().nullable(),
      period: z.enum(["MONTHLY", "WEEKLY"]).nullable(),
    }),
  ),
});

export async function uraiCatatCepat(teks: string): Promise<{
  items?: ItemCepat[];
  sisaKuota?: number;
  error?: string;
}> {
  const cek = await wajibLoginDanCekKuota();
  if ("error" in cek) return { error: cek.error };

  const bersih = teks.trim();
  if (bersih.length < 3) return { error: "Ketik minimal 3 karakter, misalnya: beli bakso 15rb" };
  if (bersih.length > 500) return { error: "Teks terlalu panjang (maksimal 500 karakter)." };

  const [kategori, target] = await Promise.all([
    db.category.findMany({
      where: { userId: cek.user.id },
      select: { id: true, name: true, type: true },
      orderBy: { createdAt: "asc" },
    }),
    db.savingGoal.findMany({
      where: { userId: cek.user.id },
      select: { id: true, name: true },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  if (kategori.length === 0) return { error: "Buat minimal 1 kategori dulu sebelum mencatat." };

  const tgl = hariIni();
  const daftarKat = kategori.map((k) => `- id: "${k.id}", nama: "${k.name}", tipe: ${k.type}`).join("\n");
  const daftarTarget =
    target.length > 0
      ? target.map((g) => `- id: "${g.id}", nama: "${g.name}"`).join("\n")
      : "(tidak ada target tabungan)";

  try {
    const { output } = await generateText({
      model: MODEL,
      output: Output.object({ schema: SkemaAI }),
      system: [
        "Kamu asisten pencatat keuangan pribadi berbahasa Indonesia (mata uang Rupiah, integer utuh).",
        `Tanggal hari ini (WIB): ${tgl}.`,
        "Tugasmu: ubah kalimat pengguna menjadi daftar item terstruktur.",
        "Aturan:",
        "- Singkatan Indonesia: rb/k = ribu (x1.000), jt = juta (x1.000.000), contoh '25rb' -> 25000, '1,5jt' -> 1500000.",
        "- Pengeluaran atau sisihan tabungan -> jenis = 'TRANSAKSI', isi categoryId dengan id kategori paling cocok dari daftar.",
        "- Jika termasuk sisihan tabungan (kategori tipe SAVING) dan menyebut target yang cocok, isi goalId dengan id target dari daftar.",
        "- Gaji, uang saku, bonus, atau uang masuk -> jenis = 'PEMASUKAN', isi period ('MONTHLY' atau 'WEEKLY', default 'MONTHLY'), categoryId = null, goalId = null.",
        "- Jika tanggal tidak disebut, gunakan tanggal hari ini. Jika menyebut 'kemarin', kurangi 1 hari dari hari ini.",
        "- Nama item ringkas dan rapi (misal 'Makan bakso', 'Bensin Pertamax').",
        "",
        "Daftar kategori pengguna:",
        daftarKat,
        "",
        "Daftar target tabungan pengguna:",
        daftarTarget,
      ].join("\n"),
      prompt: bersih,
    });

    await db.aiLog.create({ data: { userId: cek.user.id, kind: "catat-cepat" } });

    const katMap = new Map(kategori.map((k) => [k.id, k]));
    const targetSet = new Set(target.map((g) => g.id));
    const defaultKatId = kategori[0].id;

    const items: ItemCepat[] = output.items.map((it) => {
      const kat = it.categoryId && katMap.has(it.categoryId) ? katMap.get(it.categoryId)! : katMap.get(defaultKatId)!;
      const goalValid = kat.type === "SAVING" && it.goalId && targetSet.has(it.goalId) ? it.goalId : "";
      return {
        jenis: it.jenis,
        name: it.name.trim().slice(0, 80) || "Transaksi",
        amount: Math.min(Math.max(1, Math.round(it.amount)), MAKS_NOMINAL),
        date: it.date,
        categoryId: kat.id,
        goalId: goalValid,
        period: it.period === "WEEKLY" ? "WEEKLY" : "MONTHLY",
      };
    });

    if (items.length === 0) {
      return { error: "AI tidak menemukan transaksi atau pemasukan dari kalimat tersebut." };
    }
    return { items, sisaKuota: cek.sisaKuota };
  } catch (err) {
    console.error("Error AI uraiCatatCepat:", err);
    return { error: "Gagal memproses dengan AI. Periksa koneksi atau coba lagi sebentar." };
  }
}

const SkemaSimpanBanyak = z
  .array(
    z.object({
      jenis: z.enum(["TRANSAKSI", "PEMASUKAN"]),
      name: z.string().trim().min(1).max(80),
      amount: z.number().int().min(1).max(MAKS_NOMINAL),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      categoryId: z.string(),
      goalId: z.string(),
      period: z.enum(["MONTHLY", "WEEKLY"]),
    }),
  )
  .min(1)
  .max(20);

export async function simpanBanyak(mentah: ItemCepat[]): Promise<{ ok?: boolean; error?: string }> {
  const user = await getUser();
  if (!user) return { error: "Sesi habis. Silakan masuk ulang." };

  const parsed = SkemaSimpanBanyak.safeParse(mentah);
  if (!parsed.success) return { error: "Ada data yang belum lengkap atau tidak valid." };

  const [kategori, target] = await Promise.all([
    db.category.findMany({ where: { userId: user.id }, select: { id: true, type: true } }),
    db.savingGoal.findMany({ where: { userId: user.id }, select: { id: true } }),
  ]);
  const katMap = new Map(kategori.map((k) => [k.id, k.type]));
  const targetSet = new Set(target.map((g) => g.id));

  await db.$transaction(async (tx) => {
    for (const item of parsed.data) {
      const tgl = dariInput(item.date);
      if (item.jenis === "PEMASUKAN") {
        await tx.income.create({
          data: {
            userId: user.id,
            name: item.name,
            amount: item.amount,
            period: item.period,
            date: tgl,
          },
        });
      } else {
        const tipe = katMap.get(item.categoryId);
        if (!tipe) throw new Error("Kategori tidak valid.");
        const goalId = tipe === "SAVING" && item.goalId && targetSet.has(item.goalId) ? item.goalId : null;
        await tx.transaction.create({
          data: {
            userId: user.id,
            categoryId: item.categoryId,
            goalId,
            name: item.name,
            amount: item.amount,
            date: tgl,
          },
        });
      }
    }
  });

  revalidatePath("/dashboard");
  return { ok: true };
}

export async function analisisKeuangan(
  v?: string,
  t?: string,
): Promise<{ teks?: string; sisaKuota?: number; error?: string }> {
  const cek = await wajibLoginDanCekKuota();
  if ("error" in cek) return { error: cek.error };

  const periode = hitungPeriode(v, t);
  const d = await ambilDashboard(cek.user.id, periode);
  const r = d.ringkasan;

  if (r.totalPemasukan === 0 && r.totalPengeluaran === 0 && r.totalTabungan === 0 && r.saldoAwal === 0) {
    return { error: "Belum ada data keuangan di periode ini untuk dianalisis." };
  }

  const ringkasKategori =
    d.dataKategori.length > 0
      ? d.dataKategori.map((k) => `- ${k.nama}: ${rupiah(k.total)}`).join("\n")
      : "- Belum ada pengeluaran/tabungan";

  const ringkasTarget =
    d.target.length > 0
      ? d.target
          .map((g) => `- ${g.name}: terkumpul ${rupiah(g.terkumpul)} dari ${rupiah(g.targetAmount)}`)
          .join("\n")
      : "- Belum ada target tabungan";

  try {
    const { text } = await generateText({
      model: MODEL,
      system: [
        "Kamu penasihat keuangan pribadi yang ramah, jujur, dan praktis dalam bahasa Indonesia.",
        "Jawab singkat dalam 4 poin bullet (gunakan tanda '- '), maksimal 140 kata total.",
        "Fokus pada: (1) kondisi arus kas periode ini, (2) kategori terbesar, (3) progres tabungan/target, (4) satu saran konkret untuk periode berikutnya.",
        "Gunakan angka persis dari data yang diberikan, jangan mengarang angka baru.",
      ].join("\n"),
      prompt: [
        `Periode: ${periode.label} (${periode.tampilan})`,
        `Saldo terbawa dari periode lalu: ${rupiah(r.saldoAwal)}`,
        `Pemasukan periode ini: ${rupiah(r.totalPemasukan)}`,
        `Pengeluaran periode ini: ${rupiah(r.totalPengeluaran)}`,
        `Ditabung periode ini: ${rupiah(r.totalTabungan)}`,
        `Sisa uang saat ini: ${rupiah(r.sisa)}`,
        `Persentase terpakai: ${r.persenTerpakai === null ? "tidak ada pemasukan" : `${r.persenTerpakai}%`}`,
        "",
        "Rincian per kategori:",
        ringkasKategori,
        "",
        "Target tabungan:",
        ringkasTarget,
      ].join("\n"),
    });

    await db.aiLog.create({ data: { userId: cek.user.id, kind: "analisis" } });
    return { teks: text.trim(), sisaKuota: cek.sisaKuota };
  } catch (err) {
    console.error("Error AI analisisKeuangan:", err);
    return { error: "Gagal membuat analisis AI. Coba lagi sebentar." };
  }
}
