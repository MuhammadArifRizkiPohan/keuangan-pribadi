"use client";
// Form tambah DAN ubah data. Kalau prop `awal` diisi -> mode edit (terisi data lama + id tersembunyi).
// useActionState memberi: state (hasil action), formAction, pending.
import { useActionState, useEffect, useRef } from "react";
import { simpanKategori, simpanPemasukan, simpanTarget, simpanTransaksi, type StateData } from "@/app/actions/data";
import { InputRupiah } from "@/components/input-rupiah";
import { kelasInput as input } from "@/components/ui";

type Aksi = (prev: StateData, fd: FormData) => Promise<StateData>;


function useForm(aksi: Aksi, edit: boolean) {
  const [state, action, pending] = useActionState(aksi, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state?.ok) return;
    if (edit) {
      // Mode edit: tutup panel <details> pembungkusnya setelah berhasil disimpan
      ref.current?.closest("details")?.removeAttribute("open");
    } else {
      ref.current?.reset(); // Mode tambah: kosongkan form agar siap diisi lagi
      window.dispatchEvent(new Event("tutup-sheet")); // dan tutup bottom sheet "Catat baru"
    }
  }, [state?.ok, edit]);
  return { state, action, pending, ref };
}

function Medan({ label, error, children }: { label: string; error?: string[]; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {error && <span className="block text-sm text-red-600">{error[0]}</span>}
    </label>
  );
}

function Bawah({ pending, teks, pesan }: { pending: boolean; teks: string; pesan?: string }) {
  return (
    <>
      {pesan && (
        <p role="alert" className="rounded-lg bg-red-50 p-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {pesan}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-emerald-600 py-3 font-semibold text-white transition hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-60"
      >
        {pending ? "Menyimpan..." : teks}
      </button>
    </>
  );
}

// ---------- Pemasukan ----------
export type AwalPemasukan = { id: string; name: string; amount: number; period: "MONTHLY" | "WEEKLY"; date: string };

export function FormPemasukan({ hariIni, awal }: { hariIni: string; awal?: AwalPemasukan }) {
  const { state, action, pending, ref } = useForm(simpanPemasukan, !!awal);
  const e = state?.errors;
  return (
    <form ref={ref} action={action} className="space-y-3">
      {awal && <input type="hidden" name="id" value={awal.id} />}
      <Medan label="Nama pemasukan" error={e?.name}>
        <input name="name" defaultValue={awal?.name} placeholder="Gaji / uang saku" className={input} />
      </Medan>
      <Medan label="Nominal (Rp)" error={e?.amount}>
        <InputRupiah name="amount" defaultValue={awal?.amount} placeholder="2.000.000" />
      </Medan>
      <div className="grid grid-cols-2 gap-3">
        <Medan label="Periode" error={e?.period}>
          <select name="period" defaultValue={awal?.period ?? "MONTHLY"} className={input}>
            <option value="MONTHLY">Bulanan</option>
            <option value="WEEKLY">Mingguan</option>
          </select>
        </Medan>
        <Medan label="Tanggal" error={e?.date}>
          <input type="date" name="date" defaultValue={awal?.date ?? hariIni} className={input} />
        </Medan>
      </div>
      <Bawah pending={pending} pesan={state?.pesan} teks={awal ? "Simpan Perubahan" : "Simpan Pemasukan"} />
    </form>
  );
}

// ---------- Transaksi ----------
type Opsi = { id: string; name: string; type: "EXPENSE" | "SAVING" };
export type AwalTransaksi = { id: string; name: string; amount: number; date: string; categoryId: string; goalId: string | null };

export function FormTransaksi({
  hariIni,
  kategori,
  target,
  awal,
}: {
  hariIni: string;
  kategori: Opsi[];
  target: { id: string; name: string }[];
  awal?: AwalTransaksi;
}) {
  const { state, action, pending, ref } = useForm(simpanTransaksi, !!awal);
  const e = state?.errors;
  return (
    <form ref={ref} action={action} className="space-y-3">
      {awal && <input type="hidden" name="id" value={awal.id} />}
      <Medan label="Untuk apa?" error={e?.name}>
        <input name="name" defaultValue={awal?.name} placeholder="Nasi goreng" className={input} />
      </Medan>
      <Medan label="Nominal (Rp)" error={e?.amount}>
        <InputRupiah name="amount" defaultValue={awal?.amount} placeholder="18.000" />
      </Medan>
      <div className="grid grid-cols-2 gap-3">
        <Medan label="Kategori" error={e?.categoryId}>
          <select name="categoryId" defaultValue={awal?.categoryId ?? ""} className={input}>
            <option value="" disabled>
              Pilih...
            </option>
            {kategori.map((k) => (
              <option key={k.id} value={k.id}>
                {k.name}
              </option>
            ))}
          </select>
        </Medan>
        <Medan label="Tanggal" error={e?.date}>
          <input type="date" name="date" defaultValue={awal?.date ?? hariIni} className={input} />
        </Medan>
      </div>
      {target.length > 0 && (
        <Medan label="Target tabungan (khusus kategori Tabungan)" error={e?.goalId}>
          <select name="goalId" defaultValue={awal?.goalId ?? ""} className={input}>
            <option value="">Tanpa target</option>
            {target.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </Medan>
      )}
      <Bawah pending={pending} pesan={state?.pesan} teks={awal ? "Simpan Perubahan" : "Simpan Transaksi"} />
    </form>
  );
}

// ---------- Target ----------
export type AwalTarget = { id: string; name: string; targetAmount: number };

export function FormTarget({ awal }: { awal?: AwalTarget }) {
  const { state, action, pending, ref } = useForm(simpanTarget, !!awal);
  const e = state?.errors;
  return (
    <form ref={ref} action={action} className="space-y-3">
      {awal && <input type="hidden" name="id" value={awal.id} />}
      <Medan label="Nama target" error={e?.name}>
        <input name="name" defaultValue={awal?.name} placeholder="Laptop baru" className={input} />
      </Medan>
      <Medan label="Nominal target (Rp)" error={e?.targetAmount}>
        <InputRupiah name="targetAmount" defaultValue={awal?.targetAmount} placeholder="5.000.000" />
      </Medan>
      <Bawah pending={pending} pesan={state?.pesan} teks={awal ? "Simpan Perubahan" : "Buat Target"} />
    </form>
  );
}

// ---------- Kategori ----------
export type AwalKategori = { id: string; name: string; color: string };

export function FormKategori({ awal }: { awal?: AwalKategori }) {
  const { state, action, pending, ref } = useForm(simpanKategori, !!awal);
  const e = state?.errors;
  return (
    <form ref={ref} action={action} className="space-y-3">
      {awal && <input type="hidden" name="id" value={awal.id} />}
      <div className="grid grid-cols-[1fr_auto] gap-3">
        <Medan label="Nama kategori" error={e?.name}>
          <input name="name" defaultValue={awal?.name} placeholder="Kesehatan" className={input} />
        </Medan>
        <Medan label="Warna" error={e?.color}>
          <input type="color" name="color" defaultValue={awal?.color ?? "#6366f1"} className="h-[42px] w-14 rounded-lg" />
        </Medan>
      </div>
      <Bawah pending={pending} pesan={state?.pesan} teks={awal ? "Simpan Perubahan" : "Tambah Kategori"} />
    </form>
  );
}
