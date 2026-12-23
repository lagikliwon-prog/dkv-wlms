# 🚀 Panduan Online: Supabase + GitHub Pages

Aplikasi DKV-WLMS bisa berjalan dalam dua mode:

| Mode | Kondisi | Data |
|---|---|---|
| **Lokal** (default) | `VITE_SUPABASE_*` tidak diisi | localStorage per browser — seperti sekarang |
| **Online (Supabase)** | `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` terisi | Database bersama — semua perangkat melihat data yang sama, login lewat Supabase Auth |

> Tanpa variabel Supabase, aplikasi tetap 100% berfungsi seperti sebelumnya (semua tes lama tetap hijau).

---

## A. Menyiapkan Supabase (5 langkah, ±10 menit)

1. **Buat project** — buka [supabase.com](https://supabase.com) → *New project* → beri nama (mis. `dkv-wlms`) → simpan **database password** di tempat aman → tunggu hingga status *Ready*.
2. **Jalankan skema** — menu **SQL Editor** → *New query* → salin seluruh isi `supabase/schema.sql` → **Run**. (Membuat tabel `app_state` + kebijakan RLS + realtime.)
3. **Siapkan login** — menu **Authentication → Users → *Add user*** → isi email + kata sandi → aktifkan **Auto Confirm User**. Ulangi untuk tiap akun yang akan dipakai (mis. `toolman@smkn2mjl.sch.id`).
   *Catatan: email di Supabase Auth harus sama dengan email di menu Pengguna & Peran aplikasi, dan kata sandinya juga harus sama — karena data pengguna (peran, nama) tetap datang dari aplikasi.*
4. **Salin kredensial** — menu **Project Settings → API** → salin *Project URL* dan *anon public key*.
5. **Uji lokal** — buat file `.env` di root proyek (salin `.env.example`), isi kedua nilai → jalankan `npm run dev` → login memakai akun dari langkah 3.

## B. Meng-online-kan ke GitHub (4 langkah)

1. **Buat repository** — di GitHub: *New repository* (boleh Public) → **jangan** centang README (repo masih kosong). Jalankan di proyek ini:
   ```bash
   git init -b main
   git add .
   git commit -m "DKV-WLMS: aplikasi bengkel DKV + Supabase"
   git remote add origin https://github.com/NAMA-ANDA/dkv-wlms.git
   git push -u origin main
   ```
2. **Aktifkan GitHub Pages** — halaman repo → *Settings → Pages* → **Source: GitHub Actions**.
3. **Tambah Repository Secrets** — *Settings → Secrets and variables → Actions → New repository secret*, tambahkan dua secret:
   - `VITE_SUPABASE_URL` → isi Project URL dari langkah A.4
   - `VITE_SUPABASE_ANON_KEY` → isi anon public key dari langkah A.4
4. **Tunggu workflow** — tab *Actions* → workflow **Deploy ke GitHub Pages** berjalan hijau → buka `https://NAMA-ANDA.github.io/dkv-wlms/`.

> Setelah itu: setiap `git push` ke `main` otomatis build + deploy ulang.

### Alternatif (lebih praktis daripada Pages)
Hubungkan repo ke **Vercel** atau **Netlify** → *Import project* → set Environment Variables yang sama → selesai; dapat URL HTTPS + deploy otomik tiap push, tanpa Actions.

## C. Verifikasi setelah online
1. Buka URL aplikasi → login dengan akun Supabase Auth (langkah A.3).
2. Buka aplikasi di **2 perangkat/browser berbeda** → tambah 1 aset di Inventaris → perangkat lain memperbarui diri dalam hitungan detik (realtime).
3. Uji Backup: sidebar → **Backup** → file JSON terunduh.

## D. Login Google (Supabase Auth OAuth)
1. **Google Cloud Console** — buka [console.cloud.google.com](https://console.cloud.google.com) → buat/ pilih project → *APIs & Services → Credentials → Create Credentials → OAuth client ID* → type **Web application** → tambahkan *Authorized redirect URI*:
   `https://GANTI.supabase.co/auth/v1/callback` (nilai dari Supabase → Authentication → Providers → Google → *Redirect URL* yang ditampilkan).
2. **Aktifkan provider** — Supabase → *Authentication → Providers → Google* → aktifkan → isi **Client ID** & **Client secret** dari langkah 1 → simpan.
3. **Daftarkan URL aplikasi** — Supabase → *Authentication → URL Configuration* → *Site URL*: URL GitHub Pages (mis. `https://NAMA.github.io/dkv-wlms/`) + tambahkan ke *Redirect URLs*.
4. **Penting:** email Google yang dipakai **harus sama** dengan email di menu Pengguna & Peran aplikasi (dan Supabase Auth untuk login sandi). Bila belum terdaftar, aplikasi menolak dengan pesan dan menyarankan Super Admin menambahkannya.
5. **Matikan pendaftaran publik** — Supabase → *Authentication → Sign In / Providers* → matikan *Enable email signups* agar tidak ada orang asing membuat akun sendiri.

## E. Lapisan keamanan yang sudah tertanam di aplikasi
- **Halaman depan → tombol Masuk**: tidak ada URL aplikasi yang langsung menampilkan data; login adalah gerbang wajib.
- **Login bersih**: tidak ada tombol/akun demo & tidak ada sandi terisi awal — setiap orang memakai akunnya sendiri.
- **Penguncian percobaan gagal**: 5 kali sandi salah berturut-turut → login terkunci 60 detik (penghitung waktu tampil di tombol).
- **Percobaan gagal tercatat** di log sistem (aktor: SISTEM) sehingga Super Admin bisa mendeteksi penyusup dari Dasbor.
- **Sesi kedaluwarsa**: keluar otomatis setelah 60 menit tanpa aktivitas.
- **Kata sandi minimal 6 karakter** saat membuat/mengubah pengguna.
- **RBAC**: 6 peran dengan izin berjenjang; peran hanya bisa diubah Super Admin (Pengguna & Peran); akun sendiri terkunci dari edit peran.
- **Mode Supabase**: autentikasi lewat Supabase Auth (server-side), data dilindungi RLS, tanpa `service_role` key di frontend, tanpa pendaftaran publik.
- **Referrer policy** `strict-origin-when-cross-origin` diset di `index.html`.

## F. Batasan & catatan penting (Jalur ringan)
- **Konflik last-write-wins**: seluruh DB disimpan sebagai satu baris JSON. Dua pengguna yang mengubah banyak data pada detik yang sama bisa saling menimpa. Untuk kebutuhan lebih rapi (tabel per koleksi + hak akses per peran/RLS) → naik ke **Jalur Supabase penuh**.
- **Foto peminjam** tersimpan dalam JSON → ikut terhitung kuota database (500 MB di paket gratis). Bila mulai berat, pindahkan foto ke Supabase Storage (bagian dari Jalur penuh).
- **Paket gratis Supabase**: tanpa backup otomatis + proyek dijeda setelah 7 hari tidak aktif (bisa diaktifkan ulang gratis). **Tetap lakukan Backup JSON rutin** dari sidebar aplikasi.
- **Keamanan**: hanya *anon key* yang boleh ada di frontend. Jangan pernah menaruh `service_role` key di kode atau secret yang dipakai build frontend.
- **Login mode Supabase** menuntut sesi Supabase Auth; bila sesi habis, aplikasi meminta login ulang.
