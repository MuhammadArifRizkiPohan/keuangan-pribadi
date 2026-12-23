"use client";
// "use client" diperlukan karena kita memakai hook React (useActionState)
// untuk menampilkan error dan status "memproses" tanpa reload halaman.
import { useActionState } from "react";
import Link from "next/link";
import type { StateForm } from "@/app/actions/auth";
import { kelasInput as input } from "@/components/ui";

type Props = {
  mode: "masuk" | "daftar";
  action: (prev: StateForm, formData: FormData) => Promise<StateForm>;
};

export default function FormAuth({ mode, action }: Props) {
  // state = hasil terakhir dari action, pending = true selagi server bekerja
  const [state, formAction, pending] = useActionState(action, undefined);
  const daftar = mode === "daftar";

  return (
    <main className="flex flex-1 items-center justify-center bg-gradient-to-br from-emerald-50 via-background to-teal-50 p-4 dark:from-emerald-950/40 dark:via-background dark:to-teal-950/30">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-2xl shadow-lg shadow-emerald-600/30">
            💰
          </div>
          <h1 className="text-2xl font-bold tracking-tight">{daftar ? "Buat akun baru" : "Selamat datang"}</h1>
          <p className="mt-1 text-sm text-zinc-500">
            {daftar ? "Mulai catat pemasukan, pengeluaran, dan tabunganmu." : "Masuk untuk melihat keuanganmu."}
          </p>
        </div>

        <form
          action={formAction}
          className="space-y-4 rounded-3xl border border-zinc-200/80 bg-white p-6 shadow-xl shadow-zinc-900/5 dark:border-zinc-800 dark:bg-zinc-900"
        >
          {state?.pesan && (
            <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
              {state.pesan}
            </p>
          )}

          {daftar && (
            <div className="space-y-1">
              <label htmlFor="name" className="text-sm font-medium">Nama</label>
              <input id="name" name="name" defaultValue={state?.name} autoComplete="name" className={input} />
              {state?.errors?.name && <p className="text-sm text-red-600">{state.errors.name[0]}</p>}
            </div>
          )}

          <div className="space-y-1">
            <label htmlFor="username" className="text-sm font-medium">Username</label>
            <input
              id="username"
              name="username"
              defaultValue={state?.username}
              autoComplete="username"
              autoCapitalize="none"
              className={input}
            />
            {state?.errors?.username && <p className="text-sm text-red-600">{state.errors.username[0]}</p>}
          </div>

          <div className="space-y-1">
            <label htmlFor="password" className="text-sm font-medium">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete={daftar ? "new-password" : "current-password"}
              className={input}
            />
            {daftar && !state?.errors?.password && <p className="text-xs text-zinc-500">Minimal 8 karakter, ada huruf dan angka.</p>}
            {state?.errors?.password && (
              <ul className="list-disc pl-5 text-sm text-red-600">
                {state.errors.password.map((e) => <li key={e}>{e}</li>)}
              </ul>
            )}
          </div>

          <button
            type="submit"
            disabled={pending}
            className="w-full rounded-xl bg-emerald-600 py-3 font-semibold text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-60"
          >
            {pending ? "Memproses..." : daftar ? "Daftar" : "Masuk"}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-zinc-500">
          {daftar ? "Sudah punya akun? " : "Belum punya akun? "}
          <Link href={daftar ? "/login" : "/daftar"} className="font-semibold text-emerald-600 hover:underline">
            {daftar ? "Masuk" : "Daftar"}
          </Link>
        </p>
      </div>
    </main>
  );
}
