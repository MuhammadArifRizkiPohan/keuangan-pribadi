"use client";
// Fitur B: Kartu Evaluasi Keuangan AI (dipicu saat user klik tombol, agar hemat kuota).
import { useState, useTransition } from "react";
import { analisisKeuangan } from "@/app/actions/ai";
import { kelasKartu as kartu } from "@/components/ui";

export default function InsightAI({ tampilan, tanggal }: { tampilan: string; tanggal?: string }) {
  const [hasil, setHasil] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [kuota, setKuota] = useState<number | null>(null);
  const [pending, start] = useTransition();

  function jalankan() {
    setError(null);
    start(async () => {
      const res = await analisisKeuangan(tampilan, tanggal);
      if (res.error) {
        setError(res.error);
        return;
      }
      setHasil(res.teks ?? null);
      if (typeof res.sisaKuota === "number") setKuota(res.sisaKuota);
    });
  }

  return (
    <section className={kartu}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 font-semibold">
            <span aria-hidden>✨</span>
            Evaluasi AI
          </h2>
          <p className="text-xs text-zinc-500">Ringkasan & saran singkat berdasarkan periode ini</p>
        </div>
        <button
          type="button"
          onClick={jalankan}
          disabled={pending}
          className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60 sm:text-sm"
        >
          {pending ? "Menganalisis..." : hasil ? "Analisis Ulang" : "Analisis Periode Ini"}
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      )}

      {hasil && (
        <div className="mt-3 space-y-1.5 rounded-2xl bg-zinc-50 p-3.5 text-sm leading-relaxed whitespace-pre-line dark:bg-zinc-950">
          {hasil}
          {kuota !== null && <p className="pt-1 text-xs text-zinc-500">Sisa kuota AI hari ini: {kuota}x</p>}
        </div>
      )}
    </section>
  );
}
