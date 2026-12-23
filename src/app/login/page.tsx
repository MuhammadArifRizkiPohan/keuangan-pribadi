import { Suspense } from "react";
import { redirect } from "next/navigation";
import { masuk } from "@/app/actions/auth";
import FormAuth from "@/components/form-auth";
import { getUser } from "@/lib/session";

export const metadata = { title: "Masuk | Keuangan Pribadi" };

// Cache Components: bagian yang membaca cookie (data per-request) harus dibungkus
// <Suspense>. Kerangka halaman langsung tampil, bagian dinamis menyusul (streaming).
export default function HalamanLogin() {
  return (
    <Suspense fallback={<main className="flex-1" />}>
      <Isi />
    </Suspense>
  );
}

async function Isi() {
  if (await getUser()) redirect("/dashboard");
  return <FormAuth mode="masuk" action={masuk} />;
}
