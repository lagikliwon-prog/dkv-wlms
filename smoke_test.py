"""Smoke test DKV-WLMS: CRUD pengguna/aset/bahan + ekspor/impor CSV-JSON + backup."""
import json
import pathlib
import re
import sys

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

BASE = "http://localhost:5173"
FIX = pathlib.Path("/tmp/dkv-fix")
FIX.mkdir(exist_ok=True)

results = []


def check(name, cond, extra=""):
    results.append((name, bool(cond)))
    print(("PASS  " if cond else "FAIL  ") + name + ("" if cond else f"  <<< {extra}"))


def write(name, content):
    p = FIX / name
    p.write_text(content, encoding="utf-8")
    return str(p)


# ---------- fixture ----------
f_users = write(
    "pengguna.csv",
    "Nama;Email;Peran;NIP;Mata Pelajaran;Status;Kata Sandi\n"
    "Test Impor Satu;test.imp.one@smkn2mjl.sch.id;Guru;199912312020121001;Guru Uji CRUD;Aktif;guru123\n"
    "Asep Suryana, M.Kom;superadmin@smkn2mjl.sch.id;Super Admin;197811122005011002;Admin TIK & Jaringan (Uji Impor);Aktif;\n",
)
f_items = write(
    "inventaris.csv",
    "Kode;Nama Aset;Kategori;Fasilitas;Kondisi;Stok;Tersedia;Satuan;Harga (IDR);Tahun\n"
    "DKV-IMP-001;Aset Uji Impor Baru;Kamera & Lensa;Studio Foto;Baik;2;2;unit;5000000;2026\n"
    "DKV-KMR-001;Kamera Canon EOS 90D Body (Diperbarui);Kamera & Lensa;Studio Foto;Baik;4;3;unit;14500000;2022\n",
)
f_mat = write(
    "bahan.csv",
    "Nama;Kategori;Satuan;Stok;Stok Minimum;Harga;Lokasi\n"
    "Bahan Impor Baru;Kertas & Karton;rim;15;5;88000;Gudang · Rak Z9\n",
)
f_mat_replace = write(
    "bahan-replace.csv",
    "Nama;Kategori;Satuan;Stok;Stok Minimum;Harga;Lokasi\n"
    "Bahan Replace 1;Lainnya;pcs;3;1;10000;Gudang · Rak R1\n"
    "Bahan Replace 2;Lainnya;pcs;4;2;20000;Gudang · Rak R2\n",
)
f_users_no_sa = write(
    "pengguna-tanpa-sa.csv",
    "Nama;Email;Peran;NIP;Mata Pelajaran;Status;Kata Sandi\n"
    "Tanpa Super Admin;tanpa.sa@smkn2mjl.sch.id;Guru;;Guru;Aktif;\n",
)

# foto uji untuk jalur unggah (PNG 480×640)
_png = Image.new("RGB", (480, 640), (206, 168, 140))
_d = ImageDraw.Draw(_png)
_d.ellipse((130, 110, 350, 380), fill=(238, 202, 172), outline=(150, 110, 90), width=4)
_d.ellipse((185, 200, 225, 240), fill=(60, 40, 35))
_d.ellipse((255, 200, 295, 240), fill=(60, 40, 35))
_d.arc((200, 250, 280, 320), 20, 160, fill=(140, 80, 70), width=6)
_d.rectangle((150, 420, 330, 640), fill=(45, 55, 80))
f_selfie_png = str(FIX / "selfie-upload.png")
_png.save(f_selfie_png, "PNG")

console_errors = []


def read_download(page, selector_or_action, wait_after=None):
    with page.expect_download(timeout=15000) as info:
        if isinstance(selector_or_action, str):
            page.click(selector_or_action)
        else:
            selector_or_action()
    if wait_after:
        page.wait_for_timeout(wait_after)
    d = info.value
    p = d.path()
    return pathlib.Path(p).read_text(encoding="utf-8", errors="replace")


