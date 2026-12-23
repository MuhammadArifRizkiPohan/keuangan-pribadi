import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/session";

export default function Beranda() {
  return (
    <Suspense fallback={null}>
      <Arahkan />
    </Suspense>
  );
}

async function Arahkan() {
  redirect((await getUser()) ? "/dashboard" : "/login");
  return null; // tidak pernah tercapai (redirect melempar), tapi dibutuhkan TypeScript
}
