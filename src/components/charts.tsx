"use client";
// Recharts butuh browser (mengukur ukuran layar), jadi harus Client Component.
// Datanya tetap dihitung di server lalu dikirim sebagai props.
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { rupiah, rupiahSingkat } from "@/lib/format";

type Kat = { nama: string; warna: string; total: number };
type Tren = { label: string; pengeluaran: number; tabungan: number };

const KOSONG = "Belum ada data di periode ini.";

export function ChartKategori({ data }: { data: Kat[] }) {
  if (data.length === 0) return <p className="py-10 text-center text-sm text-zinc-500">{KOSONG}</p>;
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="total" nameKey="nama" innerRadius="55%" outerRadius="85%" paddingAngle={2}>
            {data.map((d) => (
              <Cell key={d.nama} fill={d.warna} />
            ))}
          </Pie>
          <Tooltip formatter={(v) => rupiah(Number(v))} />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ChartTren({ data }: { data: Tren[] }) {
  if (data.every((d) => d.pengeluaran === 0 && d.tabungan === 0))
    return <p className="py-10 text-center text-sm text-zinc-500">{KOSONG}</p>;
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ left: -10, right: 4 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.3} />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
          <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => rupiahSingkat(Number(v))} />
          <Tooltip formatter={(v) => rupiah(Number(v))} />
          <Legend />
          <Bar dataKey="pengeluaran" name="Pengeluaran" stackId="a" fill="#ef4444" />
          <Bar dataKey="tabungan" name="Tabungan" stackId="a" fill="#22c55e" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