with sync_playwright() as pw:
    browser = pw.chromium.launch(
        args=["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"]
    )
    ctx = browser.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True)
    try:
        ctx.grant_permissions(["camera"], origin=BASE)
    except Exception:
        pass
    page = ctx.new_page()
    page.on("pageerror", lambda e: console_errors.append(f"pageerror: {e.message}"))
    page.on("console", lambda m: console_errors.append(f"console.error: {m.text}") if m.type == "error" else None)
    page.on("dialog", lambda d: d.accept())

    # ===== halaman depan -> login bersih -> masuk sebagai superadmin =====
    page.goto(BASE, wait_until="networkidle")
    page.wait_for_selector('button:has-text("Masuk ke Aplikasi")', timeout=15000)
    check("halaman depan (home) tampil sebelum login", True)
    page.click('button:has-text("Masuk ke Aplikasi")')
    page.wait_for_selector('input[aria-label="Email dinas"]', timeout=8000)
    check("login bersih — tanpa tombol akun demo", page.locator("text=Akun Demo").count() == 0)
    check("login bersih — tanpa sandi terisi awal", page.locator('input[aria-label="Kata sandi"]').input_value() == "")
    check("login Google tidak tampil di mode lokal", page.locator('button:has-text("Google")').count() == 0)
    page.fill('input[aria-label="Email dinas"]', "superadmin@smkn2mjl.sch.id")
    page.fill('input[aria-label="Kata sandi"]', "admin123")
    page.click('button[type="submit"]')
    page.wait_for_selector('h1:has-text("Dasbor Operasional")', timeout=15000)
    check("login superadmin -> dasbor", True)

    # ===== PENGUNGA: tambah =====
    page.click('button:has-text("Pengguna & Peran")')
    page.wait_for_selector('h2:has-text("Pengguna & Hak Akses")')
    tbl = page.locator("table").first
    n0 = tbl.locator("tbody tr").count()
    check("halaman pengguna terbuka", n0 == 9, f"rows={n0}")

    page.click('button:has-text("Tambah Pengguna")')
    page.fill('input[placeholder="mis. Dewi Lestari, S.Pd"]', "Pengguna Uji CRUD")
    page.fill('input[placeholder="nama@smkn2mjl.sch.id"]', "uji.crud@smkn2mjl.sch.id")
    page.click('button:has-text("Tambahkan")')
    page.wait_for_selector("text=Pengguna ditambahkan", timeout=5000)
    n1 = tbl.locator("tbody tr").count()
    check("CRUD pengguna: tambah", n1 == n0 + 1, f"{n0}->{n1}")

    # ===== PENGUNGA: ubah =====
    row = page.locator('tr:has-text("uji.crud@smkn2mjl.sch.id")').first
    row.locator('button[title="Ubah"]').click()
    page.wait_for_selector('h3:has-text("Ubah Data Pengguna")')
    page.fill('label:has-text("Mata Pelajaran / Jabatan") input', "Guru Uji Edit")
    page.click('button:has-text("Simpan Perubahan")')
    page.wait_for_selector("text=Data pengguna diperbarui", timeout=5000)
    check("CRUD pengguna: ubah", "Guru Uji Edit" in page.locator('tr:has-text("uji.crud@smkn2mjl.sch.id")').first.inner_text())

    # ===== PENGUNGA: ekspor CSV & JSON =====
    csv_txt = read_download(page, 'button[title="Unduh CSV (Excel)"]')
    check("ekspor CSV pengguna (BOM + header)", csv_txt.startswith("\ufeff") and "Nama;Email;Peran" in csv_txt, csv_txt[:60])
    json_txt = read_download(page, 'button[title="Unduh JSON"]')
    j = json.loads(json_txt.lstrip("\ufeff"))
    check("ekspor JSON pengguna (tanpa password)", isinstance(j, list) and len(j) == n1 and all("password" not in x for x in j), str(len(j)))

    # ===== PENGUNGA: impor (gabung) =====
    page.click('button[title="Impor pengguna dari CSV / JSON"]')
    page.wait_for_selector('div[role="dialog"] h3:has-text("Impor Pengguna")')
    page.set_input_files('div[role="dialog"] input[type="file"]', f_users)
    page.wait_for_selector("text=2 baris terbaca", timeout=5000)
    page.get_by_role("button", name=re.compile(r"^Impor \d+ Baris")).click()
    page.wait_for_selector("text=Impor pengguna selesai", timeout=5000)
    n2 = tbl.locator("tbody tr").count()
    check("impor pengguna: +1 baru, 1 diperbarui", n2 == n1 + 1, f"{n1}->{n2}")
    check("impor pengguna: kolom subjek ter-update", "(Uji Impor)" in page.locator('tr:has-text("superadmin@smkn2mjl.sch.id")').first.inner_text())
    check("impor pengguna: modal tertutup", page.locator('div[role="dialog"]').count() == 0)

    # ===== PENGUNGA: impor replace DITOLAK (tanpa Super Admin) =====
    page.click('button[title="Impor pengguna dari CSV / JSON"]')
    page.wait_for_selector('div[role="dialog"] h3:has-text("Impor Pengguna")')
    page.set_input_files('div[role="dialog"] input[type="file"]', f_users_no_sa)
    page.wait_for_selector("text=1 baris terbaca", timeout=5000)
    page.locator('div[role="dialog"] button:has-text("Ganti semua data")').click()
    page.get_by_role("button", name=re.compile(r"^Impor \d+ Baris")).click()
    page.wait_for_selector("text=Impor dibatalkan", timeout=5000)
    check("impor pengguna: replace tanpa SA ditolak", True)
    check("impor pengguna: modal tetap terbuka saat gagal", page.locator('div[role="dialog"]').count() == 1)
    page.click('div[role="dialog"] button:has-text("Batal")')

    # ===== PENGUNGA: hapus =====
    page.locator('tr:has-text("test.imp.one@smkn2mjl.sch.id")').first.locator('button[title="Hapus"]').click()
    page.wait_for_selector("text=Pengguna dihapus", timeout=5000)
    n3 = tbl.locator("tbody tr").count()
    check("CRUD pengguna: hapus", n3 == n2 - 1, f"{n2}->{n3}")

    # ===== INVENTARIS =====
    page.click('button:has-text("Inventaris QR")')
    page.wait_for_selector('p:has-text("aset ditemukan")')
    inv_tbl = page.locator("table").first
    i0 = inv_tbl.locator("tbody tr").count()
    check("halaman inventaris terbuka (hal.1 9 baris)", i0 == 9, f"rows={i0}")

    json_txt = read_download(page, 'button[title^="Unduh JSON"]')
    j = json.loads(json_txt.lstrip("\ufeff"))
    check("ekspor JSON inventaris (36 aset)", isinstance(j, list) and len(j) == 36, str(len(j)))
    csv_txt = read_download(page, 'button[title^="Unduh CSV"]')
    check("ekspor CSV inventaris (header ID)", csv_txt.startswith("\ufeff") and "Kode;Nama Aset;Kategori" in csv_txt, csv_txt[:50])

    page.click('button[title^="Impor aset"]')
    page.wait_for_selector('div[role="dialog"] h3:has-text("Impor Inventaris")')
    page.set_input_files('div[role="dialog"] input[type="file"]', f_items)
    page.wait_for_selector("text=2 baris terbaca", timeout=5000)
    page.get_by_role("button", name=re.compile(r"^Impor \d+ Baris")).click()
    page.wait_for_selector("text=Impor inventaris selesai", timeout=5000)
    page.fill('input[aria-label="Cari aset"]', "DKV-IMP-001")
    page.wait_for_timeout(400)
    check("impor inventaris: aset baru masuk", "Aset Uji Impor Baru" in inv_tbl.locator("tbody").inner_text())
    page.fill('input[aria-label="Cari aset"]', "DKV-KMR-001")
    page.wait_for_timeout(400)
    check("impor inventaris: aset lama ter-update", "(Diperbarui)" in inv_tbl.locator("tbody").inner_text())
    page.fill('input[aria-label="Cari aset"]', "")
    page.wait_for_timeout(300)

    # ===== STOK BAHAN =====
    page.click('button:has-text("Stok Bahan")')
    page.wait_for_selector('p:has-text("Jenis Bahan")')
    mat_tbl = page.locator("table").first
    m0 = mat_tbl.locator("tbody tr").count()
    check("halaman stok bahan terbuka (24 bahan)", m0 == 24, f"rows={m0}")

    first_row = mat_tbl.locator("tbody tr").first
    first_row.locator('button[title="Ubah"]').click()
    page.wait_for_selector('h3:has-text("Ubah Data Bahan")')
    page.fill('label:has-text("Harga per Satuan") input', "123456")
    page.click('button:has-text("Simpan Bahan")')
    page.wait_for_selector("text=Bahan diperbarui", timeout=5000)
    check("CRUD bahan: ubah harga", "123.456" in mat_tbl.locator("tbody tr").first.inner_text())

    mat_tbl.locator("tbody tr").first.locator('button[title="Hapus"]').click()
    page.wait_for_selector("text=Bahan dihapus", timeout=5000)
    m1 = mat_tbl.locator("tbody tr").count()
    check("CRUD bahan: hapus", m1 == m0 - 1, f"{m0}->{m1}")

    csv_txt = read_download(page, 'button[title^="Unduh CSV"]')
    check("ekspor CSV bahan (header ID)", "Nama;Kategori;Satuan;Stok" in csv_txt, csv_txt[:50])

    page.click('button[title^="Impor bahan"]')
    page.wait_for_selector('div[role="dialog"] h3:has-text("Impor Stok Bahan")')
    page.set_input_files('div[role="dialog"] input[type="file"]', f_mat)
    page.wait_for_selector("text=1 baris terbaca", timeout=5000)
    page.get_by_role("button", name=re.compile(r"^Impor \d+ Baris")).click()
    page.wait_for_selector("text=Impor bahan selesai", timeout=5000)
    m2 = mat_tbl.locator("tbody tr").count()
    check("impor bahan: +1", m2 == m1 + 1, f"{m1}->{m2}")

    # mode replace bahan
    page.click('button[title^="Impor bahan"]')
    page.wait_for_selector('div[role="dialog"] h3:has-text("Impor Stok Bahan")')
    page.set_input_files('div[role="dialog"] input[type="file"]', f_mat_replace)
    page.wait_for_selector("text=2 baris terbaca", timeout=5000)
    page.locator('div[role="dialog"] button:has-text("Ganti semua data")').click()
    page.get_by_role("button", name=re.compile(r"^Impor \d+ Baris")).click()
    page.wait_for_selector("text=Impor bahan selesai", timeout=5000)
    m3 = mat_tbl.locator("tbody tr").count()
    check("impor bahan mode replace (2 baris)", m3 == 2, f"rows={m3}")

    # ===== PEMINJAMAN: foto selfi peminjam =====
    page.click('button:has-text("Peminjaman Alat")')
    page.wait_for_selector('button:has-text("Ajukan Peminjaman")')
    page.wait_for_timeout(400)
    n_foto = page.locator('img[alt^="Foto selfi"]').count()
    check("foto selfi seed tampil pada kartu peminjaman", n_foto >= 2, f"img={n_foto}")

    page.locator('button[aria-label^="Lihat foto peminjam"]').first.click()
    page.wait_for_selector('h3:has-text("Verifikasi Foto Selfi Peminjam")', timeout=5000)
    check("lightbox verifikasi foto terbuka", page.locator('div[role="dialog"] img[alt^="Foto selfi"]').count() == 1)
    page.click('div[role="dialog"] button:has-text("Tutup")')

    # form wajib foto
    page.click('button:has-text("Ajukan Peminjaman")')
    page.wait_for_selector('h3:has-text("Ajukan Peminjaman Alat")')
    page.select_option('div[role="dialog"] select >> nth=0', index=1)
    page.fill('div[role="dialog"] textarea', "Uji smoke test selfie peminjam")
    kirim = page.locator('div[role="dialog"] button:has-text("Kirim Pengajuan")')
    check("pengajuan dikunci sebelum ada foto", kirim.is_disabled())
    check("pesan kewajiban foto tampil", page.locator('div[role="dialog"] >> text=Foto wajib diisi').count() == 1)

    camera_ok = False
    try:
        page.click('div[role="dialog"] button:has-text("Buka Kamera (Selfie)")')
        page.wait_for_selector('div[role="dialog"] video', timeout=8000)
        page.wait_for_timeout(800)  # beri waktu frame fake-device masuk
        page.click('div[role="dialog"] button:has-text("Ambil Foto")')
        page.wait_for_selector("text=Foto peminjam tersimpan", timeout=5000)
        camera_ok = True
    except Exception:
        camera_ok = False
    check("jalur kamera: selfie tersimpan", camera_ok, "kamera tidak tersedia di lingkungan uji")

    if camera_ok:
        check("tombol kirim aktif setelah foto diambil", not kirim.is_disabled())
        kirim.click()
        page.wait_for_selector("text=Alat langsung dipinjamkan", timeout=5000)
        n_after = page.locator('img[alt^="Foto selfi"]').count()
        check("peminjaman baru membawa foto selfi", n_after == n_foto + 1, f"{n_foto}->{n_after}")
    else:
        # fallback: unggah foto dari file
        if page.locator('div[role="dialog"]').count():
            page.click('div[role="dialog"] button:has-text("Batal")')
        page.click('button:has-text("Ajukan Peminjaman")')
        page.wait_for_selector('h3:has-text("Ajukan Peminjaman Alat")')
        page.select_option('div[role="dialog"] select >> nth=0', index=1)
        page.fill('div[role="dialog"] textarea', "Uji smoke test selfie peminjam (unggah)")
        page.click('div[role="dialog"] button:has-text("Unggah Foto")')
        page.set_input_files('div[role="dialog"] input[type="file"] >> nth=0', f_selfie_png)
        page.wait_for_selector("text=Foto peminjam tersimpan", timeout=8000)
        page.locator('div[role="dialog"] button:has-text("Kirim Pengajuan")').click()
        page.wait_for_selector("text=Alat langsung dipinjamkan", timeout=5000)

    # jalur unggah foto kedua (selalu dijalankan)
    page.click('button:has-text("Ajukan Peminjaman")')
    page.wait_for_selector('h3:has-text("Ajukan Peminjaman Alat")')
    page.select_option('div[role="dialog"] select >> nth=0', index=2)
    page.fill('div[role="dialog"] textarea', "Uji smoke test unggah foto peminjam")
    page.click('div[role="dialog"] button:has-text("Unggah Foto")')
    page.set_input_files('div[role="dialog"] input[type="file"] >> nth=0', f_selfie_png)
    page.wait_for_selector("text=Foto peminjam tersimpan", timeout=8000)
    check("jalur unggah: foto peminjam tersimpan", True)
    page.click('div[role="dialog"] button:has-text("Batal")')

    # ===== SIDEBAR: backup & pulihkan =====
    backup_txt = read_download(page, 'button[title^="Unduh cadangan"]')
    b = json.loads(backup_txt)
    check("backup JSON lengkap (9 koleksi)", all(k in b for k in ["users", "facilities", "items", "materials", "loans", "activities", "maintenance", "notifications", "log"]), str(list(b.keys())))
    f_backup = write("backup.json", backup_txt)
    page.set_input_files('input[accept*=".json"]', f_backup)
    page.wait_for_selector("text=Backup dipulihkan", timeout=5000)
    check("pulihkan backup dari file", True)

    # ===== reset data demo =====
    page.click('button[title^="Reset data"]')
    page.wait_for_selector("text=Data demo dipulihkan", timeout=5000)
    page.click('button:has-text("Inventaris QR")')
    page.wait_for_timeout(500)
    page.click('button:has-text("Stok Bahan")')
    page.wait_for_selector('p:has-text("Jenis Bahan")')
    m_final = page.locator("table").first.locator("tbody tr").count()
    check("reset mengembalikan 24 bahan", m_final == 24, f"rows={m_final}")

    # ===== AI, SOP & DOKUMEN =====
    page.click('button:has-text("AI, SOP & Dokumen")')
    page.wait_for_selector('h1:has-text("AI, SOP & Dokumen")', timeout=10000)
    check("halaman AI, SOP & Dokumen terbuka", True)

    # --- asisten AI ---
    page.wait_for_selector("text=Halo,", timeout=8000)
    check("asisten menyapa sesuai peran", True)
    page.locator("button:has-text('Bahan apa yang menipis')").first.click()
    page.wait_for_timeout(900)
    body = page.inner_text("main")
    check("asisten menjawab dari data live", "stok minimum" in body.lower(), body[body.find("Bahan apa"):][:60] if "Bahan apa" in body else "")
    page.fill('input[aria-label="Pertanyaan untuk asisten AI"]', "Berapa aset rusak?")
    page.keyboard.press("Enter")
    page.wait_for_timeout(900)
    body = page.inner_text("main")
    check("asisten menjawab pertanyaan bebas", "rusak" in body.lower())

    # --- SOP bengkel ---
    page.click('button:has-text("SOP Bengkel DKV")')
    page.wait_for_selector("text=SOP-DKV-06", timeout=8000)
    check("6 SOP bengkel tampil", page.locator("text=SOP-DKV-").count() >= 6)
    page.locator("button:has-text('Pratinjau')").first.click()
    page.wait_for_selector(".doc-portal", timeout=8000)
    page.wait_for_selector("text=LANGKAH", timeout=8000)
    check("pratinjau SOP terbuka", True)
    page.keyboard.press("Escape")
    page.wait_for_timeout(400)
    check("ESC menutup pratinjau SOP", page.locator(".doc-portal").count() == 0)

    # --- dokumen administrasi ---
    page.click('button:has-text("Dokumen Administrasi")')
    page.wait_for_selector('input[placeholder^="Cari nama dokumen"]', timeout=8000)
    n_doc = page.locator("article:has(span:text-matches('^ADM-'))").count()
    check("41 dokumen ADM tampil (32 referensi + 9 ekstra)", n_doc == 41, f"rows={n_doc}")
    n_tmn = page.locator("article:has(span:text-matches('^ADM-TMN-'))").count()
    check("8 dokumen ADM-TMN (Administrasi Toolman)", n_tmn == 8, f"rows={n_tmn}")
    page.fill('input[placeholder^="Cari nama dokumen"]', "BAST")
    page.wait_for_timeout(400)
    n_filt = page.locator("article:has(span:text-matches('^ADM-DKV-'))").count()
    check("pencarian dokumen menyaring", 0 < n_filt < n_doc, f"{n_filt}/{n_doc}")
    page.fill('input[placeholder^="Cari nama dokumen"]', "")
    page.wait_for_timeout(300)
    page.locator("article", has=page.locator("span:text-is('ADM-DKV-01')")).locator("button:has-text('Pratinjau')").click()
    page.wait_for_selector(".doc-portal", timeout=8000)
    page.wait_for_selector("text=PROGRAM KERJA TAHUNAN", timeout=8000)
    check("pratinjau dokumen + kop & judul", True)
    page.wait_for_selector("text=Mengetahui", timeout=8000)
    check("blok tanda tangan pada dokumen", True)
    check("toolbar Excel & Cetak/PDF", page.locator("button:has-text('Excel')").count() > 0 and page.locator("button:has-text('Cetak')").count() > 0)
    page.keyboard.press("Escape")
    page.wait_for_timeout(400)
    check("tutup pratinjau dokumen", page.locator(".doc-portal").count() == 0)

    # --- laporan cepat sesuai peran ---
    page.click('button:has-text("Laporan Operasional")')
    page.wait_for_selector("h1:has-text('Laporan Operasional')", timeout=8000)
    page.wait_for_selector("text=Laporan Cepat", timeout=8000)
    n_q = page.locator("article:has(span:text-matches('^ADM-DKV-'))").count()
    check("laporan cepat sesuai peran superadmin", n_q >= 3, f"rows={n_q}")

    # ===== MULAI APLIKASI BARU (kosongkan data demo) =====
    page.click('button[title^="Kosongkan data demo"]')
    page.wait_for_selector("text=Mulai Aplikasi Baru?", timeout=5000)
    check("modal Mulai Aplikasi Baru terbuka", True)
    check(
        "modal menjelaskan yang dipertahankan & dikosongkan",
        page.locator("text=Tetap dipertahankan").count() > 0 and page.locator("text=Dikosongkan").count() > 0,
    )
    page.click('button:has-text("Kosongkan & Mulai Baru")')
    page.wait_for_selector("text=Aplikasi baru siap", timeout=5000)
    check("konfirmasi → toast aplikasi baru siap", True)

    # inti dipertahankan: ruangan/fasilitas
    page.click('button:has-text("Fasilitas & Studio")')
    page.wait_for_selector("h2:has-text('Fasilitas & Studio')", timeout=8000)
    n_fac = page.locator('[aria-label^="Ubah status"]').count()
    check("ruangan/fasilitas tetap ada", n_fac > 0, f"cards={n_fac}")

    # pengaturan dokumen tetap (tahun ajaran)
    page.click('button:has-text("AI, SOP & Dokumen")')
    page.wait_for_selector('h1:has-text("AI, SOP & Dokumen")', timeout=8000)
    page.click('button:has-text("Dokumen Administrasi")')
    page.wait_for_selector('input[placeholder^="Cari nama dokumen"]', timeout=8000)
    ta = page.locator("main input").first.input_value()
    check("pengaturan dokumen tetap (tahun ajaran)", ta == "2026/2027", f"value={ta}")

    # data operasional & pengguna lain kosong
    page.click('button:has-text("Inventaris QR")')
    page.wait_for_selector("text=KODE ASET", timeout=8000)
    check("aset inventaris kosong", page.locator("text=Tidak ada aset ditemukan").count() > 0)
    page.click('button:has-text("Stok Bahan")')
    page.wait_for_selector("text=vs Min", timeout=8000)
    check("stok bahan kosong", page.locator("text=Tidak ada bahan ditemukan").count() > 0)
    page.click('button:has-text("Pengguna & Peran")')
    page.wait_for_selector("h2:has-text('Pengguna & Hak Akses')", timeout=8000)
    n_users = page.locator("table").first.locator("tbody tr").count()
    check("hanya Super Admin yang tersisa", n_users == 1, f"rows={n_users}")

    # pulihkan backup → data kembali
    page.set_input_files('input[accept*=".json"]', f_backup)
    page.wait_for_selector("text=Backup dipulihkan", timeout=8000)
    check("backup dipulihkan setelah aplikasi baru", True)
    page.click('button:has-text("Inventaris QR")')
    page.wait_for_selector('p:has-text("aset ditemukan")', timeout=8000)
    p_txt = page.locator('p:has-text("aset ditemukan")').first.text_content() or ""
    m_back = re.search(r"(\d+)\s+aset ditemukan", p_txt)
    n_back = int(m_back.group(1)) if m_back else -1
    check("aset kembali setelah pulihkan backup", n_back == len(b["items"]), f"count={n_back} expected={len(b['items'])}")

    # --- Panduan penggunaan & ringkasan tugas peran ---
    page.click('nav[aria-label="Navigasi utama"] button:has-text("Panduan")')
    page.wait_for_selector('h1:has-text("Panduan Penggunaan")', timeout=8000)
    check("halaman Panduan Penggunaan terbuka", True)
    check("FAQ database (dkvwlms.db.v1) tercantum", page.locator("text=dkvwlms.db.v1").count() > 0)
    n_peran = page.locator("section.panduan-peran").count()
    check("6 kartu ringkasan tugas peran", n_peran == 6, f"n={n_peran}")
    n_dok = page.locator("text=Dokumen tersedia").count()
    n_lap = page.locator("text=Laporan Cepat").count()
    check("dokumen & laporan cepat tiap peran tercantum", n_dok >= 6 and n_lap >= 6, f"dok={n_dok} lap={n_lap}")
    page.click('nav[aria-label="Navigasi utama"] button:has-text("Dasbor")')
    page.wait_for_selector('h1:has-text("Dasbor Operasional")', timeout=8000)
    check("kartu tugas peran tampil di dasbor", page.locator("text=Tugas Peran Anda").count() > 0)

    # --- keamanan: keluar -> halaman depan -> log percobaan gagal -> penguncian ---
    page.click('button[aria-label="Keluar"]')
    page.wait_for_selector('button:has-text("Masuk ke Aplikasi")', timeout=8000)
    check("keluar kembali ke halaman depan", True)
    page.click('button:has-text("Masuk ke Aplikasi")')
    page.wait_for_selector('input[aria-label="Email dinas"]', timeout=8000)
    page.fill('input[aria-label="Email dinas"]', "intruder@smkn2mjl.sch.id")
    page.fill('input[aria-label="Kata sandi"]', "salah-sandi")
    page.click('button[type="submit"]')
    page.wait_for_selector('role=alert', timeout=8000)
    check("percobaan login salah menampilkan error", True)
    # masuk lagi sebagai superadmin untuk memeriksa log
    page.fill('input[aria-label="Email dinas"]', "superadmin@smkn2mjl.sch.id")
    page.fill('input[aria-label="Kata sandi"]', "admin123")
    page.click('button[type="submit"]')
    page.wait_for_selector('h1:has-text("Dasbor Operasional")', timeout=15000)
    dash = page.locator("main").inner_text()
    check("percobaan gagal tercatat di log sistem", "Percobaan login gagal" in dash)
    # uji penguncian: 5 kali gagal berturut-turut
    page.click('button[aria-label="Keluar"]')
    page.wait_for_selector('button:has-text("Masuk ke Aplikasi")', timeout=8000)
    page.click('button:has-text("Masuk ke Aplikasi")')
    page.wait_for_selector('input[aria-label="Email dinas"]', timeout=8000)
    for i in range(5):
        page.fill('input[aria-label="Email dinas"]', "intruder@smkn2mjl.sch.id")
        page.fill('input[aria-label="Kata sandi"]', f"salah-ke-{i}")
        page.click('button[type="submit"]')
        page.wait_for_timeout(950)
    page.wait_for_selector('text=Login dikunci', timeout=8000)
    check("5 percobaan gagal -> login dikunci 60 detik", True)

    browser.close()

print("\n===== RINGKASAN =====")
fails = [n for n, ok in results if not ok]
print(f"{len(results) - len(fails)}/{len(results)} PASS")
if console_errors:
    print("\nKONSOL/ERROR BROWSER:")
    for e in console_errors[:20]:
        print(" -", e)
if fails:
    print("GAGAL:", fails)
    sys.exit(1)
if console_errors:
    sys.exit(2)
print("SEMUA OK")
