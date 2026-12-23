// Skema validasi Zod. Validasi HARUS di server, karena data dari browser tidak bisa dipercaya.
import * as z from "zod";

export const SkemaDaftar = z.object({
  name: z.string().trim().min(2, { error: "Nama minimal 2 karakter." }).max(50),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, { error: "Username minimal 3 karakter." })
    .max(20, { error: "Username maksimal 20 karakter." })
    .regex(/^[a-z0-9_]+$/, { error: "Username hanya huruf kecil, angka, dan _." }),
  password: z
    .string()
    .min(8, { error: "Password minimal 8 karakter." })
    .regex(/[a-zA-Z]/, { error: "Password harus mengandung huruf." })
    .regex(/[0-9]/, { error: "Password harus mengandung angka." }),
});

export const SkemaMasuk = z.object({
  username: z.string().trim().toLowerCase().min(1, { error: "Username wajib diisi." }),
  password: z.string().min(1, { error: "Password wajib diisi." }),
});
