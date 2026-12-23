// Utilitas tanggal & periode (bulan / minggu) dalam zona waktu WIB (UTC+7).
//
// Konsep: komputer server bisa berada di zona waktu apa saja, jadi kita hitung
// sendiri. Trik: geser waktu +7 jam ("waktu bayangan"), lalu baca dengan getter UTC.
// Hasilnya sama dengan membaca jam dinding WIB.
const WIB = 7 * 60 * 60 * 1000;
const HARI = 24 * 60 * 60 * 1000;

export type Tampilan = "bulan" | "minggu";

const kunci = (geser: number) => new Date(geser).toISOString().slice(0, 10); // "2026-12-23"
const keGeser = (d: Date) => d.getTime() + WIB;
const dariGeser = (ms: number) => new Date(ms - WIB);

export function hariIni() {
  return kunci(Date.now() + WIB);
}

// "2026-12-23" (dari <input type="date">) -> Date tengah malam WIB
export function dariInput(s: string) {
  const [y, m, d] = s.split("-").map(Number);
  return dariGeser(Date.UTC(y, m - 1, d));
}

// Date dari database -> "2026-12-23" (WIB), untuk dikelompokkan per hari
export const keKunciHari = (d: Date) => kunci(keGeser(d));

const fmt = (ms: number, opsi: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("id-ID", { timeZone: "UTC", ...opsi }).format(new Date(ms));

export const tanggalPendek = (d: Date) =>
  fmt(keGeser(d), { day: "numeric", month: "short", year: "numeric" });

export type Periode = {
  tampilan: Tampilan;
  start: Date; // inklusif
  end: Date; // eksklusif
  label: string;
  hari: { kunci: string; label: string }[]; // sumbu X chart tren
  sebelumnya: string; // query string tombol "<"
  berikutnya: string; // query string tombol ">"
  adalahSekarang: boolean;
};

export function hitungPeriode(tampilanMentah?: string, tMentah?: string): Periode {
  const tampilan: Tampilan = tampilanMentah === "minggu" ? "minggu" : "bulan";
  const valid = tMentah && /^\d{4}-\d{2}-\d{2}$/.test(tMentah) ? tMentah : hariIni();
  const [y, m, d] = valid.split("-").map(Number);
  const jangkar = Date.UTC(y, m - 1, d);

  let s: number, e: number, label: string, sebelum: number, sesudah: number;

  if (tampilan === "bulan") {
    s = Date.UTC(y, m - 1, 1);
    e = Date.UTC(y, m, 1);
    sebelum = Date.UTC(y, m - 2, 1);
    sesudah = Date.UTC(y, m, 1);
    label = fmt(s, { month: "long", year: "numeric" });
  } else {
    const dow = (new Date(jangkar).getUTCDay() + 6) % 7; // Senin = 0
    s = jangkar - dow * HARI;
    e = s + 7 * HARI;
    sebelum = s - 7 * HARI;
    sesudah = s + 7 * HARI;
    label = `${fmt(s, { day: "numeric", month: "short" })} – ${fmt(e - HARI, { day: "numeric", month: "short", year: "numeric" })}`;
  }

  const hari: Periode["hari"] = [];
  for (let t = s; t < e; t += HARI) {
    hari.push({
      kunci: kunci(t),
      label: tampilan === "bulan" ? String(new Date(t).getUTCDate()) : fmt(t, { weekday: "short" }),
    });
  }

  const sekarang = Date.now() + WIB;
  return {
    tampilan,
    start: dariGeser(s),
    end: dariGeser(e),
    label,
    hari,
    sebelumnya: `?v=${tampilan}&t=${kunci(sebelum)}`,
    berikutnya: `?v=${tampilan}&t=${kunci(sesudah)}`,
    adalahSekarang: sekarang >= s && sekarang < e,
  };
}
