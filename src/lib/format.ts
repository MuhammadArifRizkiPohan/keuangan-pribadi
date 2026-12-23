// Format tampilan: Rupiah dan tanggal berbahasa Indonesia.
const fmtRupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

export const rupiah = (n: number) => fmtRupiah.format(n);

// Versi singkat untuk sumbu chart: 1.500.000 -> "1,5jt"
export function rupiahSingkat(n: number) {
  if (n >= 1_000_000) return `${+(n / 1_000_000).toFixed(1)}jt`.replace(".", ",");
  if (n >= 1_000) return `${Math.round(n / 1_000)}rb`;
  return String(n);
}
