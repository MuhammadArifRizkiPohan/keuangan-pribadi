// Data Access Layer: semua query dashboard ada di sini.
// ATURAN EMAS: setiap query WAJIB memfilter `userId` agar data antar-pengguna terpisah.
import { db } from "@/lib/db";
import { keKunciHari, type Periode } from "@/lib/periode";

export async function ambilDashboard(userId: string, p: Periode) {
  const rentang = { gte: p.start, lt: p.end };

  const [pemasukan, transaksi, kategori, target, tabunganPerTarget, pemasukanLalu, transaksiLalu] = await Promise.all([
    db.income.findMany({ where: { userId, date: rentang }, orderBy: { date: "desc" } }),
    db.transaction.findMany({
      where: { userId, date: rentang },
      include: { category: true, goal: true },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
    // _count = jumlah transaksi per kategori (untuk menentukan apakah boleh dihapus)
    db.category.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
      include: { _count: { select: { transactions: true } } },
    }),
    db.savingGoal.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }),
    // Total yang sudah ditabung per target (sepanjang waktu, bukan hanya periode ini)
    db.transaction.groupBy({
      by: ["goalId"],
      where: { userId, goalId: { not: null } },
      _sum: { amount: true },
    }),
    // Saldo terbawa (carry-over): semua pemasukan dan transaksi sebelum awal periode ini
    db.income.aggregate({ where: { userId, date: { lt: p.start } }, _sum: { amount: true } }),
    db.transaction.aggregate({ where: { userId, date: { lt: p.start } }, _sum: { amount: true } }),
  ]);

  const totalPemasukan = pemasukan.reduce((a, i) => a + i.amount, 0);
  let totalPengeluaran = 0;
  let totalTabungan = 0;

  const perKategori = new Map<string, { nama: string; warna: string; total: number }>();
  const perHari = new Map<string, { pengeluaran: number; tabungan: number }>();

  for (const t of transaksi) {
    const saving = t.category.type === "SAVING";
    if (saving) totalTabungan += t.amount;
    else totalPengeluaran += t.amount;

    const k = perKategori.get(t.categoryId) ?? { nama: t.category.name, warna: t.category.color, total: 0 };
    k.total += t.amount;
    perKategori.set(t.categoryId, k);

    const kh = keKunciHari(t.date);
    const h = perHari.get(kh) ?? { pengeluaran: 0, tabungan: 0 };
    if (saving) h.tabungan += t.amount;
    else h.pengeluaran += t.amount;
    perHari.set(kh, h);
  }

  const tersimpan = new Map(tabunganPerTarget.map((g) => [g.goalId, g._sum.amount ?? 0]));
  const saldoAwal = (pemasukanLalu._sum.amount ?? 0) - (transaksiLalu._sum.amount ?? 0);
  const danaTersedia = saldoAwal + totalPemasukan;

  return {
    pemasukan,
    transaksi,
    kategori,
    target: target.map((g) => ({ ...g, terkumpul: tersimpan.get(g.id) ?? 0 })),
    ringkasan: {
      saldoAwal,
      totalPemasukan,
      totalPengeluaran,
      totalTabungan,
      danaTersedia,
      sisa: danaTersedia - totalPengeluaran - totalTabungan,
      // persen uang yang sudah terpakai (pengeluaran + tabungan) dari dana tersedia (sisa lalu + pemasukan)
      persenTerpakai:
        danaTersedia > 0 ? Math.round(((totalPengeluaran + totalTabungan) / danaTersedia) * 100) : null,
    },
    dataKategori: [...perKategori.values()].sort((a, b) => b.total - a.total),
    dataTren: p.hari.map((h) => ({
      label: h.label,
      pengeluaran: perHari.get(h.kunci)?.pengeluaran ?? 0,
      tabungan: perHari.get(h.kunci)?.tabungan ?? 0,
    })),
  };
}

export type DataDashboard = Awaited<ReturnType<typeof ambilDashboard>>;
