# Keuangan Pribadi: Dokumentasi

Aplikasi web untuk mencatat pemasukan, pengeluaran, dan tabungan pribadi. Mendukung banyak pengguna, tampilan ramah HP, mata uang Rupiah, dan bahasa Indonesia.

**Status saat ini:** Tahap 1 (setup), 2 (login), 3 (CRUD lengkap), 4 (dashboard dan chart), serta 5 (poles UI mobile-first) selesai. Tahap hosting/Docker dan LLM belum dikerjakan.

---

## 1. Teknologi

| Bagian | Teknologi | Fungsi |
|---|---|---|
| Framework | Next.js 16 (App Router) + React 19 | Frontend dan backend dalam satu project |
| Bahasa | TypeScript | Kode lebih aman karena ada pengecekan tipe |
| Tampilan | Tailwind CSS 4 | Styling cepat, mobile-first |
| Database | PostgreSQL 19 (lokal) | Penyimpanan data |
| ORM | Prisma 7.10.1 | Mengakses database lewat kode TypeScript |
| Validasi | Zod | Memeriksa input di server |
| Chart | Recharts 3 | Pie chart kategori dan bar chart tren |
| Password | bcryptjs | Hash password satu arah |

---

## 2. Struktur folder

```
keuangan-pribadi/
├── prisma/
│   ├── schema.prisma          # Definisi tabel database
│   └── migrations/            # Riwayat perubahan database
├── prisma.config.ts           # Konfigurasi Prisma (membaca DATABASE_URL)
├── .env                       # Rahasia (URL database), TIDAK ikut git
└── src/
    ├── app/
    │   ├── layout.tsx         # Kerangka semua halaman (lang="id")
    │   ├── page.tsx           # "/" mengarahkan ke /dashboard atau /login
    │   ├── login/page.tsx     # Halaman masuk
    │   ├── daftar/page.tsx    # Halaman daftar
    │   ├── dashboard/page.tsx # Dashboard lengkap (ringkasan, chart, target, daftar)
    │   └── actions/
    │       ├── auth.ts        # Server Action: daftar, masuk, keluar
    │       └── data.ts        # Server Action: tambah/ubah/hapus pemasukan, transaksi, target, kategori
    ├── components/
    │   ├── form-auth.tsx      # Form login dan daftar (Client Component)
    │   ├── forms.tsx          # Form tambah dan ubah (mode edit bila ada data awal)
    │   ├── charts.tsx         # Pie chart dan bar chart (Recharts)
    │   ├── catat-sheet.tsx    # Tombol + mengambang & bottom sheet <dialog>
    │   ├── input-rupiah.tsx   # Input nominal otomatis format titik ribuan
    │   └── ui.ts              # Kelas Tailwind bersama (input & kartu)
    ├── lib/
    │   ├── db.ts              # Koneksi database
    │   ├── session.ts         # Pengelolaan sesi login (cookie)
    │   ├── validation.ts      # Aturan validasi Zod (login/daftar)
    │   ├── data.ts            # Query dashboard (selalu filter userId)
    │   ├── periode.ts         # Hitung periode bulan/minggu (zona WIB)
    │   └── format.ts          # Format Rupiah
    └── generated/prisma/      # Hasil generate Prisma (otomatis)
```

---

## 3. Struktur database

| Tabel | Isi | Catatan |
|---|---|---|
| `User` | username, nama, hash password | `username` unik |
| `Session` | token sesi (hash), masa berlaku | Terhapus otomatis saat user dihapus |
| `Income` | nama, nominal, periode (mingguan/bulanan), tanggal | Pemasukan |
| `Category` | nama, tipe (`EXPENSE` atau `SAVING`), warna | Nama unik per user |
| `SavingGoal` | nama target, nominal target, tenggat | Target tabungan |
| `Transaction` | nama rinci, nominal, tanggal, kategori, target (opsional) | Pengeluaran dan sisihan tabungan |

Semua tabel data punya `userId`, jadi data tiap pengguna terpisah. Nominal disimpan sebagai `Int` (Rupiah utuh) agar tidak ada error pembulatan.

Rumus yang akan dipakai di dashboard:

```
Saldo awal (sisa periode lalu) = Semua pemasukan sebelum periode ini − Semua transaksi (pengeluaran & tabungan) sebelum periode ini
Sisa uang = Saldo awal + Pemasukan periode ini − Pengeluaran periode ini − Tabungan periode ini
```

