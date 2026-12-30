import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { keluar } from "@/app/actions/auth";
import { hapusKategori, hapusPemasukan, hapusTarget, hapusTransaksi } from "@/app/actions/data";
import CatatCepat from "@/components/catat-cepat";
import CatatSheet from "@/components/catat-sheet";
import { ChartKategori, ChartTren } from "@/components/charts";
import { FormKategori, FormPemasukan, FormTarget, FormTransaksi } from "@/components/forms";
import InsightAI from "@/components/insight-ai";
import { kelasKartu as kartu } from "@/components/ui";
import { ambilDashboard } from "@/lib/data";
import { rupiah } from "@/lib/format";
import { hariIni, hitungPeriode, keKunciHari, tanggalPendek } from "@/lib/periode";
import { getUser } from "@/lib/session";

export const metadata = { title: "Dashboard | Keuangan Pribadi" };

// Halaman = kerangka statis. Bagian yang membaca cookie/searchParams/DB ada di <Isi>
// dan dialirkan (stream) lewat Suspense. Selama menunggu, tampil skeleton.
export default function Dashboard(props: PageProps<"/dashboard">) {
  return (
    <Suspense fallback={<Skeleton />}>
      <Isi searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Isi({ searchParams }: { searchParams: PageProps<"/dashboard">["searchParams"] }) {
  const user = await getUser();
  if (!user) redirect("/login");

  const sp = await searchParams;
  const v = typeof sp.v === "string" ? sp.v : undefined;
  const t = typeof sp.t === "string" ? sp.t : undefined;
  const periode = hitungPeriode(v, t);
  const d = await ambilDashboard(user.id, periode);
  const { ringkasan: r } = d;
  const tanggalHariIni = hariIni();

  const opsiKategori = d.kategori.map((k) => ({ id: k.id, name: k.name, type: k.type }));
  const opsiTarget = d.target.map((g) => ({ id: g.id, name: g.name }));

  const persen = r.persenTerpakai;
  const warnaBar = persen === null ? "bg-white/60" : persen >= 100 ? "bg-red-300" : persen >= 80 ? "bg-amber-300" : "bg-white";

  return (
    <>
      {/* Header menempel di atas saat scroll */}
      <header className="sticky top-0 z-20 border-b border-zinc-200/80 bg-background/80 backdrop-blur dark:border-zinc-800">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-lg shadow-sm">💰</span>
            <div className="leading-tight">
              <p className="text-xs text-zinc-500">Halo,</p>
              <p className="text-sm font-semibold">{user.name}</p>
            </div>
          </div>
          <form action={keluar}>
            <button className="rounded-xl border border-zinc-300 px-3 py-1.5 text-sm transition hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">
              Keluar
            </button>
          </form>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-4 p-4 pb-28">
        {/* Pemilih periode */}
        <section className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-zinc-200/70 p-1 text-sm dark:bg-zinc-800">
            {(["bulan", "minggu"] as const).map((m) => (
              <Link
                key={m}
                href={`?v=${m}`}
                className={`rounded-lg px-3.5 py-1.5 font-medium transition ${
                  periode.tampilan === m ? "bg-white text-emerald-700 shadow-sm dark:bg-zinc-950 dark:text-emerald-400" : "text-zinc-500"
                }`}
              >
                {m === "bulan" ? "Bulanan" : "Mingguan"}
              </Link>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <Link href={periode.sebelumnya} aria-label="Periode sebelumnya" className="flex size-9 items-center justify-center rounded-xl border border-zinc-300 bg-white text-lg transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800">‹</Link>
            <span className="min-w-36 text-center text-sm font-semibold">{periode.label}</span>
            <Link href={periode.berikutnya} aria-label="Periode berikutnya" className="flex size-9 items-center justify-center rounded-xl border border-zinc-300 bg-white text-lg transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800">›</Link>
          </div>
        </section>

        {/* Kartu utama: sisa uang */}
        <section className="rounded-3xl bg-gradient-to-br from-emerald-600 to-teal-700 p-5 text-white shadow-lg shadow-emerald-700/20">
          <p className="text-sm text-emerald-100">Sisa uang</p>
          <p className="angka mt-1 text-4xl font-bold tracking-tight">{rupiah(r.sisa)}</p>
          {r.saldoAwal !== 0 && (
            <p className="angka mt-1 text-xs text-emerald-100">
              {r.saldoAwal > 0 ? `Termasuk sisa periode lalu: ${rupiah(r.saldoAwal)}` : `Defisit periode lalu: ${rupiah(r.saldoAwal)}`}
            </p>
          )}
          <div className="mt-5">
            <div className="mb-1.5 flex justify-between text-xs text-emerald-100">
              <span>Uang terpakai</span>
              <span className="font-semibold text-white">{persen === null ? "–" : `${persen}%`}</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-white/25">
              <div className={`h-full rounded-full transition-all ${warnaBar}`} style={{ width: `${Math.min(persen ?? 0, 100)}%` }} />
            </div>
            <p className="mt-2 min-h-4 text-xs text-emerald-50">
              {persen === null && r.totalPengeluaran + r.totalTabungan > 0 && "Belum ada dana tersedia di periode ini. Catat pemasukan dulu."}
              {persen !== null && persen >= 100 && "⚠️ Pengeluaran melebihi dana tersedia!"}
              {persen !== null && persen >= 80 && persen < 100 && "Hati-hati, uang hampir habis."}
            </p>
          </div>
        </section>

        {/* Tiga angka pendukung */}
        <section className="grid grid-cols-3 gap-2 sm:gap-3">
          <Mini ikon="↓" label="Pemasukan" nilai={r.totalPemasukan} warna="text-emerald-600 bg-emerald-100 dark:bg-emerald-950" />
          <Mini ikon="↑" label="Pengeluaran" nilai={r.totalPengeluaran} warna="text-red-600 bg-red-100 dark:bg-red-950" />
          <Mini ikon="🐷" label="Ditabung" nilai={r.totalTabungan} warna="text-sky-600 bg-sky-100 dark:bg-sky-950" />
        </section>

        {/* Evaluasi AI */}
        <InsightAI key={`${periode.tampilan}-${t ?? ""}`} tampilan={periode.tampilan} tanggal={t} />

        {/* Chart */}
        <section className="grid gap-3 md:grid-cols-2">
          <div className={kartu}>
            <Judul ikon="🥧" teks="Per kategori" />
            <ChartKategori data={d.dataKategori} />
          </div>
          <div className={kartu}>
            <Judul ikon="📊" teks={`Tren ${periode.tampilan === "bulan" ? "harian" : "minggu ini"}`} />
            <ChartTren data={d.dataTren} />
          </div>
        </section>

        {/* Target tabungan */}
        <section className={kartu}>
          <Judul ikon="🎯" teks="Target tabungan" />
          {d.target.length === 0 && <Kosong ikon="🎯" teks="Belum ada target." petunjuk="Tekan + lalu pilih tab Target." />}
          <ul className="space-y-4">
            {d.target.map((g) => {
              const p = Math.min(Math.round((g.terkumpul / g.targetAmount) * 100), 100);
              return (
                <li key={g.id}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{g.name}</span>
                    <form action={hapusTarget}>
                      <input type="hidden" name="id" value={g.id} />
                      <button className="text-xs text-red-600 hover:underline">Hapus</button>
                    </form>
                  </div>
                  <div className="my-1.5 h-2.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                    <div className={`h-full rounded-full ${p >= 100 ? "bg-sky-500" : "bg-emerald-500"}`} style={{ width: `${p}%` }} />
                  </div>
                  <p className="angka text-xs text-zinc-500">
                    {rupiah(g.terkumpul)} dari {rupiah(g.targetAmount)} ({p}%){p >= 100 && " 🎉 Tercapai!"}
                  </p>
                  <Ubah>
                    <FormTarget awal={{ id: g.id, name: g.name, targetAmount: g.targetAmount }} />
                  </Ubah>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Daftar transaksi */}
        <section className={kartu}>
          <Judul ikon="🧾" teks={`Transaksi (${d.transaksi.length})`} />
          {d.transaksi.length === 0 && <Kosong ikon="🧾" teks="Belum ada transaksi di periode ini." petunjuk="Tekan + untuk mencatat." />}
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {d.transaksi.map((tx) => (
              <li key={tx.id} className="py-3">
                <div className="flex items-center gap-3">
                  <Lencana nama={tx.category.name} warna={tx.category.color} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{tx.name}</p>
                    <p className="truncate text-xs text-zinc-500">
                      {tx.category.name}
                      {tx.goal ? ` → ${tx.goal.name}` : ""} · {tanggalPendek(tx.date)}
                    </p>
                  </div>
                  <span className={`angka text-sm font-semibold ${tx.category.type === "SAVING" ? "text-sky-600" : ""}`}>
                    {tx.category.type === "SAVING" ? "" : "−"}{rupiah(tx.amount)}
                  </span>
                  <form action={hapusTransaksi}>
                    <input type="hidden" name="id" value={tx.id} />
                    <button aria-label={`Hapus ${tx.name}`} className="rounded-full px-1.5 py-0.5 text-zinc-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950">✕</button>
                  </form>
                </div>
                <Ubah>
                  <FormTransaksi
                    hariIni={tanggalHariIni}
                    kategori={opsiKategori}
                    target={opsiTarget}
                    awal={{ id: tx.id, name: tx.name, amount: tx.amount, date: keKunciHari(tx.date), categoryId: tx.categoryId, goalId: tx.goalId }}
                  />
                </Ubah>
              </li>
            ))}
          </ul>
        </section>

        {/* Daftar pemasukan */}
        <section className={kartu}>
          <Judul ikon="💵" teks={`Pemasukan (${d.pemasukan.length})`} />
          {d.pemasukan.length === 0 && <Kosong ikon="💵" teks="Belum ada pemasukan di periode ini." petunjuk="Tekan + lalu pilih tab Pemasukan." />}
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {d.pemasukan.map((i) => (
              <li key={i.id} className="py-3">
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{i.name}</p>
                    <p className="text-xs text-zinc-500">
                      {i.period === "MONTHLY" ? "Bulanan" : "Mingguan"} · {tanggalPendek(i.date)}
                    </p>
                  </div>
                  <span className="angka text-sm font-semibold text-emerald-600">+{rupiah(i.amount)}</span>
                  <form action={hapusPemasukan}>
                    <input type="hidden" name="id" value={i.id} />
                    <button aria-label={`Hapus ${i.name}`} className="rounded-full px-1.5 py-0.5 text-zinc-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950">✕</button>
                  </form>
                </div>
                <Ubah>
                  <FormPemasukan
                    hariIni={tanggalHariIni}
                    awal={{ id: i.id, name: i.name, amount: i.amount, period: i.period, date: keKunciHari(i.date) }}
                  />
                </Ubah>
              </li>
            ))}
          </ul>
        </section>

        {/* Kategori */}
        <section className={kartu}>
          <Judul ikon="🏷️" teks="Kategori" />
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {d.kategori.map((k) => (
              <li key={k.id} className="py-2.5">
                <div className="flex items-center gap-3">
                  <Lencana nama={k.name} warna={k.color} kecil />
                  <span className="flex-1 text-sm font-medium">
                    {k.name} {k.type === "SAVING" && <span className="text-xs font-normal text-sky-600">(tabungan)</span>}
                  </span>
                  <span className="text-xs text-zinc-500">{k._count.transactions} transaksi</span>
                  {k._count.transactions === 0 && (
                    <form action={hapusKategori}>
                      <input type="hidden" name="id" value={k.id} />
                      <button aria-label={`Hapus kategori ${k.name}`} className="rounded-full px-1.5 py-0.5 text-zinc-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950">✕</button>
                    </form>
                  )}
                </div>
                <Ubah>
                  <FormKategori awal={{ id: k.id, name: k.name, color: k.color }} />
                </Ubah>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-zinc-500">Kategori hanya bisa dihapus bila belum dipakai transaksi.</p>
        </section>
      </main>

      {/* Tombol + dan bottom sheet untuk mencatat data baru */}
      <CatatSheet
        tabs={[
          { id: "ai", label: "✨ AI", konten: <CatatCepat kategori={opsiKategori} target={opsiTarget} /> },
          { id: "transaksi", label: "Keluar", konten: <FormTransaksi hariIni={tanggalHariIni} kategori={opsiKategori} target={opsiTarget} /> },
          { id: "pemasukan", label: "Masuk", konten: <FormPemasukan hariIni={tanggalHariIni} /> },
          { id: "target", label: "Target", konten: <FormTarget /> },
          { id: "kategori", label: "Kategori", konten: <FormKategori /> },
        ]}
      />
    </>
  );
}

function Mini({ ikon, label, nilai, warna }: { ikon: string; label: string; nilai: number; warna: string }) {
  return (
    <div className={`${kartu} !p-2.5 sm:!p-3`}>
      <span className={`flex size-7 items-center justify-center rounded-lg text-sm font-bold ${warna}`}>{ikon}</span>
      <p className="mt-2 text-xs text-zinc-500">{label}</p>
      <p className="angka text-xs font-bold sm:text-base">{rupiah(nilai)}</p>
    </div>
  );
}

function Judul({ ikon, teks }: { ikon: string; teks: string }) {
  return (
    <h2 className="mb-3 flex items-center gap-2 font-semibold">
      <span aria-hidden>{ikon}</span>
      {teks}
    </h2>
  );
}

// Lingkaran berwarna dengan huruf pertama kategori. "22" di akhir kode warna = transparansi ~13%.
function Lencana({ nama, warna, kecil }: { nama: string; warna: string; kecil?: boolean }) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full font-bold ${kecil ? "size-7 text-xs" : "size-9 text-sm"}`}
      style={{ background: `${warna}22`, color: warna }}
      aria-hidden
    >
      {nama.charAt(0).toUpperCase()}
    </span>
  );
}

function Kosong({ ikon, teks, petunjuk }: { ikon: string; teks: string; petunjuk: string }) {
  return (
    <div className="py-6 text-center">
      <p className="text-3xl opacity-60">{ikon}</p>
      <p className="mt-1 text-sm font-medium text-zinc-600 dark:text-zinc-300">{teks}</p>
      <p className="text-xs text-zinc-500">{petunjuk}</p>
    </div>
  );
}

// Panel lipat "Ubah" untuk form edit. Form di dalamnya menutup panel sendiri setelah berhasil disimpan.
function Ubah({ children }: { children: React.ReactNode }) {
  return (
    <details className="mt-1">
      <summary className="cursor-pointer text-xs font-medium text-emerald-600 hover:underline">Ubah</summary>
      <div className="mt-2 rounded-2xl bg-zinc-50 p-3 dark:bg-zinc-950">{children}</div>
    </details>
  );
}

// Kerangka abu-abu berkedip saat data sedang dimuat.
function Skeleton() {
  const blok = "animate-pulse rounded-2xl bg-zinc-200 dark:bg-zinc-800";
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 space-y-4 p-4" aria-busy="true" aria-label="Memuat">
      <div className={`${blok} h-10 w-2/3`} />
      <div className={`${blok} h-40`} />
      <div className="grid grid-cols-3 gap-3">
        <div className={`${blok} h-24`} />
        <div className={`${blok} h-24`} />
        <div className={`${blok} h-24`} />
      </div>
      <div className={`${blok} h-64`} />
    </main>
  );
}
