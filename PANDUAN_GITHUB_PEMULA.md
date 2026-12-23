# 🐙 Panduan Pemula: Menerbitkan DKV-WLMS ke GitHub

Panduan ini langkah-demi-langkah untuk yang **belum pernah memakai Git/GitHub sama sekali**.
Ikuti berurutan; setiap langkah memakan waktu 1–3 menit.

> **Kabar baik:** proyek ini sudah siap pakai — sudah ada file `.gitignore` (menyembunyikan
> rahasia & `node_modules`), workflow deploy otomatis (`.github/workflows/deploy.yml`),
> dan konfigurasi path-relatif agar cocok untuk GitHub Pages.

---

## 📋 Daftar Isi
1. [Prasyarat (sekali saja)](#1-prasyarat)
2. [Buat akun & repository di GitHub](#2-buat-repository-di-github)
3. [Bawa proyek ke komputer Anda](#3-bawa-proyek-ke-komputer-anda)
4. [Cara A — Upload lewat GitHub Desktop (paling mudah)](#4-cara-a--github-desktop-rekomendasi-pemula)
5. [Cara B — Upload lewat terminal (perintah git)](#5-cara-b--terminal-perintah-git)
6. [Aktifkan hosting GitHub Pages](#6-aktifkan-hosting-github-pages)
7. [Tambahkan kunci Supabase (Repository Secrets)](#7-tambahkan-kunci-supabase-repository-secrets)
8. [Selesai — buka aplikasi online](#8-selesai--buka-aplikasi-online)
9. [Cara memperbarui aplikasi nanti](#9-cara-memperbarui-aplikasi-nanti)
10. [PENYEBAB & SOLUSI error umum](#10-error-umum-pemula)

---

## 1. Prasyarat

| Kebutuhan | Cara mendapatkan | Perlu? |
|---|---|---|
| **Akun GitHub** | Buka [github.com](https://github.com) → *Sign up* (gratis, isi email + buat sandi) | ✅ Wajib |
| **GitHub Desktop** | Buka [desktop.github.com](https://desktop.github.com) → *Download for Windows/Mac* → instal dengan klik *Next* terus | ✅ Untuk Cara A |
| **Git** (terminal) | Buka [git-scm.com](https://git-scm.com) → download → instal default saja. *(GitHub Desktop sudah membundel Git, jadi kalau pakai Cara A, ini opsional.)* | ⚪ Untuk Cara B |
| Node.js | [nodejs.org](https://nodejs.org) LTS | ⚪ Hanya jika ingin menjalankan aplikasi di komputer sendiri |

> GitHub Pages membangun aplikasi **di server GitHub** — Anda **tidak butuh Node.js** untuk online.

---

## 2. Buat repository di GitHub

1. Login ke [github.com](https://github.com).
2. Klik tombol **`+`** di pojok kanan atas → pilih **New repository**.
3. Isi:
   - **Repository name:** `dkv-wlms` (bebas, ingat namanya)
   - **Public** ✅ (wajib Public agar Pages gratis aktif)
   - ❌ **Jangan centang** "Add a README file" (repo harus kosong dulu)
4. Klik **Create repository**.
5. Halaman selanjutnya menampilkan kode — **catat alamatnya**, bentuknya:
   ```
   https://github.com/NAMA-ANDA/dkv-wlms.git
   ```
   Ganti `NAMA-ANDA` dengan username GitHub Anda di semua langkah berikutnya.

---

## 3. Bawa proyek ke komputer Anda

1. Di Arena: **unduh proyek ini sebagai ZIP** (tombol unduh/download pada panel workspace &ndash; simpan di Mis. `Downloads`).
2. Ekstrak ZIP ke folder, misal: `C:\Proyek\dkv-wlms`.
   > Struktur yang benar terlihat dari isi folder: ada `src`, `public`, `package.json`, `.github` (folder titik = tersembunyi;
   > di Windows aktifkan *View → Hidden items* untuk melihatnya).

---

## 4. Cara A — GitHub Desktop (rekomendasi pemula)

**Tanpa mengetik satu perintah pun.**

1. Buka **GitHub Desktop** → login dengan akun GitHub Anda (browser akan terbuka → *Authorize*).
2. Klik **File → Add Local Repository…** → pilih folder hasil ekstrak (langkah 3).
3. Muncul peringatan *"This is not a git repository"* → klik **Create a repository here**.
4. Isi:
   - Name: `dkv-wlms`
   - ✅ **Private** atau Public — boleh Private dulu (GitHub tetap bisa deploy; kalau ragu pilih **Public** agar sama dengan panduan).
   - ❌ Kosongkan **Gitignore** (sudah ada `.gitignore` bawaan proyek).
   - ❌ Kosongkan **License**.
5. Klik **Create repository**.
6. Di pojok kiri bawah klik **Publish repository**.
   - ✅ Centang **"Keep this code private"** bila ingin privat *(Pages tetap jalan di repo private untuk akun gratis baru-baru ini; bila ragu, uncheck = Public)*.
   - Klik **Publish**.
7. Selesai! Buka halaman repo di browser (`https://github.com/NAMA-ANDA/dkv-wlms`) — seluruh file sudah ada. Lanjut ke **langkah 6**.

### 4.1 GitHub Desktop sudah login akun LAIN? (tambah/ganti akun)

GitHub Desktop bisa menyimpan **beberapa akun** sekaligus — akun lama tidak perlu dihapus,
cukup tambahkan akun untuk aplikasi ini lalu jadikan **akun aktif**:

1. Buka **File → Options…** (Windows) atau **GitHub Desktop → Settings** (Mac) → tab **Accounts**.
2. Klik **Add…** → jendela browser terbuka → masuk dengan **akun untuk aplikasi ini**.
   - ⚠️ Jika halaman Authorize menampilkan akun lama: klik menu akun di halaman itu
     (*"Signed in as …" → **Use a different account** / Sign out dulu), baru login akun baru.
   - Klik **Authorize GitHub Desktop** → kembali ke aplikasi.
3. Di daftar **Accounts** akan tampil dua akun. **Klik akun untuk aplikasi ini** agar menjadi yang aktif
   (tertandai/terpilih) → **Close**.
4. **Pastikan repo `dkv-wlms` dibuat di akun ini** — alamat `NAMA-ANDA` pada semua perintah
   = username akun yang Anda pilih di langkah 3 (buka github.com → foto profil → Your repositories →
   pastikan repo-nya di bawah akun tersebut).
5. Alternatif: bila akun lama memang tidak dipakai lagi, pilih akun lama → **Sign out**.

**Kalau repo sudah telanjur ter-publish ke akun yang salah:**
- Buka repo di GitHub (akun salah) → **Settings → Transfer this repository** → masukkan
  username akun yang benar → pindahkan. *(Atau hapus repo lama & buat baru di akun benar, lalu ulangi Langkah 4–5.)*
- Di komputer, perbaiki hubungannya:
  ```bash
  git remote set-url origin https://github.com/NAMA-BARU/dkv-wlms.git
  git push -u origin main
  ```

---

## 5. Cara B — Terminal (perintah git)

Buka terminal **di dalam folder proyek**:
- **Windows:** buka folder proyek → klik kanan kosong → *Open in Terminal* (atau ketik `cmd` di kolom alamat File Explorer → Enter).
- **Mac:** buka folder → klik kanan → *New Terminal at Folder*.

###5.1 Penjelasan tiap perintah (yang ada di screenshot Anda)

```bash
git init -b main
```
**"Mulai repositori git di folder ini, dengan nama cabang utama `main`."**
Dijalankan sekali saja di folder proyek. Akan muncul folder tersembunyi `.git` (penyimpanan riwayat — jangan dihapus/diubah).

```bash
git add .
```
**"Kumpulkan semua file untuk dicatat."** Titik (`.`) = semua file di folder ini.
File yang masuk daftar `node_modules/`, `dist/`, `uploads/`, dan `.env` **otomatis dilewati** berkat `.gitignore`.

```bash
git commit -m "DKV-WLMS: aplikasi bengkel DKV + Supabase"
```
**"Simpan satu 'foto' kondisi file dengan keterangan."** Keterangan (`-m "…"`) bebas, gunakan pesan yang mudah diingat.

```bash
git remote add origin https://github.com/NAMA-ANDA/dkv-wlms.git
```
**"Hubungkan proyek ini dengan repository di GitHub tadi."**
Ganti `NAMA-ANDA` dengan username Anda. Jalankan sekali.

```bash
git push -u origin main
```
**"Unggah semua yang sudah dicatat ke GitHub."**
Saat pertama kali, jendela/browser akan meminta **login GitHub** → ikuti sampai selesai (pilih *Sign in with your browser*).

### 5.2 Ringkasan urutan (copy-paste satu per satu)

```bash
git init -b main
git add .
git commit -m "DKV-WLMS: aplikasi bengkel DKV + Supabase"
git remote add origin https://github.com/NAMA-ANDA/dkv-wlms.git
git push -u origin main
```

> Jika muncul `remote origin already exists`: jalankan dulu `git remote remove origin`, ulangi baris ke-4.
> Jika muncul `Please move or remove the .git directory` → folder sudah pernah di-init, lompati baris ke-1.

✅ **Cek berhasil:** buka halaman repository di browser → daftar folder `src`, `public`, `.github`, `package.json`, dll. muncul.

---

## 6. Aktifkan hosting GitHub Pages

1. Di halaman repository Anda → klik tab **Settings**.
2. Menu kiri → klik **Pages**.
3. Pada bagian **Build and deployment → Source**: pilih **GitHub Actions** (dropdown).
4. Tidak perlu tombol Save — pilihan tersimpan otomatis.

---

## 7. Tambahkan kunci Supabase (Repository Secrets)

> **Boleh dilewati** jika belum punya Supabase — aplikasi tetap online dan berjalan mode lokal.
> Kerjakan setelah Anda menyelesaikan `DEPLOY.md` bagian A (membuat project Supabase).

1. Masih di **Settings** → menu kiri paling bawah: **Secrets and variables** → **Actions**.
2. Klik **New repository secret**, isi dua kali:

| Name | Nilai (dari Supabase) |
|---|---|
| `VITE_SUPABASE_URL` | *Project URL* — Dashboard Supabase → Project Settings → API → `https://xxxx.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | *anon public key* — panel yang sama, di bawahnya (bukan service_role!) |

3. Ulangi untuk secret kedua → **Add secret**.

---

## 8. Selesai — buka aplikasi online

1. Klik tab **Actions** di repository → workflow **"Deploy ke GitHub Pages"** berjalan (kuning → hijau ✔, ±1–2 menit).
   - Baris pertama kali harus dijalankan **manual sekali**: bila GitHub menampilkan *"run workflow"* → klik **Run workflow**.
2. Setelah hijau: **Settings → Pages** → di bagian *Your site* akan muncul alamat:
   ```
   https://NAMA-ANDA.github.io/dkv-wlms/
   ```
3. Buka alamat itu → halaman depan → **Masuk ke Aplikasi** → login:
   - Mode lokal: `superadmin@smkn2mjl.sch.id` / `admin123`
   - Mode Supabase: akun yang Anda daftarkan di Supabase (atau **Login Google**)
4. ✅ Bagikan alamat tersebut ke guru/toolman sekolah — mereka tinggal membuka di browser.

---

## 9. Cara memperbarui aplikasi nanti

**Perubahan dikerjakan di Arena (panel workspace), lalu:**

1. Unduh ulang proyek sebagai ZIP → ekstrak → **timpa** folder lama (atau ulangi Langkah 3–5).
2. Dengan **GitHub Desktop**: perubahan otomatis terlihat di tab *Changes* → isi keterangan → **Commit to main** → **Push origin**.
3. Dengan **terminal**:
   ```bash
   git add .
   git commit -m "perbarui: <keterangan>"
   git push
   ```
4. GitHub Actions otomatis build & deploy ulang (±1 menit) → segarkan halaman aplikasi.

---

## 10. Error umum (pemula)

| Pesan error | Penyebab | Solusi |
|---|---|---|
| `fatal: not a git repository` | Terminal terbuka di folder yang salah | `cd` ke folder proyek (yang ada `package.json`-nya), ulangi |
| `remote origin already exists` | Hubungan ke GitHub sudah pernah dipasang | `git remote remove origin` lalu ulangi perintah `git remote add` |
| `Support for password authentication was removed` | GitHub menolak login pakai sandi | Saat `git push`, pilih **Sign in with your browser**; atau pakai GitHub Desktop (Cara A) |
| Workflow merah / "Could not find action" | Folder `.github` tidak ikut terunggah | Pastikan `.github/workflows/deploy.yml` ada di repo (buka di browser); kalau hilang, unggah ulang folder `.github` |
| Halaman situs 404 | Pages belum aktif / masih build | Settings → Pages → Source: **GitHub Actions**; tunggu workflow hijau; cek alamat persis `…/dkv-wlms/` |
| Situs tampil tapi gaya rusak | Build gagal sebagian | Tab Actions → buka run terakhir → lihat log step *Build*; biasanya karena secret salah nama |
| `git: command not found` | Git belum terinstal | Install dari git-scm.com, atau pakai GitHub Desktop |
| File `.env` terlihat di GitHub | Kebiasaan drag-drop manual | Hapus dari repo: klik file → **Delete** → commit. `.gitignore` proyek ini sudah melarang `.env` — jangan pernah unggah manual |

---

## ✅ Checklist singkat

- [ ] Akun GitHub dibuat
- [ ] Repository `dkv-wlms` dibuat (Public, tanpa README)
- [ ] Proyek terunduh dari Arena ke komputer
- [ ] File terunggah (GitHub Desktop *Publish* **atau** 5 perintah git)
- [ ] Settings → Pages → Source: **GitHub Actions**
- [ ] (Opsional)2 Repository Secrets Supabase ditambahkan
- [ ] Workflow Actions **hijau ✔**
- [ ] `https://NAMA-ANDA.github.io/dkv-wlms/` terbuka & login berhasil

---

### 🔐 Catatan keamanan
- **.env tidak pernah diunggah** — sudah diblokir `.gitignore`. Kunci Supabase masuk lewat *Repository Secrets* (Settings → Secrets).
- Jangan pernah menaruh `service_role` key di kode.
- Akun bawaan (`admin123` dll) segera diganti setelah online: **Pengguna & Peran** → Ubah → kata sandi baru (min. 6 karakter).
- Panduan lengkap Supabase + Google login: lihat file **`DEPLOY.md`** di proyek ini.