Kategori bawaan untuk akun baru: Makan, Bensin, Jajan, Kuota, Belanja Online, Langganan, Hiburan, Member Gym, dan Tabungan (tipe `SAVING`).

---

## 4. Cara menjalankan

Prasyarat: Node.js, npm, dan service PostgreSQL yang berjalan.

```powershell
cd "C:\Users\ASUS Vivobook\.gemini\antigravity\scratch\keuangan-pribadi"
npm run dev
```

Buka http://localhost:3000.

Perintah lain yang berguna:

| Perintah | Fungsi |
|---|---|
| `npx prisma migrate dev --name <nama>` | Terapkan perubahan skema ke database |
| `npx prisma generate` | Buat ulang Prisma client setelah skema berubah |
| `npx prisma studio` | Lihat isi database lewat browser |
| `npx next build` | Build produksi, sekaligus pemeriksa error yang ketat |
| `npx eslint src` | Cek gaya kode |

File `.env` harus berisi:

```
DATABASE_URL="postgresql://postgres:<PASSWORD>@localhost:5432/keuangan"
```

---

## 5. Alur penggunaan

```mermaid
flowchart TD
    A[Buka aplikasi] --> B{Sudah login?}
    B -- Belum --> C[Halaman Masuk]
    B -- Sudah --> G[Dashboard]
    C -- Belum punya akun --> D[Halaman Daftar]
    D -- Isi nama, username, password --> E{Valid?}
    E -- Tidak --> D
    E -- Ya --> F[Akun dibuat + 9 kategori bawaan]
    F --> G
    C -- Isi username dan password --> H{Cocok?}
    H -- Tidak --> C
    H -- Ya --> G
    G -- Klik Keluar --> C
```

### Langkah pengguna
1. **Daftar.** Buka `/daftar`, isi nama, username, dan password. Syarat username: 3 sampai 20 karakter, hanya huruf kecil, angka, dan `_`. Syarat password: minimal 8 karakter dengan huruf dan angka.
2. **Masuk.** Buka `/login`, lalu isi username dan password.
3. **Dashboard.** Setelah login, Anda masuk ke `/dashboard`.
4. **Catat pemasukan.** Buka bagian **Catat → Pemasukan**, isi nama (misalnya Gaji), nominal, periode (bulanan atau mingguan), dan tanggal.
5. **Buat target tabungan (opsional).** Buka **Target tabungan baru**, isi nama dan nominal target.
6. **Catat pengeluaran.** Buka **Pengeluaran / sisihan tabungan**, isi nama rinci (misalnya Nasi goreng), nominal, kategori, dan tanggal. Untuk kategori **Tabungan** Anda bisa memilih target yang ingin diisi.
7. **Lihat ringkasan.** Pilih **Bulanan** atau **Mingguan**, dan geser periode dengan tombol ‹ ›. Kartu menampilkan pemasukan, pengeluaran, ditabung, dan sisa uang, ditambah bar uang terpakai, pie chart per kategori, bar chart tren, dan progres target.
8. **Ubah data yang salah.** Klik tautan **Ubah** di bawah item (transaksi, pemasukan, target, atau kategori). Panel terbuka dengan data lama, lalu klik **Simpan Perubahan** dan panel menutup sendiri.
9. **Hapus data.** Klik ✕ di samping transaksi atau pemasukan, atau **Hapus** di samping target. Kategori hanya bisa dihapus bila belum dipakai transaksi (tombol ✕ hanya muncul pada kategori kosong).
10. **Tambah kategori sendiri.** Buka **Kategori baru**, isi nama dan pilih warna. Tipe kategori (pengeluaran atau tabungan) tidak bisa diubah setelah dibuat.
11. **Keluar.** Klik tombol **Keluar** di kanan atas.

Catatan perhitungan: pemasukan dan transaksi yang ditampilkan di daftar adalah yang **tanggalnya** jatuh di periode yang dilihat, tetapi **Sisa uang** bersifat berlanjut (carry-over) dari periode sebelumnya. Jadi bila bulan/minggu lalu masih ada sisa (atau Anda gajian bulanan dan membuka tampilan mingguan), sisa uang tersebut otomatis terbawa ke periode berikutnya dan bertambah saat ada pemasukan baru. Bar "Uang terpakai" dihitung terhadap total dana tersedia (saldo awal + pemasukan periode ini), berwarna kuning mulai 80% dan merah mulai 100%. Total yang sudah ditabung per target dihitung sepanjang waktu, bukan hanya periode yang dilihat.

