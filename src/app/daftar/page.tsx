import { Suspense } from "react";
import { redirect } from "next/navigation";
import { daftar } from "@/app/actions/auth";
import FormAuth from "@/components/form-auth";
import { getUser } from "@/lib/session";

export const metadata = { title: "Daftar | Keuangan Pribadi" };

export default function HalamanDaftar() {
  return (
    <Suspense fallback={<main className="flex-1" />}>
      <Isi />
    </Suspense>
  );
}

async function Isi() {
  if (await getUser()) redirect("/dashboard");
  return <FormAuth mode="daftar" action={daftar} />;
}
