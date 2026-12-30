"use client";
// Fitur A: Catat Cepat pakai bahasa natural.
// Alur: ketik kalimat -> klik "Proses AI" -> preview & koreksi kalau perlu -> klik "Simpan Semua".
import { useState, useTransition } from "react";
import { simpanBanyak, uraiCatatCepat, type ItemCepat } from "@/app/actions/ai";
import { kelasInput as input } from "@/components/ui";
import { rupiah } from "@/lib/format";

type Kategori = { id: string; name: string; type: "EXPENSE" | "SAVING" };
type Target = { id: string; name: string };

export default function CatatCepat({ kategori, target }: { kategori: Kategori[]; target: Target[] }) {
  const [teks, setTeks] = useState("");
  const [items, setItems] = useState<ItemCepat[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [kuota, setKuota] = useState<number | null>(null);
  const [prosesAI, startAI] = useTransition();
  const [simpan, startSimpan] = useTransition();

  const katMap = new Map(kategori.map((k) => [k.id, k]));

  function handleProses(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startAI(async () => {
      const res = await uraiCatatCepat(teks);
      if (res.error) {
        setError(res.error);
        return;
      }
      setItems(res.items ?? []);
      if (typeof res.sisaKuota === "number") setKuota(res.sisaKuota);
    });
  }

  function updateItem(idx: number, patch: Partial<ItemCepat>) {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  }

  function hapusItem(idx: number) {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  }

  function handleSimpanSemua() {
    setError(null);
    startSimpan(async () => {
      const res = await simpanBanyak(items);
      if (res.error) {
        setError(res.error);
        return;
      }
      setTeks("");
      setItems([]);
      window.dispatchEvent(new Event("tutup-sheet"));
    });
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleProses} className="space-y-3">
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Ceritakan pengeluaran atau pemasukanmu</span>
          <textarea
            rows={3}
            value={teks}
            onChange={(e) => setTeks(e.target.value)}
            placeholder="Contoh: tadi beli bensin 25rb, makan bakso 18rb, sama nabung 200rb buat laptop"
            className={input}
          />
        </label>

        {error && (
          <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={prosesAI || simpan}
          className="w-full rounded-xl bg-emerald-600 py-3 font-semibold text-white transition hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-60"
        >
          {prosesAI ? "AI sedang membaca..." : "✨ Proses dengan AI"}
        </button>

        {kuota !== null && <p className="text-center text-xs text-zinc-500">Sisa kuota AI hari ini: {kuota}x</p>}
      </form>

      {items.length > 0 && (
        <div className="space-y-3 border-t border-zinc-200 pt-3 dark:border-zinc-800">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">Preview ({items.length} item) — cek dulu sebelum simpan</p>
            <button type="button" onClick={() => setItems([])} className="text-xs text-zinc-500 hover:underline">
              Bersihkan
            </button>
          </div>

          <ul className="space-y-2.5">
            {items.map((it, idx) => {
              const isSaving = it.jenis === "TRANSAKSI" && katMap.get(it.categoryId)?.type === "SAVING";
              return (
                <li key={idx} className="space-y-2 rounded-2xl border border-zinc-200 p-3 text-sm dark:border-zinc-800">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <span
                        className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                          it.jenis === "PEMASUKAN"
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                            : "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                        }`}
                      >
                        {it.jenis === "PEMASUKAN" ? "Pemasukan" : "Transaksi"}
                      </span>
                      <input
                        value={it.name}
                        onChange={(e) => updateItem(idx, { name: e.target.value })}
                        aria-label="Nama item"
                        className="mt-1 w-full bg-transparent font-medium outline-none focus:underline"
                      />
                    </div>
                    <span className="angka shrink-0 font-bold">{rupiah(it.amount)}</span>
                    <button
                      type="button"
                      onClick={() => hapusItem(idx)}
                      aria-label={`Hapus ${it.name}`}
                      className="rounded-full px-1.5 py-0.5 text-zinc-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {it.jenis === "TRANSAKSI" ? (
                      <select
                        value={it.categoryId}
                        onChange={(e) => updateItem(idx, { categoryId: e.target.value, goalId: "" })}
                        className="rounded-lg border border-zinc-300 bg-white px-2 py-1.5 dark:border-zinc-700 dark:bg-zinc-900"
                      >
                        {kategori.map((k) => (
                          <option key={k.id} value={k.id}>
                            {k.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <select
                        value={it.period}
                        onChange={(e) => updateItem(idx, { period: e.target.value as "MONTHLY" | "WEEKLY" })}
                        className="rounded-lg border border-zinc-300 bg-white px-2 py-1.5 dark:border-zinc-700 dark:bg-zinc-900"
                      >
                        <option value="MONTHLY">Bulanan</option>
                        <option value="WEEKLY">Mingguan</option>
                      </select>
                    )}

                    <input
                      type="date"
                      value={it.date}
                      onChange={(e) => updateItem(idx, { date: e.target.value })}
                      className="rounded-lg border border-zinc-300 bg-white px-2 py-1.5 dark:border-zinc-700 dark:bg-zinc-900"
                    />
                  </div>

                  {isSaving && target.length > 0 && (
                    <select
                      value={it.goalId}
                      onChange={(e) => updateItem(idx, { goalId: e.target.value })}
                      className="w-full rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-900"
                    >
                      <option value="">Tanpa target tabungan</option>
                      {target.map((g) => (
                        <option key={g.id} value={g.id}>
                          Target: {g.name}
                        </option>
                      ))}
                    </select>
                  )}
                </li>
              );
            })}
          </ul>

          <button
            type="button"
            disabled={simpan}
            onClick={handleSimpanSemua}
            className="w-full rounded-xl bg-teal-600 py-3 font-semibold text-white transition hover:bg-teal-700 disabled:opacity-60"
          >
            {simpan ? "Menyimpan..." : `Simpan Semua (${items.length})`}
          </button>
        </div>
      )}
    </div>
  );
}