Membuka `/` otomatis mengarah ke `/dashboard` bila sudah login, atau ke `/login` bila belum.

---

## 6. Cara kerja (penjelasan untuk belajar)

### 6.1 Password tidak disimpan asli
`actions/auth.ts` memakai **bcrypt**: password diubah menjadi hash satu arah dengan "salt" acak. Saat login, password yang diketik di-hash lalu dibandingkan. Password asli tidak bisa dipulihkan dari database.

### 6.2 Server Action
`daftar`, `masuk`, dan `keluar` adalah fungsi yang berjalan di server tetapi dipanggil langsung dari `<form>`. Tidak perlu menulis endpoint API manual. Komponen form memakai `useActionState` untuk menampilkan error dan status "Memproses...".

### 6.3 Validasi di server dengan Zod
Data dari browser tidak bisa dipercaya, jadi aturan di `lib/validation.ts` selalu dicek di server. Pesan error berbahasa Indonesia dikirim kembali ke form, dan isian nama dan username tidak hilang saat gagal.

### 6.4 Sesi lewat cookie
1. Login berhasil, lalu server membuat **token acak**.
2. **Hash** token disimpan di tabel `Session`, sedangkan token asli dikirim ke browser lewat cookie.
3. Cookie bersifat `httpOnly` (tidak bisa dibaca JavaScript), `sameSite=lax`, dan `secure` di produksi.
4. Tiap request, cookie dicocokkan ke database lewat `getUser()`. Sesi berlaku 7 hari.

Kalau database bocor, token asli tetap aman karena yang tersimpan hanya hash-nya.

### 6.5 Pesan error login sengaja sama
"Username atau password salah." muncul untuk kedua kasus, supaya penyerang tidak bisa menebak username mana yang terdaftar.

### 6.6 Cache Components di Next 16
Template Next 16 ini mengaktifkan `cacheComponents`. Konsekuensinya, kode yang membaca `cookies()` atau database per-request harus dibungkus `<Suspense>`. Kerangka halaman tampil langsung, bagian dinamis menyusul (streaming). Pola ini dipakai di semua halaman. Di hasil `next build`, tanda ◐ berarti Partial Prerender.

### 6.7 Perlindungan halaman
Pengecekan sesi dilakukan di dalam halaman (`getUser()` lalu `redirect`), dekat dengan data yang dilindungi. Tahap berikutnya, setiap query data wajib memfilter `userId`.

---

## 7. Hasil pengujian

### 7.1 Uji fungsional di browser
Diuji lewat browser otomatis pada http://localhost:3000, dengan akun uji `tester1`.

| # | Skenario | Hasil yang diharapkan | Hasil |
|---|---|---|---|
| 0 | Buka `/` saat belum login | Diarahkan ke `/login` | Lulus |
| 1 | Daftar dengan password `abc` | Muncul error "Password minimal 8 karakter." dan "Password harus mengandung angka."; nama dan username tetap terisi | Lulus |
| 2 | Daftar dengan password `rahasia123` | Masuk ke `/dashboard`, tampil "Halo, Tester" | Lulus |
| 3 | Klik **Keluar** | Kembali ke `/login` | Lulus |
| 4 | Login dengan password salah | Muncul "Username atau password salah."; username tetap terisi | Lulus |
| 5 | Login dengan password benar | Masuk ke `/dashboard` | Lulus |
| 6 | Tampilan HP (lebar 390px) di `/login` | Form di tengah, tidak terpotong | Lulus |

### 7.1b Uji dashboard di browser
Diuji otomatis di http://localhost:3000 dengan akun `budi_uji` dan `sari_uji`, pada kode terbaru (setelah perbaikan `<Suspense>`).

