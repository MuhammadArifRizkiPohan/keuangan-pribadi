"use client";
// Input nominal yang otomatis berformat titik ribuan saat diketik: 25000 -> 25.000.
// Tetap "uncontrolled" (tanpa state) supaya form.reset() dan defaultValue bekerja normal.
// Server tetap membuang karakter non-angka, jadi format ini murni untuk kenyamanan pengguna.
import { kelasInput } from "@/components/ui";

const format = (s: string) => {
  const angka = s.replace(/\D/g, "").slice(0, 10);
  return angka ? Number(angka).toLocaleString("id-ID") : "";
};

type Props = Omit<React.ComponentProps<"input">, "defaultValue" | "type" | "className"> & {
  defaultValue?: number;
};

export function InputRupiah({ defaultValue, ...props }: Props) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-zinc-500">Rp</span>
      <input
        {...props}
        inputMode="numeric"
        autoComplete="off"
        defaultValue={defaultValue ? format(String(defaultValue)) : undefined}
        onInput={(e) => {
          e.currentTarget.value = format(e.currentTarget.value);
        }}
        className={`${kelasInput} angka pl-10`}
      />
    </div>
  );
}
