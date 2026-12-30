"use client";
// Tombol + mengambang yang membuka "bottom sheet" (di HP muncul dari bawah, di desktop di tengah).
// Memakai state React + overlay fixed agar konsisten di semua browser HP dan desktop.
import { useEffect, useState } from "react";

type Tab = { id: string; label: string; konten: React.ReactNode };

export default function CatatSheet({ tabs }: { tabs: Tab[] }) {
  const [buka, setBuka] = useState(false);
  const [aktif, setAktif] = useState(tabs[0].id);

  useEffect(() => {
    const tutup = () => setBuka(false);
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setBuka(false);
    };
    window.addEventListener("tutup-sheet", tutup);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("tutup-sheet", tutup);
      window.removeEventListener("keydown", esc);
    };
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setBuka(true)}
        aria-label="Catat baru"
        className="fixed bottom-5 right-5 z-30 flex size-14 items-center justify-center rounded-full bg-emerald-600 text-3xl font-light text-white shadow-lg shadow-emerald-600/30 transition hover:scale-105 hover:bg-emerald-700 active:scale-95"
      >
        +
      </button>

      {buka && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Catat baru"
          onClick={(e) => {
            if (e.target === e.currentTarget) setBuka(false);
          }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
        >
          <div className="max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-white text-zinc-900 shadow-2xl sm:max-w-lg sm:rounded-3xl dark:bg-zinc-900 dark:text-zinc-100">
            <div className="sticky top-0 z-10 border-b border-zinc-200 bg-white/95 px-4 pb-3 pt-4 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/95">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-bold">Catat baru</h2>
                <button
                  type="button"
                  onClick={() => setBuka(false)}
                  aria-label="Tutup"
                  className="rounded-full px-2 py-1 text-xl text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  ✕
                </button>
              </div>
              <div role="tablist" className="grid grid-cols-5 gap-1 rounded-xl bg-zinc-100 p-1 text-[11px] font-medium sm:text-sm dark:bg-zinc-800">
                {tabs.map((t) => (
                  <button
                    key={t.id}
                    role="tab"
                    type="button"
                    aria-selected={aktif === t.id}
                    onClick={() => setAktif(t.id)}
                    className={`rounded-lg px-1 py-2 transition ${
                      aktif === t.id ? "bg-white text-emerald-700 shadow-sm dark:bg-zinc-950 dark:text-emerald-400" : "text-zinc-500"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 pb-6">
              {/* Semua tab tetap dirender, yang tidak aktif disembunyikan: isian form tidak hilang saat pindah tab */}
              {tabs.map((t) => (
                <div key={t.id} role="tabpanel" hidden={aktif !== t.id}>
                  {t.konten}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