| # | Skenario | Hasil |
|---|---|---|
| 1 | Tampilan awal: 4 kartu Rp0, toggle periode, target, form, daftar | Lulus |
| 2 | Tambah pemasukan Gaji Rp2.000.000 | Lulus (kartu berubah, form kosong lagi) |
| 3 | Buat target Laptop Rp5.000.000 | Lulus (0%) |
| 4 | Tambah 3 transaksi (Nasi goreng 18rb, Bensin 25rb, Tabungan 500rb ke Laptop) | Lulus |
| 5 | Ringkasan: Pengeluaran Rp43.000, Ditabung Rp500.000, Sisa Rp1.457.000, terpakai 27%, target 10%, chart tampil | Lulus |
| 6 | Validasi nama kosong dan nominal 0 | Lulus (pesan Indonesia). Temuan: pesan kategori kosong berbahasa Inggris, sudah diperbaiki |
| 7 | Hapus Nasi goreng | Lulus (Pengeluaran Rp25.000, chart ikut berubah) |
| 8 | Toggle Mingguan, navigasi ‹ ›, kembali ke Bulanan | Lulus |
| 9 | Tampilan HP 390x844 | Lulus (tidak ada scroll horizontal) |
| 10 | Keluar | Lulus |
| 11 | **Isolasi data:** akun `sari_uji` baru | Lulus (dashboard kosong, tidak ada data milik Budi) |

Catatan: tercatat `ERR_ABORTED` pada beberapa request di HUD jaringan, tetapi semua aksi tetap berhasil dan tidak ada error merah di dev overlay. Ini umumnya terjadi saat navigasi menggantikan request yang masih berjalan, dan tidak mempengaruhi hasil.

### 7.1c Uji fitur ubah dan hapus kategori
Diuji otomatis dengan akun `budi_uji`. Semua lulus, tanpa error di dev overlay.

| # | Skenario | Hasil |
|---|---|---|
| 1 | Ubah transaksi (nama dan nominal); form terisi data lama, panel menutup sendiri | Lulus |
| 2 | Pindah kategori transaksi (Bensin → Jajan); jumlah transaksi per kategori ikut berubah | Lulus |
| 3 | Ubah nominal tabungan 500rb → 700rb | Lulus (Ditabung Rp700.000, target 14%) |
| 4 | Validasi nama kosong saat ubah | Lulus (pesan error, panel tetap terbuka) |
| 5 | Ubah nominal pemasukan | Lulus (Pemasukan Rp2.500.000) |
| 6 | Ubah nama dan nominal target | Lulus (7%; label di transaksi ikut berubah) |
| 7 | Ubah nama kategori, dan coba nama kembar | Lulus ("Kategori sudah ada.") |
| 8 | Hapus kategori kosong; kategori terpakai tidak punya tombol hapus | Lulus |
| 9 | Tampilan HP 390x844 | Lulus |

Angka akhir: Pemasukan Rp2.500.000, Pengeluaran Rp30.000, Ditabung Rp700.000, Sisa Rp1.770.000.

### 7.1d Uji poles UI mobile-first
Diuji otomatis di http://localhost:3000 pada viewport desktop (1280x800) dan HP (390x844) dengan akun `budi_uji`, tanpa error di dev overlay Next.js.

| # | Skenario | Hasil |
|---|---|---|
| 1 | Halaman `/login` dan `/daftar` | Lulus (logo 💰, kartu rapi, tidak ada overflow horizontal di 390px) |
| 2 | Dashboard: header sticky, kartu Sisa uang bergradasi, 3 kartu kecil, chart, target, daftar | Lulus |
| 3 | Tombol `+` mengambang & bottom sheet `<dialog>` dengan 4 tab | Lulus (menutup dengan Esc, klik backdrop, atau setelah simpan) |
| 4 | Input nominal format titik ribuan (`15000` → `15.000`) & mode edit | Lulus |
| 5 | Pindah tab pada bottom sheet menjaga isian form tetap ada | Lulus |
| 6 | Responsivitas HP 390x844 | Lulus (tanpa scroll horizontal). Temuan: nominal di kartu kecil `Pemasukan` sempat terpotong elipsis (`Rp 2.500.0...`), **sudah diperbaiki** dengan mengecilkan ukuran font mobile di `Mini` |

### 7.2 Pemeriksaan kode

| Pemeriksaan | Hasil |
|---|---|
| `tsc --noEmit` (tipe TypeScript) | Bersih (termasuk poles UI) |
| `eslint src` | Bersih (termasuk poles UI) |
| `next build` (build produksi), termasuk dashboard | Lulus; semua rute berstatus Partial Prerender |
| Migrasi database `init` | Berhasil diterapkan |

### 7.3 Temuan dan perbaikan
- **Pesan error kategori berbahasa Inggris** pada form transaksi saat kategori belum dipilih. **Sudah diperbaiki** di `actions/data.ts`.
- **Peringatan prerender.** Saat uji browser muncul error di dev overlay: `cookies()` dan akses database terjadi di luar `<Suspense>`. Itu tidak mengganggu alur, tetapi melanggar aturan Cache Components. **Sudah diperbaiki** dengan membungkus bagian dinamis di `login`, `daftar`, `dashboard`, dan `/` dalam `<Suspense>`.
- **Error tipe di `page.tsx`.** Komponen async yang hanya memanggil `redirect()` ditolak TypeScript. **Sudah diperbaiki** dengan `return null`.
- **Versi Prisma tidak sejajar.** CLI terpasang 8.0.1 sedangkan client 7.10.1. **Sudah diperbaiki** dengan menyamakan CLI ke 7.10.1.

### 7.4 Catatan jujur tentang pengujian
- Uji login (7.1) dijalankan **sebelum** perbaikan `<Suspense>`. Uji dashboard (7.1b) dijalankan pada kode sesudahnya, dan alur login ikut terpakai di dalamnya (daftar, masuk, keluar), sehingga login juga sudah terbukti berfungsi pada kode terbaru.
- `next build` terakhir dijalankan **sebelum** fitur edit dan poles UI ditambahkan. Keduanya sudah dicek lewat `tsc`, `eslint`, dan uji browser di dev server (kecuali penyesuaian ukuran font mobile pada kartu `Mini` yang baru dicek lewat `tsc` dan `eslint`). Jalankan `npx next build` (setelah dev server dihentikan) sebelum hosting.
- Perbaikan pesan error kategori (7.3) sudah ikut tercakup dalam uji dashboard dan edit.
- Belum ada uji untuk skenario tepi seperti pergantian bulan, nominal sangat besar, atau transaksi di tanggal akhir periode.
- Belum ada tes otomatis (unit atau end-to-end). Semua uji fungsional di atas dilakukan manual lewat browser otomatis.
- `npm audit` melaporkan kerentanan pada paket `tar`, yang merupakan bagian dari tooling Prisma CLI saat development. Itu tidak ikut berjalan di aplikasi.

### 7.5 Cara menguji ulang sendiri
1. Jalankan `npm run dev`, lalu buka http://localhost:3000.
2. Daftar dengan password pendek, dan pastikan pesan error muncul.
3. Daftar dengan password valid, dan pastikan masuk ke dashboard.
4. Klik **Keluar**, lalu login dengan password salah dan pastikan ada pesan error.
5. Login dengan password benar.
6. Buka `/dashboard` saat belum login, dan pastikan diarahkan ke `/login`.
7. Periksa database dengan `npx prisma studio` dan pastikan kolom `passwordHash` berisi teks acak (bukan password asli).

---

## 8. Rencana berikutnya

| Tahap | Isi | Status |
|---|---|---|
| 1 | Setup Next.js, Postgres, Prisma | Selesai |
| 2 | Login username dan password | Selesai |
| 3 | CRUD pemasukan, kategori, transaksi, target tabungan | Selesai (tambah, ubah, hapus) |
| 4 | Dashboard: sisa uang, pie chart, tren, progress tabungan | Selesai |
| 5 | Rapikan UI mobile-first | Selesai |
| 6 | Belajar hosting sendiri dan README portofolio | Belum |
| 7 | Fitur LLM: input bahasa natural, insight, chat | Belum |

## 9. Catatan keamanan
- `.env` berisi password database dan tidak boleh di-commit (sudah diabaikan oleh `.gitignore`).
- Akun uji `tester1`, `budi_uji`, dan `sari_uji` masih ada di database dan sebaiknya dihapus sebelum dipakai sungguhan.
- Setiap Server Action mengecek login sendiri dan memfilter `userId`, karena Server Action adalah endpoint publik. Menghapus data memakai `deleteMany` dengan `userId` supaya id milik orang lain tidak bisa dihapus.
- Sebelum hosting, ganti password database dengan yang kuat dan jangan memakai password bawaan lokal.
