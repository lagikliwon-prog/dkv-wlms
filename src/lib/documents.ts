/* ---------- Dokumen Administrasi DKV — dibangun dari data live ----------
   Setiap DocDef menghasilkan tabel/blok yang sama untuk pratinjau, cetak PDF, dan Excel. */

import type { DB, DocSettings, Permission, Role, User } from "../types";
import { CONDITION_LABEL, LOAN_STATUS_LABEL, ROLE_LABEL } from "../types";
import { daysLate, fmtDate, fmtIDR, isOverdue } from "./utils";
import { toCSV } from "./io";
import { SOPS } from "../data/sops";

export interface DocColumn {
  key: string;
  label: string;
  align?: "center" | "right";
}
export interface DocBlock {
  heading?: string;
  lines: string[];
}
export interface BuiltDoc {
  title: string;
  number?: string;
  intro?: string[];
  columns?: DocColumn[];
  rows?: string[][];
  totalRow?: string[];
  blocks?: DocBlock[];
  notes?: string[];
  /** galeri foto aset (opsional) — tampil sebagai grid foto berlabel di bawah tabel */
  gallery?: { src: string; caption: string }[];
}

export interface DocDef {
  id: string;
  code: string;
  name: string;
  description: string;
  category: string;
  badge: "live" | "template";
  perm?: Permission;
  /** peran yang paling membutuhkan dokumen ini (tampil sebagai tag "Untuk:" & filter Peran Saya) */
  roles?: Role[];
  build: (db: DB, s: DocSettings, user: User) => BuiltDoc;
}

/* ============ util ============ */
export function docPeriod(s: DocSettings): string {
  return `Tahun Ajaran ${s.tahunAjaran} · Semester ${s.semester} · ${fmtDate(s.tanggalDokumen)}`;
}
function dmy(iso: string): string {
  return iso ? iso.split("-").reverse().join("/") : "—";
}
function roomName(db: DB, id: string): string {
  const f = db.facilities.find((x) => x.id === id);
  return f ? `${f.code} · ${f.name}` : "—";
}
function facFilter(db: DB, s: DocSettings): string | null {
  return s.filterRuangan !== "semua" && db.facilities.some((f) => f.id === s.filterRuangan) ? s.filterRuangan : null;
}
const statusLabel = (l: { status: string; dueDate: string; returnedAt?: string | null }) => {
  const eff = l.status === "dipinjam" && isOverdue(l.dueDate) ? "terlambat" : l.status;
  return LOAN_STATUS_LABEL[eff as keyof typeof LOAN_STATUS_LABEL] ?? l.status;
};

/* ============ daftar dokumen ============ */
const DOC_DEFS_RAW: DocDef[] = [
  {
    id: "doc-pkt",
    roles: ["ketua", "kaprog"],
    code: "ADM-DKV-01",
    name: "Program Kerja Tahunan & Semester Kabeng",
    description: "Rencana kegiatan operasional, target kerja per bengkel/TeFa, dan jadwal evaluasi per semester.",
    category: "Perencanaan & Program",
    badge: "template",
    build: (db, s) => ({
        title: "PROGRAM KERJA TAHUNAN & SEMESTER KABENG",
      number: `421.2/${db.items.length}08/DKV/${s.tahunAjaran.slice(0, 4)}`,
      intro: [`Program kerja ini berlaku untuk Tahun Ajaran ${s.tahunAjaran} Semester ${s.semester} Kompetensi Keahlian DKV.`],
      columns: [
        { key: "no", label: "No", align: "center" },
        { key: "kegiatan", label: "Uraian Kegiatan" },
        { key: "target", label: "Target / Keluaran" },
        { key: "waktu", label: "Waktu" },
        { key: "pj", label: "Penanggung Jawab" },
      ],
      rows: [
        ["1", "Penyusunan jadwal penggunaan bengkel & piket kebersihan", "Jadwal 10 ruangan terbit", "Minggu ke-1 semester", "Kabeng"],
        ["2", "Inventarisasi awal aset & verifikasi label QR", `${db.items.length} jenis aset terverifikasi`, "Bulan pertama", "Toolman"],
        ["3", "Pemantauan stok bahan praktik mingguan", "Stok ≥ 80% di atas minimum", "Setiap Jumat", "Toolman"],
        ["4", "Perawatan berkala alat & kalibrasi monitor", "Work order tertutup tepat waktu", "Bulanan", "Toolman + Kaprog"],
        ["5", "Sosialisasi SOP peminjaman & K3 kepada siswa", "100% kelas XI–XII terlipat", "Minggu ke-2–3", "Kaprog DKV"],
        ["6", "Pelaksanaan praktik produksi/TeFa (cetak & sablon)", "Minimal 2 proyek produksi/bulan", "Sepanjang semester", "Kabeng + Guru"],
        ["7", "Penyelenggaraan pameran karya & showreel siswa", "Pameran terlaksana 1x semester", "Akhir semester", "Kaprog + Guru"],
        ["8", "Evaluasi kinerja bengkel & laporan ke Kepala Sekolah", "Laporan evaluasi terkirim", "Akhir semester", "Kabeng"],
      ],
      notes: [
        `Dokumen template — data pendukung (aset, ruangan, personel) diambil live dari DKV-WLMS per ${dmy(s.tanggalDokumen)}.`,
      ],
    }),
  },
  {
    id: "doc-rab",
    roles: ["toolman", "ketua", "kepsek"],
    code: "ADM-DKV-02",
    name: "Rencana Anggaran Biaya (RAB) Bahan & Alat",
    description: "Usulan pengadaan kertas, tinta, bahan, dan alat baru berdasarkan stok menipis DKV.",
    category: "Perencanaan & Program",
    badge: "live",
    build: (db) => {
      const rows = db.materials.map((m, i) => [
        String(i + 1),
        m.name,
        m.category,
        `${m.stock} ${m.unit}`,
        `min ${m.minStock}`,
        fmtIDR(m.price),
        fmtIDR(m.stock * m.price),
      ]);
      const total = db.materials.reduce((sum, m) => sum + m.stock * m.price, 0);
      const kurang = db.materials.filter((m) => m.stock < m.minStock).reduce((sum, m) => sum + (m.minStock - m.stock) * m.price, 0);
      return {
        title: "RENCANA ANGGARAN BIAYA (RAB) BAHAN & ALAT",
        columns: [
          { key: "no", label: "No", align: "center" },
          { key: "nama", label: "Nama Bahan / Alat" },
          { key: "kat", label: "Kategori" },
          { key: "stok", label: "Stok", align: "center" },
          { key: "min", label: "Min", align: "center" },
          { key: "harga", label: "Harga Satuan", align: "right" },
          { key: "jumlah", label: "Jumlah Nilai", align: "right" },
        ],
        rows,
        totalRow: ["", "TOTAL NILAI PERSEDIAAN", "", "", "", "", fmtIDR(total)],
        notes: [
          `Kebutuhan restok mendesak (di bawah minimum): ± ${fmtIDR(kurang)}.`,
          "Angka diambil langsung dari kartu stok DKV-WLMS — perbarui stok agar RAB selalu akurat.",
        ],
      };
    },
  },
  {
    id: "doc-jadwal",
    roles: ["kaprog", "guru", "toolman"],
    code: "ADM-DKV-03",
    name: "Jadwal Penggunaan Lab & Piket Kebersihan",
    description: "Matriks penggunaan bengkel B1-B5/studio foto dan jadwal piket kebersihan.",
    category: "Perencanaan & Program",
    badge: "live",
    build: (db, s) => {
      const fid = facFilter(db, s);
      const fas = db.facilities.filter((f) => !fid || f.id === fid);
      return {
        title: "JADWAL PENGGUNAAN LABORATORIUM & PIKET KEBERSIHAN",
        columns: [
          { key: "kode", label: "Kode", align: "center" },
          { key: "ruang", label: "Ruangan / Bengkel" },
          { key: "jam", label: "Jam Operasional", align: "center" },
          { key: "kap", label: "Kapasitas", align: "center" },
          { key: "pic", label: "PIC / Piket Kebersihan" },
          { key: "util", label: "Utilisasi", align: "center" },
          { key: "kondisi", label: "Kondisi", align: "center" },
        ],
        rows: fas.map((f) => [f.code, f.name, f.hours, `${f.capacity} kursi`, f.pic, `${f.utilization}%`, `${f.condition}/100`]),
        notes: ["Piket kebersihan mengikuti PIC ruangan; jadwal kelas spesifik ada pada modul Kegiatan Praktik."],
      };
    },
  },
  {
    id: "doc-buku-induk",
    roles: ["kepsek", "superadmin"],
    code: "ADM-DKV-04",
    name: "Buku Induk Inventaris Barang",
    description: "Rekap kode barang, tahun pengadaan, sumber dana, spesifikasi, jumlah, dan kondisi.",
    category: "Inventarisasi Aset",
    badge: "live",
    build: (db, s) => {
      const fid = facFilter(db, s);
      const items = db.items.filter((i) => !fid || i.facilityId === fid);
      return {
        title: "BUKU INDUK INVENTARIS BARANG",
        columns: [
          { key: "no", label: "No", align: "center" },
          { key: "kode", label: "Kode Barang" },
          { key: "nama", label: "Nama Barang" },
          { key: "ruang", label: "Ruangan" },
          { key: "thn", label: "Tahun", align: "center" },
          { key: "jml", label: "Jumlah", align: "center" },
          { key: "sat", label: "Satuan", align: "center" },
          { key: "nilai", label: "Harga Satuan", align: "right" },
          { key: "kond", label: "Kondisi", align: "center" },
        ],
        rows: items.map((i, idx) => [
          String(idx + 1),
          i.code,
          i.name,
          roomName(db, i.facilityId),
          String(i.acquired),
          String(i.stock),
          i.unit,
          fmtIDR(i.price),
          CONDITION_LABEL[i.condition],
        ]),
        totalRow: ["", "", `TOTAL ${items.length} JENIS`, "", "", String(items.reduce((a, i) => a + i.stock, 0)), "unit", fmtIDR(items.reduce((a, i) => a + i.stock * i.price, 0)), ""],
        notes: [`Sumber dana: BOS Reguler / DAK Fisik — dicatat pada kartu inventaris masing-masing ruangan.`],
        gallery: items
          .filter((i) => i.image)
          .slice(0, 24)
          .map((i) => ({ src: i.image as string, caption: `${i.code} — ${i.name}` })),
      };
    },
  },
  {
    id: "doc-kir",
    roles: ["kaprog", "toolman"],
    code: "ADM-DKV-05",
    name: "Kartu Inventaris Ruangan (KIR)",
    description: "Daftar aset tetap di dalam tiap ruangan bengkel/studio, dan gudang.",
    category: "Inventarisasi Aset",
    badge: "live",
    build: (db, s) => {
      const fid = facFilter(db, s);
      const fas = db.facilities.filter((f) => !fid || f.id === fid);
      return {
        title: "KARTU INVENTARIS RUANGAN (KIR)",
        columns: [
          { key: "kode", label: "Kode Ruang", align: "center" },
          { key: "ruang", label: "Nama Ruangan" },
          { key: "pic", label: "Penanggung Jawab" },
          { key: "jk", label: "Jk. Aset", align: "center" },
          { key: "unit", label: "Jml Unit", align: "center" },
          { key: "kond", label: "Kondisi Fisik", align: "center" },
          { key: "util", label: "Utilisasi", align: "center" },
          { key: "status", label: "Status", align: "center" },
        ],
        rows: fas.map((f) => {
          const items = db.items.filter((i) => i.facilityId === f.id);
          return [
            f.code,
            f.name,
            f.pic,
            String(items.length),
            String(items.reduce((a, i) => a + i.stock, 0)),
            `${f.condition}/100`,
            `${f.utilization}%`,
            f.status === "operasional" ? "Operasional" : f.status === "pemeliharaan" ? "Pemeliharaan" : "Nonaktif",
          ];
        }),
        notes: ["KIR diperbarui otomatis setiap perubahan aset pada DKV-WLMS; cetak ulang tiap akhir semester."],
        gallery: db.items
          .filter((i) => (!fid || i.facilityId === fid) && i.image)
          .slice(0, 24)
          .map((i) => ({ src: i.image as string, caption: `${i.code} — ${i.name}` })),
      };
    },
  },
  {
    id: "doc-pc",
    roles: ["toolman", "kaprog"],
    code: "ADM-DKV-06",
    name: "Daftar Spesifikasi PC/Laptop per Nomor Meja",
    description: "Matriks labeling unit komputer lengkap dengan nomor meja, CPU, RAM, VGA, dan status.",
    category: "Inventarisasi Aset",
    badge: "live",
    build: (db, s) => {
      const fid = facFilter(db, s);
      const pcs = db.items.filter(
        (i) => (!fid || i.facilityId === fid) && /pc |imac|workstation|render node/i.test(i.name)
      );
      const rows: string[][] = [];
      let n = 0;
      for (const p of pcs) {
        for (let k = 0; k < Math.min(p.stock, 40); k++) {
          n++;
          rows.push([
            `M-${String(n).padStart(2, "0")}`,
            p.code,
            p.name.replace(/ — .*$/, ""),
            roomName(db, p.facilityId),
            p.condition === "baik" ? "Aktif" : CONDITION_LABEL[p.condition],
            p.available > 0 ? "Tersedia" : "Dipinjam/Servis",
          ]);
          if (rows.length >= 60) break;
        }
        if (rows.length >= 60) break;
      }
      return {
        title: "DAFTAR SPESIFIKASI PC/LAPTOP PER NOMOR MEJA",
        columns: [
          { key: "meja", label: "No. Meja", align: "center" },
          { key: "kode", label: "Kode Aset" },
          { key: "spek", label: "Spesifikasi / Unit" },
          { key: "ruang", label: "Ruangan" },
          { key: "status", label: "Status Fisik", align: "center" },
          { key: "kond", label: "Ketersediaan", align: "center" },
        ],
        rows,
        notes: ["Nomor meja dibentuk berdasarkan urutan kode aset — sesuaikan stiker fisik dengan daftar ini."],
      };
    },
  },
  {
    id: "doc-logbook",
    roles: ["toolman", "ketua", "superadmin"],
    code: "ADM-DKV-07",
    name: "Buku / Formulir Peminjaman Alat",
    description: "Formulir peminjaman kamera, lensa, lighting, dan drawing tablet untuk praktik kelas.",
    category: "Sirklus & Peminjaman",
    badge: "live",
    build: (db, s) => {
      const fid = facFilter(db, s);
      const loans = db.loans.filter((l) => !fid || l.facilityId === fid);
      return {
        title: "LOGBOOK PEMINJAMAN & PENGEMBALIAN ALAT",
        columns: [
          { key: "kode", label: "No. PJM", align: "center" },
          { key: "tgl", label: "Tgl Pinjam", align: "center" },
          { key: "alat", label: "Alat / Barang" },
          { key: "pem", label: "Peminjam" },
          { key: "qty", label: "Qty", align: "center" },
          { key: "tgt", label: "Tenggat", align: "center" },
          { key: "kmb", label: "Dikembalikan", align: "center" },
          { key: "st", label: "Status", align: "center" },
        ],
        rows: loans.map((l) => [
          l.code,
          dmy(l.borrowedAt),
          `${l.itemName} (${l.itemCode})`,
          l.borrowerName,
          String(l.qty),
          dmy(l.dueDate),
          l.returnedAt ? dmy(l.returnedAt) : "—",
          statusLabel(l),
        ]),
        notes: [
          `${loans.length} transaksi tercatat · ${loans.filter((l) => l.status === "dikembalikan").length} selesai · ${loans.filter((l) => l.status !== "dikembalikan" && l.status !== "ditolak").length} berjalan.`,
        ],
      };
    },
  },
  {
    id: "doc-bast",
    roles: ["ketua", "toolman"],
    code: "ADM-DKV-09",
    name: "Berita Acara Serah Terima (BAST) Barang",
    description: "Format berita acara serah terima barang masuk dan keluar untuk pengadaan/hibah/DUDI.",
    category: "Sirklus & Peminjaman",
    badge: "template",
    build: (db) => {
      const done = db.loans.filter((l) => l.status === "dikembalikan");
      return {
        title: "BERITA ACARA SERAH TERIMA ALAT (BAST)",
        columns: [
          { key: "no", label: "No", align: "center" },
          { key: "kode", label: "No. PJM", align: "center" },
          { key: "alat", label: "Alat yang Dikembalikan" },
          { key: "pem", label: "Peminjam" },
          { key: "ambil", label: "Diambil", align: "center" },
          { key: "kmb", label: "Dikembalikan", align: "center" },
          { key: "telat", label: "Terlambat", align: "center" },
          { key: "kond", label: "Kondisi Akhir", align: "center" },
        ],
        rows: done.map((l, i) => {
          const item = db.items.find((x) => x.id === l.itemId);
          const late = l.returnedAt && l.returnedAt > l.dueDate ? daysLate(l.dueDate) : 0;
          return [
            String(i + 1),
            l.code,
            l.itemName,
            l.borrowerName,
            dmy(l.borrowedAt),
            l.returnedAt ? dmy(l.returnedAt) : "—",
            late > 0 ? `${late} hari` : "Tepat waktu",
            item ? CONDITION_LABEL[item.condition] : "—",
          ];
        }),
        notes: ["Foto peminjam saat pengambilan tersimpan pada sistem dan dapat diverifikasi pada kartu peminjaman."],
      };
    },
  },
  {
    id: "doc-wo",
    roles: ["toolman", "kepsek", "ketua"],
    code: "ADM-DKV-11",
    name: "Kartu Kendali Perbaikan Alat",
    description: "Riwayat dan laporan kerusakan, tindakan servis, teknisi, biaya, dan status per unit.",
    category: "Perawatan & Perbaikan",
    badge: "live",
    build: (db, s) => {
      const fid = facFilter(db, s);
      const list = db.maintenance.filter((m) => !fid || m.facilityId === fid);
      const biaya = list.filter((m) => m.status !== "terjadwal").reduce((a, m) => a + m.cost, 0);
      return {
        title: "JADWAL PERAWATAN & PERBAIKAN (WORK ORDER)",
        columns: [
          { key: "kode", label: "No. WO", align: "center" },
          { key: "ruang", label: "Ruangan" },
          { key: "uraian", label: "Uraian Pekerjaan" },
          { key: "tek", label: "Teknisi" },
          { key: "jadwal", label: "Jadwal", align: "center" },
          { key: "pri", label: "Prioritas", align: "center" },
          { key: "st", label: "Status", align: "center" },
          { key: "biaya", label: "Biaya", align: "right" },
        ],
        rows: list.map((m) => [
          m.code,
          roomName(db, m.facilityId),
          m.title,
          m.technician,
          dmy(m.scheduledAt),
          m.priority,
          m.status === "selesai" ? "Selesai" : m.status === "dikerjakan" ? "Dikerjakan" : "Terjadwal",
          fmtIDR(m.cost),
        ]),
        totalRow: ["", "", "", "", "", "", "REALISASI", fmtIDR(biaya)],
        notes: ["Prioritas tinggi wajib ditangani ≤ 3 hari kerja."],
      };
    },
  },
  {
    id: "doc-users",
    roles: ["superadmin"],
    code: "ADM-DKV-25",
    name: "Daftar Pengguna & Hak Akses (RBAC)",
    description: "Registrasi akun beserta peran, NIP, mata pelajaran, dan status aktivitas login.",
    category: "Kegiatan & SDM",
    badge: "live",
    perm: "manageUsers",
    build: (db) => ({
      title: "DAFTAR PENGGUNA & HAK AKSES (RBAC)",
      columns: [
        { key: "no", label: "No", align: "center" },
        { key: "nama", label: "Nama" },
        { key: "email", label: "Email Dinas" },
        { key: "peran", label: "Peran" },
        { key: "nip", label: "NIP" },
        { key: "mapel", label: "Mata Pelajaran / Jabatan" },
        { key: "st", label: "Status", align: "center" },
      ],
      rows: db.users.map((u, i) => [String(i + 1), u.name, u.email, ROLE_LABEL[u.role], u.nip || "—", u.subject, u.active ? "Aktif" : "Nonaktif"]),
      notes: ["Matriks izin per peran dapat dilihat pada halaman Pengguna & Peran."],
    }),
  },
  {
    id: "doc-kegiatan",
    roles: ["kaprog", "kepsek"],
    code: "ADM-DKV-26",
    name: "Rekap Kegiatan Praktik per Kelas",
    description: "Agenda praktik seluruh kelas: tanggal, waktu, topik, guru pengampu, dan ruangan.",
    category: "Kegiatan & SDM",
    badge: "live",
    build: (db, s) => {
      const fid = facFilter(db, s);
      const acts = db.activities.filter((a) => !fid || a.facilityId === fid);
      return {
        title: "REKAP KEGIATAN PRAKTIK PER KELAS",
        columns: [
          { key: "tgl", label: "Tanggal", align: "center" },
          { key: "jam", label: "Waktu", align: "center" },
          { key: "keg", label: "Kegiatan" },
          { key: "kelas", label: "Kelas" },
          { key: "guru", label: "Guru Pengampu" },
          { key: "ruang", label: "Ruangan", align: "center" },
          { key: "st", label: "Status", align: "center" },
        ],
        rows: acts.map((a) => [
          dmy(a.date),
          a.time,
          `${a.title} — ${a.topic}`,
          a.className,
          a.teacher,
          db.facilities.find((f) => f.id === a.facilityId)?.code ?? "—",
          a.status === "selesai" ? "Selesai" : a.status === "berjalan" ? "Berjalan" : "Terjadwal",
        ]),
        notes: [`Total ${acts.length} kegiatan terjadwal pada filter ${fid ? roomName(db, fid) : "seluruh ruangan"}.`],
      };
    },
  },
  {
    id: "doc-saya",
    code: "ADM-DKV-27",
    name: "Pinjaman Saya (Laporan Pribadi)",
    description: "Riwayat peminjaman pribadi lengkap dengan tenggat, pengembalian, dan denda keterlambatan.",
    category: "Laporan Saya",
    badge: "live",
    build: (db, _s, user) => {
      const mine = db.loans.filter((l) => l.borrowerId === user.id);
      return {
        title: "RIWAYAT PEMINJAMAN PRIBADI",
        intro: [`Atas nama: ${user.name} · ${ROLE_LABEL[user.role]}`],
        columns: [
          { key: "kode", label: "No. PJM", align: "center" },
          { key: "alat", label: "Alat" },
          { key: "qty", label: "Qty", align: "center" },
          { key: "ambil", label: "Pinjam", align: "center" },
          { key: "tgt", label: "Tenggat", align: "center" },
          { key: "kmb", label: "Kembali", align: "center" },
          { key: "st", label: "Status", align: "center" },
        ],
        rows: mine.length
          ? mine.map((l) => [
              l.code,
              l.itemName,
              String(l.qty),
              dmy(l.borrowedAt),
              dmy(l.dueDate),
              l.returnedAt ? dmy(l.returnedAt) : "—",
              statusLabel(l),
            ])
          : [["—", "Belum ada riwayat peminjaman", "—", "—", "—", "—", "—"]],
        notes: [
          mine.some((l) => l.status !== "dikembalikan" && l.status !== "ditolak")
            ? "Mohon kembalikan alat sesuai tenggat agar tidak terkena teguran."
            : "Seluruh peminjaman telah selesai. Terima kasih!",
        ],
      };
    },
  },
  {
    id: "doc-kegiatan-saya",
    code: "ADM-DKV-28",
    name: "Kegiatan Saya (Laporan Pribadi)",
    description: "Jadwal mengajar/praktik yang menjadi tanggung jawab Anda beserta ruangan dan status.",
    category: "Laporan Saya",
    badge: "live",
    build: (db, _s, user) => {
      const mine = db.activities.filter((a) => a.teacher === user.name);
      return {
        title: "JADWAL KEGIATAN PRIBADI",
        intro: [`Atas nama: ${user.name} · ${ROLE_LABEL[user.role]}`],
        columns: [
          { key: "tgl", label: "Tanggal", align: "center" },
          { key: "jam", label: "Waktu", align: "center" },
          { key: "keg", label: "Kegiatan" },
          { key: "kelas", label: "Kelas" },
          { key: "ruang", label: "Ruangan", align: "center" },
          { key: "st", label: "Status", align: "center" },
        ],
        rows: mine.length
          ? mine.map((a) => [
              dmy(a.date),
              a.time,
              `${a.title} — ${a.topic}`,
              a.className,
              db.facilities.find((f) => f.id === a.facilityId)?.code ?? "—",
              a.status === "selesai" ? "Selesai" : a.status === "berjalan" ? "Berjalan" : "Terjadwal",
            ])
          : [["—", "—", "Belum ada kegiatan terjadwal atas nama Anda", "—", "—", "—"]],
        notes: ["Kegiatan ditambahkan oleh Kepala Program DKV melalui modul Kegiatan Praktik."],
      };
    },
  },
  {
    id: "doc-kondisi-aset",
    code: "ADM-DKV-29",
    roles: ["toolman", "kepsek"],
    name: "Laporan Kondisi & Kerusakan Aset",
    description: "Aset yang tidak dalam kondisi baik beserta usulan tindakan perbaikan — fokus kerja Toolman.",
    category: "Inventarisasi Aset",
    badge: "live",
    build: (db, s) => {
      const bad = db.items
        .filter((i) => i.condition !== "baik")
        .sort((a, b) => (a.condition === "rusak_berat" ? 0 : 1) - (b.condition === "rusak_berat" ? 0 : 1));
      const nilai = bad.reduce((a, i) => a + i.price * i.stock, 0);
      return {
        title: "LAPORAN KONDISI & KERUSAKAN ASET",
        intro: [`Daftar aset bermasalah per ${dmy(s.tanggalDokumen)} — didahulukan yang kondisi Rusak Berat.`],
        columns: [
          { key: "no", label: "No", align: "center" },
          { key: "kode", label: "Kode", align: "center" },
          { key: "nama", label: "Nama Aset" },
          { key: "ruang", label: "Ruangan" },
          { key: "kond", label: "Kondisi", align: "center" },
          { key: "stok", label: "Stok", align: "center" },
          { key: "nilai", label: "Nilai (IDR)", align: "right" },
          { key: "tind", label: "Usulan Tindakan" },
        ],
        rows: bad.map((i, n) => [
          String(n + 1),
          i.code,
          i.name,
          roomName(db, i.facilityId),
          CONDITION_LABEL[i.condition],
          String(i.stock),
          fmtIDR(i.price * i.stock),
          i.condition === "rusak_berat" ? "Perbaikan berat / usul penggantian" : "Perbaikan ringan & kalibrasi",
        ]),
        totalRow: ["", "", "", "", "", "JUMLAH", fmtIDR(nilai), ""],
        notes:
          bad.length === 0
            ? ["Seluruh aset dalam kondisi baik — tidak ada tindakan perbaikan yang perlu didaftarkan."]
            : [`${bad.length} dari ${db.items.length} jenis aset bermasalah · nilai terdampak ${fmtIDR(nilai)}.`],
      };
    },
  },
  {
    id: "doc-stok-min",
    code: "ADM-DKV-30",
    roles: ["toolman", "kepsek", "ketua"],
    name: "Laporan Stok Bahan di Bawah Minimum",
    description: "Bahan praktik yang perlu segera direstok: selisih terhadap batas minimum dan total kebutuhan biaya.",
    category: "Perencanaan & Program",
    badge: "live",
    build: (db, s) => {
      const list = db.materials
        .filter((m) => m.stock < m.minStock)
        .sort((a, b) => b.minStock - b.stock - (a.minStock - a.stock));
      const kebutuhan = list.reduce((a, m) => a + (m.minStock - m.stock) * m.price, 0);
      return {
        title: "LAPORAN STOK BAHAN DI BAWAH MINIMUM",
        intro: [`Batas minimum mengikuti pengaturan stok bahan · dipantau per ${dmy(s.tanggalDokumen)}.`],
        columns: [
          { key: "no", label: "No", align: "center" },
          { key: "nama", label: "Nama Bahan" },
          { key: "kat", label: "Kategori" },
          { key: "stok", label: "Stok", align: "center" },
          { key: "min", label: "Minimum", align: "center" },
          { key: "sel", label: "Selisih", align: "center" },
          { key: "sat", label: "Satuan", align: "center" },
          { key: "harga", label: "Harga Satuan", align: "right" },
          { key: "butuh", label: "Kebutuhan (IDR)", align: "right" },
          { key: "lok", label: "Lokasi" },
        ],
        rows: list.map((m, n) => [
          String(n + 1),
          m.name,
          m.category,
          String(m.stock),
          String(m.minStock),
          String(m.minStock - m.stock),
          m.unit,
          fmtIDR(m.price),
          fmtIDR((m.minStock - m.stock) * m.price),
          m.location || "—",
        ]),
        totalRow: ["JUMLAH KEBUTUHAN", "", "", "", "", "", "", "", fmtIDR(kebutuhan), ""],
        notes:
          list.length === 0
            ? ["Semua bahan berada di atas stok minimum — tidak ada restok mendesak."]
            : [`${list.length} jenis bahan di bawah minimum · total kebutuhan ${fmtIDR(kebutuhan)}.`],
      };
    },
  },
  {
    id: "doc-tuntutan",
    code: "ADM-DKV-31",
    roles: ["toolman", "ketua"],
    name: "Tuntutan Pengembalian Alat (Belum Kembali)",
    description: "Alat yang masih di peminjam beserta tenggat dan jumlah keterlambatan — daftar tagihan pengembalian.",
    category: "Sirklus & Peminjaman",
    badge: "live",
    build: (db, s) => {
      const fid = facFilter(db, s);
      const aktif = db.loans
        .filter((l) => (l.status === "dipinjam" || l.status === "terlambat") && (!fid || l.facilityId === fid))
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
      const telat = aktif.filter((l) => isOverdue(l.dueDate));
      return {
        title: "TUNTUTAN PENGEMBALIAN ALAT (BELUM KEMBALI)",
        intro: [`Daftar tagihan pengembalian per ${dmy(s.tanggalDokumen)} — urut dari tenggat terdekat.`],
        columns: [
          { key: "no", label: "No", align: "center" },
          { key: "pjm", label: "No. PJM", align: "center" },
          { key: "alat", label: "Alat / Barang" },
          { key: "pem", label: "Peminjam" },
          { key: "qty", label: "Qty", align: "center" },
          { key: "pinjam", label: "Tgl Pinjam", align: "center" },
          { key: "tgt", label: "Tenggat", align: "center" },
          { key: "telat", label: "Terlambat", align: "center" },
          { key: "st", label: "Status", align: "center" },
        ],
        rows: aktif.map((l, n) => [
          String(n + 1),
          l.code,
          `${l.itemName} (${l.itemCode})`,
          l.borrowerName,
          String(l.qty),
          dmy(l.borrowedAt),
          dmy(l.dueDate),
          isOverdue(l.dueDate) ? `${daysLate(l.dueDate)} hari` : "—",
          statusLabel(l),
        ]),
        notes: [
          aktif.length === 0
            ? "Tidak ada alat yang belum dikembalikan — seluruh peminjaman berjalan telah selesai."
            : `${aktif.length} alat berjalan · ${telat.length} melewati tenggat · tagih pengembalian sebelum jatuh tempo berikutnya.`,
        ],
      };
    },
  },
  {
    id: "doc-eksekutif",
    code: "ADM-DKV-32",
    roles: ["kepsek", "superadmin"],
    name: "Laporan Eksekutif Bengkel DKV",
    description: "Ringkasan satu halaman untuk pimpinan: aset, peminjaman, work order, stok bahan, dan kegiatan praktik.",
    category: "Manajemen & Pelaporan",
    badge: "live",
    build: (db, s) => {
      const nilai = db.items.reduce((a, i) => a + i.price * i.stock, 0);
      const rusak = db.items.filter((i) => i.condition !== "baik").length;
      const berjalan = db.loans.filter((l) => l.status === "dipinjam" || l.status === "terlambat").length;
      const telat = db.loans.filter((l) => (l.status === "dipinjam" && isOverdue(l.dueDate)) || l.status === "terlambat").length;
      const woOpen = db.maintenance.filter((m) => m.status !== "selesai").length;
      const woBiaya = db.maintenance.filter((m) => m.status !== "terjadwal").reduce((a, m) => a + m.cost, 0);
      const menipis = db.materials.filter((m) => m.stock < m.minStock).length;
      const kegAktif = db.activities.filter((a) => a.status !== "selesai").length;
      const kegBulan = db.activities.filter((a) => a.date.slice(0, 7) === s.tanggalDokumen.slice(0, 7)).length;
      return {
        title: "LAPORAN EKSEKUTIF BENGKEL DKV",
        intro: [`Disusun untuk pimpinan sekolah · ${docPeriod(s)}`],
        blocks: [
          {
            heading: "1 · Aset & Fasilitas",
            lines: [
              `${db.items.length} jenis aset terdaftar · nilai perolehan ${fmtIDR(nilai)}`,
              `${rusak} aset rusak (ringan/berat) · ${db.facilities.length} ruangan/fasilitas aktif`,
            ],
          },
          {
            heading: "2 · Peminjaman Alat",
            lines: [`${berjalan} alat masih berjalan · ${telat} terlambat kembali`, `${db.loans.length} total transaksi peminjaman`],
          },
          {
            heading: "3 · Work Order & Pemeliharaan",
            lines: [`${woOpen} work order belum selesai · realisasi biaya ${fmtIDR(woBiaya)}`],
          },
          {
            heading: "4 · Stok Bahan Praktik",
            lines: [`${db.materials.length} jenis bahan · ${menipis} di bawah stok minimum`],
          },
          {
            heading: "5 · Kegiatan Praktik",
            lines: [`${kegAktif} kegiatan berjalan/terjadwal · ${kegBulan} jadwal pada bulan berjalan`],
          },
        ],
        notes: ["Angka dihitung langsung dari database DKV-WLMS sehingga selalu terkini saat dicetak."],
      };
    },
  },
  {
    id: "doc-rekap-pinjaman",
    code: "ADM-DKV-33",
    roles: ["ketua", "kaprog", "superadmin"],
    name: "Rekapitulasi Pinjaman Alat",
    description: "Rekap seluruh peminjaman per status (menunggu, berjalan, terlambat, selesai, ditolak) beserta rinciannya.",
    category: "Sirklus & Peminjaman",
    badge: "live",
    build: (db) => {
      const n = (st: string) => db.loans.filter((l) => l.status === st).length;
      const qty = db.loans.reduce((a, l) => a + l.qty, 0);
      const list = [...db.loans].sort((a, b) => b.borrowedAt.localeCompare(a.borrowedAt));
      return {
        title: "REKAPITULASI PINJAMAN ALAT",
        intro: [
          `Ringkasan: Menunggu ${n("menunggu")} · Berjalan ${n("dipinjam")} · Terlambat ${n("terlambat")} · Selesai ${n("dikembalikan")} · Ditolak ${n("ditolak")} · Total ${db.loans.length} transaksi.`,
          `Rincian urut dari transaksi terbaru · ${db.loans.length} transaksi (${qty} unit alat).`,
        ],
        columns: [
          { key: "no", label: "No", align: "center" },
          { key: "pjm", label: "No. PJM", align: "center" },
          { key: "tgl", label: "Tgl Pinjam", align: "center" },
          { key: "alat", label: "Alat / Barang" },
          { key: "pem", label: "Peminjam" },
          { key: "qty", label: "Qty", align: "center" },
          { key: "tgt", label: "Tenggat", align: "center" },
          { key: "st", label: "Status", align: "center" },
        ],
        rows: list.map((l, i) => [
          String(i + 1),
          l.code,
          dmy(l.borrowedAt),
          `${l.itemName} (${l.itemCode})`,
          l.borrowerName,
          String(l.qty),
          dmy(l.dueDate),
          statusLabel(l),
        ]),
        totalRow: ["", "TOTAL", "", "", "", String(qty), "", `${db.loans.length} transaksi`],
        notes: ["Status Terlambat dihitung otomatis bila tenggat terlewati dan alat belum dikembalikan."],
      };
    },
  },
  {
    id: "doc-logbook-lab",
    code: "ADM-DKV-08",
    roles: ["kaprog", "guru", "toolman"],
    name: "Logbook Penggunaan Lab",
    description: "Buku catatan guru dan siswa setiap sesi pelajaran praktik di ruangan.",
    category: "Sirklus & Peminjaman",
    badge: "live",
    build: (db, s) => {
      const fid = facFilter(db, s);
      const list = db.activities.filter((a) => !fid || a.facilityId === fid).sort((a, b) => b.date.localeCompare(a.date));
      return {
        title: "LOGBOOK PENGGUNAAN LAB",
        columns: [
          { key: "tgl", label: "Tanggal", align: "center" },
          { key: "jam", label: "Jam", align: "center" },
          { key: "ruang", label: "Ruangan" },
          { key: "kelas", label: "Kelas" },
          { key: "guru", label: "Guru Pengampu" },
          { key: "topik", label: "Topik / Kegiatan" },
          { key: "st", label: "Status", align: "center" },
        ],
        rows: list.map((a) => [
          dmy(a.date),
          a.time,
          roomName(db, a.facilityId),
          a.className,
          a.teacher,
          a.topic,
          a.status === "selesai" ? "Selesai" : a.status === "berjalan" ? "Berjalan" : "Terjadwal",
        ]),
        notes: [`${list.length} sesi praktik tercatat${fid ? " (terfilter ruangan)" : ""} · diisi otomatis dari modul Kegiatan Praktik.`],
      };
    },
  },
  {
    id: "doc-jadwal-maint",
    code: "ADM-DKV-10",
    roles: ["toolman"],
    name: "Jadwal Maintenance Berkala",
    description: "Agenda pemeriksaan hardware, pembersihan software/kabel, dan kalibrasi monitor.",
    category: "Perawatan & Perbaikan",
    badge: "template",
    build: (_db, s) => ({
      title: "JADWAL MAINTENANCE BERKALA",
      intro: [`Agenda perawatan rutin bengkel DKV · ${docPeriod(s)}`],
      columns: [
        { key: "no", label: "No", align: "center" },
        { key: "interval", label: "Interval", align: "center" },
        { key: "area", label: "Area / Alat" },
        { key: "keg", label: "Kegiatan Pemeriksaan" },
        { key: "pj", label: "Pelaksana", align: "center" },
        { key: "cat", label: "Catatan" },
      ],
      rows: [
        ["1", "Harian", "Seluruh ruangan", "Bersihkan debu meja, lantai, dan sisa kertas praktik", "Toolman + Piket", "Awal jam praktik"],
        ["2", "Harian", "PC & Monitor", "Cek nyala normal, tutup aplikasi berat, rapikan kabel", "Guru pengampu", "Selesai praktik"],
        ["3", "Mingguan", "Kamera & Lensa", "Bersihkan lensa, cek baterai, uji fungsi shutter", "Toolman", "Setiap Jumat"],
        ["4", "Mingguan", "Jaringan & Server", "Cek koneksi NAS, ruang penyimpanan, backup sementara", "Toolman", "Setiap Sabtu"],
        ["5", "Bulanan", "Printer / Cetak besar", "Kalibrasi warna, bersihkan head, periksa sisa tinta", "Toolman", "Minggu ke-1"],
        ["6", "Bulanan", "Kabel & Instalasi", "Periksa sambungan, stop kontak, MCB, dan jalur kabel", "Toolman + Teknisi", "Minggu ke-1"],
        ["7", "Triwulanan", "Seluruh alat", "Inventarisasi & pengujian fungsional menyeluruh", "Toolman + Kaprog", "Catat pada KIR (ADM-DKV-05)"],
        ["8", "Tahunan", "AC & Ventilasi", "Servis berkala, ganti filter, cek freon", "Teknisi luar", "Sesuai kontrak"],
      ],
      notes: ["Realisasi dicatat pada Kartu Kendali Perbaikan Alat (ADM-DKV-11) · jadwal ini untuk ditempel di ruangan."],
    }),
  },
  {
    id: "doc-penghapusan",
    code: "ADM-DKV-12",
    roles: ["kepsek", "ketua", "superadmin"],
    name: "Berita Acara Penghapusan Barang",
    description: "Dokumen resmi penghapusan aset yang sudah rusak berat atau tidak layak untuk audit sekolah.",
    category: "Perawatan & Perbaikan",
    badge: "live",
    build: (db, s) => {
      const list = db.items
        .filter((i) => i.condition === "rusak_berat")
        .sort((a, b) => a.acquired - b.acquired);
      const nilai = list.reduce((a, i) => a + i.price * i.stock, 0);
      return {
        title: "BERITA ACARA PENGHAPUSAN BARANG",
        intro: [`Aset pengajuan penghapusan per ${dmy(s.tanggalDokumen)} — disusun untuk verifikasi Kabeng & audit sekolah.`],
        columns: [
          { key: "no", label: "No", align: "center" },
          { key: "kode", label: "Kode", align: "center" },
          { key: "nama", label: "Nama Aset" },
          { key: "ruang", label: "Ruangan" },
          { key: "thn", label: "Tahun", align: "center" },
          { key: "nilai", label: "Nilai Perolehan", align: "right" },
          { key: "alasan", label: "Alasan" },
          { key: "st", label: "Status Verifikasi", align: "center" },
        ],
        rows: list.map((i, n) => [
          String(n + 1),
          i.code,
          i.name,
          roomName(db, i.facilityId),
          String(i.acquired),
          fmtIDR(i.price * i.stock),
          "Rusak berat / tidak layak pakai",
          "Menunggu verifikasi",
        ]),
        totalRow: ["", "", "", "", "JUMLAH", fmtIDR(nilai), "", ""],
        notes:
          list.length === 0
            ? ["Belum ada aset berstatus Rusak Berat — tidak ada penghapusan yang perlu diajukan."]
            : [`${list.length} aset diajukan · lampirkan Berita Acara Kerusakan/Kehilangan (ADM-TMN-06) bila kerusakan terjadi saat praktik.`],
      };
    },
  },
  {
    id: "doc-tata-tertib",
    code: "ADM-DKV-13",
    roles: ["guru", "kaprog", "toolman"],
    name: "Tata Tertib Pengguna Lab / Studio",
    description: "Aturan penggunaan bengkel dan studio bagi siswa maupun guru pengampu/praktikum.",
    category: "Tata Tertib & SOP",
    badge: "template",
    build: (_db, s) => ({
      title: "TATA TERTIB PENGGUNA LAB / STUDIO",
      intro: [`Berlaku untuk seluruh pengguna bengkel & studio DKV · ${docPeriod(s)}`],
      blocks: [
        {
          heading: "1 · Jam Operasional",
          lines: [
            "Senin–Jumat: 07.00–16.00 WIB mengikuti jadwal pelajaran praktik.",
            "Sabtu: 08.00–12.00 WIB khusus kegiatan TeFa dan ekstrakurikuler.",
            "Di luar jam operasional wajib izin tertulis kepada Kepala Bengkel.",
          ],
        },
        {
          heading: "2 · Kewajiban Pengguna",
          lines: [
            "Gunakan identitas siswa dan isi Buku / Formulir Peminjaman Alat (ADM-DKV-07) sebelum mengambil alat.",
            "Pelajari SOP Penggunaan Alat Spesifik (ADM-DKV-14) sebelum mengoperasikan alat berteknologi tinggi.",
            "Rapikan alat, matikan listrik, dan buang sampah pada tempatnya setelah selesai.",
            "Makan serta minum berada di luar area praktik; dilarang membawa makanan ke meja kerja.",
          ],
        },
        {
          heading: "3 · K3 & Tanggung Jawab",
          lines: [
            "Kenali lokasi APAR dan jalur evakuasi sesuai Poster K3 (ADM-DKV-15).",
            "Kerusakan atau kehilangan alat wajib dilaporkan maksimal 1×24 jam (ADM-TMN-06).",
            "Pelanggaran pertama berupa teguran tertulis; pelanggaran berikutnya berupa skorsing penggunaan lab.",
          ],
        },
      ],
      notes: ["Dokumen template — pejabat penanggung jawab mengikuti pengaturan dokumen (kop & tanda tangan)."],
    }),
  },
  {
    id: "doc-sop-alat",
    code: "ADM-DKV-14",
    roles: ["toolman", "guru"],
    name: "SOP Penggunaan Alat Spesifik",
    description: "Ringkasan prosedur aman alat khusus: foto, podcast, mesin cetak besar, dan PC.",
    category: "Tata Tertib & SOP",
    badge: "live",
    build: (_db, s) => ({
      title: "SOP PENGGUNAAN ALAT SPESIFIK",
      intro: [`Prosedur aman per alat khusus · penanggung jawab teknis: ${s.toolman} · ${docPeriod(s)}`],
      blocks: [
        {
          heading: "A · Kamera & Pemotretan",
          lines: [
            "1. Periksa baterai, lensa, dan kartu memori sebelum alat keluar dari gudang.",
            "2. Gunakan tali pengaman (strap) saat memotret dalam posisi berdiri.",
            "3. Sesuaikan pengaturan manual dengan kondisi cahaya; jangan menyentuh permukaan lensa dengan tangan.",
            "4. Kembalikan alat lengkap dalam tas beserta aksesori setelah sesi selesai.",
          ],
        },
        {
          heading: "B · Podcast / Audio",
          lines: [
            "1. Uji mikrofon, kabel XLR/USB, dan headphone sebelum sesi direkam.",
            "2. Atur level input pada software rekaman terlebih dahulu untuk menghindari clipping.",
            "3. Rekam 5 detik ruang hening sebagai ambience check sebelum mulai.",
            "4. Matikan perangkat dan rapikan kabel setelah sesi berakhir.",
          ],
        },
        {
          heading: "C · Mesin Cetak Besar",
          lines: [
            "1. Gunakan masker saat membersihkan head/tinta; pastikan ruangan berventilasi baik.",
            "2. Pastikan kertas/roll sesuai spesifikasi dan bebas lipatan bekas.",
            "3. Lakukan uji cetak 1 lembar (nozzle check) sebelum produksi massal.",
            "4. Tutup mesin dan buang sisa kaset/tinta pada tempatnya.",
          ],
        },
        {
          heading: "D · PC / Editing",
          lines: [
            "1. Login menggunakan akun masing-masing; dilarang memakai akun pengguna lain.",
            "2. Simpan file kerja pada folder jurusan (NAS), bukan di drive lokal C:.",
            "3. Tutup aplikasi berat (After Effects, Blender) dengan benar setelah selesai.",
            "4. Laporkan crash/BSOD kepada Toolman; dilarang memasang software sendiri.",
          ],
        },
      ],
      notes: ["Gabungkan dengan SOP umum bengkel pada tab SOP Bengkel DKV · versi ringkas untuk dinding ruangan."],
    }),
  },
  {
    id: "doc-poster-k3",
    code: "ADM-DKV-15",
    roles: ["toolman", "guru"],
    name: "Poster / Rambu K3 dan Jalur Evakuasi",
    description: "Panduan rambu keselamatan: listrik, ergonomi, bahan kimia/tinta, APAR, dan jalur evakuasi.",
    category: "Tata Tertib & SOP",
    badge: "template",
    build: (_db, s) => ({
      title: "POSTER / RAMBU K3 DAN JALUR EVAKUASI",
      intro: [`Cetak A3/A2 dan tempel pada setiap ruangan · ${docPeriod(s)}`],
      blocks: [
        {
          heading: "⚠ Rambu Peringatan",
          lines: [
            "Waspada listrik tegangan tinggi pada area mesin cetak dan server.",
            "Gunakan APD saat membersihkan mesin: masker dan sarung tangan.",
            "Tinta/solvent mudah terbakar — jauhkan dari sumber api dan percikan.",
          ],
        },
        {
          heading: "✖ Rambu Larangan",
          lines: [
            "Dilarang makan dan minum di area praktik.",
            "Dilarang membuka casing PC atau mesin tanpa izin Toolman.",
            "Dilarang mengoperasikan alat tanpa pendampingan guru pengampu.",
          ],
        },
        {
          heading: "🧯 APAR & Pemadam Kebakaran",
          lines: [
            "APAR CO2 tersimpan di depan pintu utama bengkel dan di dekat studio foto.",
            "Urutan pemakaian: cabut pin → arahkan ke sumber api → tekan handle.",
            "Untuk panel listrik gunakan APAR CO2; jangan menyiram air pada panel aktif.",
          ],
        },
        {
          heading: "🏃 Jalur Evakuasi & Titik Kumpul",
          lines: [
            "Jalur keluar: pintu depan bengkel → koridor barat → lapangan upacara.",
            "Titik kumpul: area lambang sekolah di depan aula.",
            "Guru pengampu menghitung absent siswa per kelas di titik kumpul.",
          ],
        },
      ],
      notes: ["Pasangkan dengan Dokumen SOP & Tata Tertib Dinding Bengkel (ADM-TMN-08)."],
    }),
  },
  {
    id: "doc-katalog-tefa",
    code: "ADM-DKV-16",
    roles: ["ketua", "guru"],
    name: "Katalog Produk & Daftar Harga Jasa TeFa",
    description: "Daftar produk desain, cetak, sablon, pas foto, merchandise, dan layanan produksi sekolah.",
    category: "BHP Produksi / TeFa",
    badge: "template",
    build: (_db, s) => ({
      title: "KATALOG PRODUK & DAFTAR HARGA JASA TEFA",
      intro: [`Produk & jasa Teaching Factory DKV · ${docPeriod(s)}`],
      columns: [
        { key: "no", label: "No", align: "center" },
        { key: "produk", label: "Produk / Jasa" },
        { key: "spec", label: "Spesifikasi" },
        { key: "sat", label: "Satuan", align: "center" },
        { key: "harga", label: "Harga (Rp)", align: "right" },
        { key: "ket", label: "Keterangan" },
      ],
      rows: [
        ["1", "Cetak digital A4", "Full color, HVS 120 gsm", "lembar", "1.500", "Minimal 10 lembar"],
        ["2", "Cetak digital A3", "Full color, HVS 120 gsm", "lembar", "3.000", "Minimal 10 lembar"],
        ["3", "Sablon kaos", "Plastisol, 1–4 warna", "potong", "35.000", "Minimal 12 potong"],
        ["4", "Sticker cutting", "Vinyl warna, ukuran bebas", "m²", "45.000", "Desain dari sekolah"],
        ["5", "Pas foto 3×4", "Cetak glossy", "lembar", "5.000", "Per 8 lembar"],
        ["6", "Desain poster", "Termasuk 2× revisi", "desain", "75.000", "File siap cetak"],
        ["7", "Merchandise (mug/tote)", "Sablon 1 sisi", "potong", "40.000", "Minimal 10 potong"],
        ["8", "Jasa fotografi acara", "2 jam, 50 foto teredit", "sesi", "350.000", "Termasuk transport"],
      ],
      notes: ["Harga contoh untuk pembelajaran TeFa — sesuaikan dengan kebijakan & pelaporan keuangan sekolah."],
    }),
  },
  {
    id: "doc-jobsheet-tefa",
    code: "ADM-DKV-17",
    roles: ["ketua", "guru"],
    name: "Formulir Order Kerja (Job Sheet TeFa)",
    description: "Pencatatan pesanan masuk, spesifikasi, deadline, PIC dosen/guru, dan cek Quality Control (QC).",
    category: "BHP Produksi / TeFa",
    badge: "template",
    build: (_db, s) => ({
      title: "FORMULIR ORDER KERJA (JOB SHEET TEFA)",
      intro: [`Diisi saat pesanan masuk · ${docPeriod(s)}`],
      columns: [
        { key: "no", label: "No", align: "center" },
        { key: "tgl", label: "Tanggal", align: "center" },
        { key: "pel", label: "Pelanggan / Kelas" },
        { key: "jenis", label: "Jenis Order" },
        { key: "spec", label: "Spesifikasi" },
        { key: "deadline", label: "Deadline", align: "center" },
        { key: "qc", label: "QC (✓/✗)", align: "center" },
        { key: "st", label: "Status", align: "center" },
      ],
      rows: Array.from({ length: 10 }, (_, i) => [String(i + 1), "", "", "", "", "", "", ""]),
      notes: ["Arsipkan ke Buku Kas / Laporan Keuangan TeFa (ADM-DKV-18) setelah pesanan selesai dan lulus QC."],
    }),
  },
  {
    id: "doc-kas-tefa",
    code: "ADM-DKV-18",
    roles: ["ketua", "kepsek"],
    name: "Buku Kas / Laporan Keuangan TeFa",
    description: "Rekap pemasukan order, pengeluaran bahan/listrik/jasa, dan saldo keuntungan produksi.",
    category: "BHP Produksi / TeFa",
    badge: "template",
    build: (_db, s) => ({
      title: "BUKU KAS / LAPORAN KEUANGAN TEFA",
      intro: [`Saldo dihitung manual: Saldo = Saldo sebelumnya + Masuk − Keluar · ${docPeriod(s)}`],
      columns: [
        { key: "no", label: "No", align: "center" },
        { key: "tgl", label: "Tanggal", align: "center" },
        { key: "uraian", label: "Uraian" },
        { key: "jenis", label: "Jenis", align: "center" },
        { key: "ref", label: "Kode Ref.", align: "center" },
        { key: "jml", label: "Jumlah (Rp)", align: "right" },
        { key: "saldo", label: "Saldo (Rp)", align: "right" },
      ],
      rows: Array.from({ length: 10 }, (_, i) => [String(i + 1), "", "", "", "", "", ""]),
      notes: ["Lampirkan bukti transaksi (Job Sheet & kuitansi) · disetujui Kepala Bengkel pada akhir bulan."],
    }),
  },
  {
    id: "doc-tuk",
    code: "ADM-DKV-19",
    roles: ["kepsek", "kaprog"],
    name: "Dokumen Verifikasi Tempat Uji Kompetensi (TUK)",
    description: "Daftar verifikasi ruangan dan aset sesuai standar LSP atau DUDI untuk uji (terhubung data live).",
    category: "KB & Sertifikasi KK/LKS",
    badge: "template",
    build: (_db, s) => ({
      title: "DOKUMEN VERIFIKASI TEMPAT UJI KOMPETENSI (TUK)",
      intro: [`Checklist verifikasi LSP/DUDI · ${docPeriod(s)}`],
      columns: [
        { key: "no", label: "No", align: "center" },
        { key: "aspek", label: "Aspek Verifikasi" },
        { key: "elemen", label: "Elemen yang Diperiksa" },
        { key: "st", label: "Status (✓/!)", align: "center" },
        { key: "cat", label: "Catatan Verifikator" },
      ],
      rows: [
        ["1", "Ruangan & Sarana", "Ruang uji, area peserta, papan tulis, pencahayaan memadai", "", ""],
        ["2", "Peralatan Praktik", "PC/kamera sesuai spesifikasi LKS, tersedia unit cadangan", "", ""],
        ["3", "Perangkat Lunak", "Lisensi aktif, versi sama dengan LKS, bebas bug", "", ""],
        ["4", "Sumber Daya Manusia", "Asesor terverifikasi, pengawas ruangan, teknisi pendamping", "", ""],
        ["5", "Administrasi", "Jadwal uji, daftar peserta, berita acara & form siap", "", ""],
        ["6", "K3 & Darurat", "APAR, jalur evakuasi, dan kotak P3K tersedia", "", ""],
      ],
      notes: ["Data aset dicocokkan dengan Buku Induk Inventaris (ADM-DKV-04) · arsipkan berkas verifikasi untuk audit LSP/DUDI."],
    }),
  },
  {
    id: "doc-ukk",
    code: "ADM-DKV-20",
    roles: ["kepsek", "kaprog", "toolman"],
    name: "Berita Acara Kesediaan Alat UKK / LKS",
    description: "Pernyataan kesediaan teknisi, software bebas bug, dan unit komputer/PC/kamera untuk mengikuti ujian.",
    category: "KB & Sertifikasi KK/LKS",
    badge: "live",
    build: (db, s) => {
      const list = db.items
        .filter((i) => i.condition === "baik" && i.available > 0)
        .sort((a, b) => a.name.localeCompare(b.name));
      const teknisi = db.users.filter((u) => u.role === "toolman" && u.active).map((u) => u.name).join(", ") || "—";
      return {
        title: "BERITA ACARA KESEDIAAN ALAT UKK / LKS",
        intro: [`Daftar unit layak uji per ${dmy(s.tanggalDokumen)} · teknisi pendamping: ${teknisi}.`],
        columns: [
          { key: "no", label: "No", align: "center" },
          { key: "kode", label: "Kode", align: "center" },
          { key: "alat", label: "Alat / Unit" },
          { key: "ruang", label: "Ruangan" },
          { key: "stok", label: "Stok", align: "center" },
          { key: "sedia", label: "Tersedia", align: "center" },
          { key: "kond", label: "Kondisi", align: "center" },
          { key: "siap", label: "Kesiapan", align: "center" },
        ],
        rows: list.map((i, n) => [
          String(n + 1),
          i.code,
          i.name,
          roomName(db, i.facilityId),
          String(i.stock),
          String(i.available),
          CONDITION_LABEL[i.condition],
          i.available >= i.stock ? "Siap penuh" : `Siap ${i.available} unit`,
        ]),
        notes: [
          `${list.length} unit kondisi Baik tersedia untuk mengikuti ujian · software wajib diverifikasi lisensi (ADM-DKV-21).`,
        ],
      };
    },
  },
  {
    id: "doc-lisensi",
    code: "ADM-DKV-21",
    roles: ["toolman", "superadmin"],
    name: "Daftar Lisensi Software & Akun Digital",
    description: "Rekap nama software, tipe lisensi, masa berlaku, dan lokasi simpan kredensial software desain di cloud/lokal.",
    category: "Manajemen Aset Digital",
    badge: "template",
    build: (_db, s) => ({
      title: "DAFTAR LISENSI SOFTWARE & AKUN DIGITAL",
      intro: [`Inventaris lisensi desain & produksi DKV · ${docPeriod(s)}`],
      columns: [
        { key: "no", label: "No", align: "center" },
        { key: "sw", label: "Software / Layanan" },
        { key: "vendor", label: "Vendor", align: "center" },
        { key: "tipe", label: "Tipe Lisensi", align: "center" },
        { key: "berlaku", label: "Masa Berlaku", align: "center" },
        { key: "jml", label: "Jumlah", align: "center" },
        { key: "pj", label: "Penanggung Jawab" },
      ],
      rows: [
        ["1", "Adobe Creative Cloud", "Adobe", "Team (CT)", "Tahunan", "10 seat", "Toolman"],
        ["2", "CorelDRAW Graphics Suite", "Corel", "Education", "Tahunan", "5 seat", "Guru DKV"],
        ["3", "Autodesk Education (3ds Max/Maya)", "Autodesk", "Education", "Tahunan", "15 seat", "Guru Animasi"],
        ["4", "Microsoft 365 A1", "Microsoft", "Institusional", "Berkelanjutan", "40 akun", "Admin TIK"],
        ["5", "Blender", "Blender Foundation", "Open source", "Tanpa batas", "40 seat", "Guru Multimedia"],
        ["6", "DaVinci Resolve", "Blackmagic Design", "Studio (free)", "Tanpa batas", "10 seat", "Guru Multimedia"],
        ["7", "Canva Education", "Canva", "Education", "Tahunan", "40 akun", "Guru DKV"],
        ["8", "Koleksi font & aset stok", "Komunitas", "Royalty-free", "Bervariasi", "—", "Toolman"],
      ],
      notes: ["Kredensial akun disimpan pada pengelola kata sandi sekolah — jangan mencetaknya pada dokumen ini."],
    }),
  },
  {
    id: "doc-backup-log",
    code: "ADM-DKV-22",
    roles: ["toolman", "superadmin"],
    name: "Logbook Backup Data & Arsip Karya Siswa",
    description: "Jadwal pencadangan file server (NAS) serta konsolidasi portofolio/arsip karya siswa per jurusan.",
    category: "Manajemen Aset Digital",
    badge: "template",
    build: (_db, s) => ({
      title: "LOGBOOK BACKUP DATA & ARSIP KARYA SISWA",
      intro: [`Jadwal pencadangan & arsip karya · ${docPeriod(s)}`],
      columns: [
        { key: "no", label: "No", align: "center" },
        { key: "tgl", label: "Tanggal / Jadwal", align: "center" },
        { key: "jenis", label: "Jenis Cadangan", align: "center" },
        { key: "objek", label: "Objek / Berkas" },
        { key: "pj", label: "Petugas", align: "center" },
        { key: "media", label: "Media Penyimpanan" },
        { key: "st", label: "Status", align: "center" },
      ],
      rows: [
        ["1", "Setiap Jumat 16.00", "Mingguan", "File server bengkel (NAS) — dokumen & presensi", "Toolman", "NAS-01 + HDD eksternal", "Terjadwal"],
        ["2", "Awal bulan", "Bulanan", "Arsip karya siswa per jurusan (folder tahun ajaran)", "Guru pengampu", "Cloud jurusan", "Terjadwal"],
        ["3", "Setelah TeFa besar", "Per kejadian", "File proyek TeFa, hasil cetak & desain final", "Ketua TeFa", "Cloud + flashdisk", "Terjadwal"],
        ["4", "Akhir semester", "Semesteran", "Snapshot data DKV-WLMS + portofolio lengkap", "Admin & Toolman", "NAS-01", "Terjadwal"],
        ...Array.from({ length: 4 }, (_, i) => [String(i + 5), "", "", "", "", "", ""]),
      ],
      notes: ["Tandai status (Selesai/Gagal) setiap pelaksanaan · cadangan terakhir disimpan di luar lokasi bengkel."],
    }),
  },
  {
    id: "doc-pelatihan",
    code: "ADM-DKV-23",
    roles: ["kepsek", "kaprog"],
    name: "Catatan Pelatihan / Magang & Sertifikasi Guru",
    description: "Rekap pelatihan guru baru, sertifikasi kompetensi (BNSP), dan magang industri (DUDI) guru DKV.",
    category: "Pengembangan SDM",
    badge: "template",
    build: (_db, s) => ({
      title: "CATATAN PELATIHAN / MAGANG & SERTIFIKASI GURU",
      intro: [`Pengembangan kompetensi pendidik DKV · ${docPeriod(s)}`],
      columns: [
        { key: "no", label: "No", align: "center" },
        { key: "keg", label: "Kegiatan / Pelatihan" },
        { key: "peny", label: "Penyelenggara", align: "center" },
        { key: "thn", label: "Tahun", align: "center" },
        { key: "peserta", label: "Peserta", align: "center" },
        { key: "sert", label: "Sertifikat", align: "center" },
        { key: "ket", label: "Catatan" },
      ],
      rows: [
        ["1", "Pelatihan Adobe Creative Educator", "Adobe Indonesia", "2025", "4 Guru", "Ya", "Daring 6 jam"],
        ["2", "Magang Industri Desain Grafis", "Studio DUDI Majalengka", "2025", "2 Guru", "Ya", "2 minggu"],
        ["3", "Sertifikasi Kompetensi (BNSP) Pengajar", "LSP P1 DKV", "2026", "3 Guru", "Ya", "Menunggu jadwal"],
        ["4", "Workshop Podcast & Videografi", "Komunitas Podcast Jabar", "2026", "3 Guru", "Ya", "Luring"],
        ["5", "Pelatihan K3 Laboratorium", "Dinas Ketenagakerjaan", "2025", "1 Toolman", "Wajib", "Berlaku 2 tahun"],
        ["6", "Pelatihan Pengelolaan TeFa", "Dikmenjur Kemendikbud", "2026", "Kabeng + Kaprog", "Ya", "Implementasi kurikulum"],
      ],
      notes: ["Lampirkan sertifikat dan daftar hadir pada arsip masing-masing guru."],
    }),
  },
  {
    id: "doc-struktur",
    code: "ADM-DKV-24",
    name: "Struktur Organisasi & Tugas Bengkel DKV",
    description: "Bagan susunan Kabeng, Kaprog, Teknisi/Toolman, pengawas TeFa, K3, dan asisten/petugas.",
    category: "Pengembangan SDM",
    badge: "template",
    build: (_db, s) => ({
      title: "STRUKTUR ORGANISASI & TUGAS BENGKEL DKV",
      intro: [`Susunan & pembagian tugas mengikuti pejabat pada pengaturan dokumen · ${docPeriod(s)}`],
      blocks: [
        {
          heading: "1 · Pimpinan Sekolah",
          lines: [
            `Kepala Sekolah: ${s.kepsek}`,
            "Menetapkan kebijakan bengkel serta menandatangani berita acara penghapusan & laporan tahunan.",
          ],
        },
        {
          heading: "2 · Kepala Program DKV (Kaprog)",
          lines: [
            "Menyusun jadwal praktik, piket kebersihan, dan mengawasi ketepatan waktu kegiatan kelas.",
            "Mengevaluasi pelaksanaan kegiatan praktik per kelas (lihat ADM-DKV-03 & ADM-DKV-11).",
          ],
        },
        {
          heading: "3 · Kepala Bengkel / Kabeng",
          lines: [
            `Penanggung jawab operasional bengkel: ${s.kabeng}`,
            "Menyetujui RAB bahan & alat, memimpin TeFa, dan menerima laporan bulanan toolman.",
          ],
        },
        {
          heading: "4 · Toolman / Teknisi Bengkel",
          lines: [
            `Pelaksana teknis: ${s.toolman}`,
            "Perawatan alat, pengelolaan peminjaman & stok bahan, K3, serta penulisan jurnal harian (ADM-TMN-02).",
          ],
        },
        {
          heading: "5 · Guru Pengampu & Asisten",
          lines: [
            "Mengoperasikan alat sesuai SOP (ADM-DKV-14), mencatat sesi praktik, dan mendampingi siswa.",
            "Asisten/staf membantu inventarisasi, pencatatan mutasi bahan, dan kebersihan ruangan.",
          ],
        },
      ],
      notes: ["Struktur ini mengikuti pejabat yang diisi pada panel Pengaturan dokumen — ubah bila terjadi pergantian."],
    }),
  },
  {
    id: "doc-tmn-pinjam",
    code: "ADM-TMN-01",
    roles: ["toolman"],
    name: "Buku / Log Peminjaman Alat (Toolman)",
    description: "Catatan nama peminjam, keperluan, jenis alat, waktu pinjam/kembali, serta kondisi alat sebelum dan sesudah dipakai.",
    category: "Administrasi Toolman",
    badge: "live",
    build: (db, s) => {
      const fid = facFilter(db, s);
      const list = db.loans
        .filter((l) => !fid || l.facilityId === fid)
        .sort((a, b) => b.borrowedAt.localeCompare(a.borrowedAt));
      return {
        title: "BUKU / LOG PEMINJAMAN ALAT (TOOLMAN)",
        intro: [`Salinan kerja toolman · ${docPeriod(s)}${fid ? " · terfilter ruangan" : ""}`],
        columns: [
          { key: "no", label: "No", align: "center" },
          { key: "tgl", label: "Tgl Pinjam", align: "center" },
          { key: "alat", label: "Alat / Kode" },
          { key: "pem", label: "Peminjam (Peran)" },
          { key: "kep", label: "Keperluan" },
          { key: "qty", label: "Qty", align: "center" },
          { key: "tgt", label: "Tenggat", align: "center" },
          { key: "kmb", label: "Kembali", align: "center" },
          { key: "kond", label: "Kondisi Alat", align: "center" },
          { key: "st", label: "Status", align: "center" },
        ],
        rows: list.map((l, n) => {
          const item = db.items.find((i) => i.id === l.itemId);
          return [
            String(n + 1),
            dmy(l.borrowedAt),
            `${l.itemName} (${l.itemCode})`,
            `${l.borrowerName} (${ROLE_LABEL[l.borrowerRole]})`,
            l.purpose,
            String(l.qty),
            dmy(l.dueDate),
            l.returnedAt ? dmy(l.returnedAt) : "—",
            item ? CONDITION_LABEL[item.condition] : "—",
            statusLabel(l),
          ];
        }),
        notes: [
          `${list.length} transaksi · ${list.filter((l) => l.status === "dikembalikan").length} selesai · ${list.filter((l) => l.status === "dipinjam" || l.status === "terlambat").length} masih berjalan. Kondisi alat dicatat sesuai keadaan terakhir pada inventaris.`,
        ],
      };
    },
  },
  {
    id: "doc-tmn-jurnal",
    code: "ADM-TMN-02",
    roles: ["toolman"],
    name: "Buku / Jurnal Harian Toolman",
    description: "Catatan aktivitas harian teknisi di tiap ruangan: instalasi software/hardware, pemasangan alat praktik, pemberian alat bantu, dan K3.",
    category: "Administrasi Toolman",
    badge: "live",
    build: (db, s) => {
      const fid = facFilter(db, s);
      const rows: string[][] = [];
      for (const l of db.loans) {
        if (fid && l.facilityId !== fid) continue;
        rows.push([dmy(l.borrowedAt), `Pinjam ${l.itemName}`, "Peminjaman", `${l.borrowerName} · ${l.purpose}`]);
        if (l.returnedAt) rows.push([dmy(l.returnedAt), `Kembali ${l.itemName}`, "Peminjaman", l.borrowerName]);
      }
      for (const m of db.maintenance) {
        if (fid && m.facilityId !== fid) continue;
        rows.push([dmy(m.scheduledAt), `${m.code} · ${m.title}`, "Perawatan", `${m.technician} · ${m.status === "selesai" ? "Selesai" : m.status === "dikerjakan" ? "Dikerjakan" : "Terjadwal"}`]);
      }
      for (const g of db.log) rows.push([dmy(g.time.slice(0, 10)), g.action, "Sistem", g.actor]);
      rows.sort((a, b) => b[0].split("/").reverse().join("-").localeCompare(a[0].split("/").reverse().join("-")));
      const top = rows.slice(0, 30);
      return {
        title: "BUKU / JURNAL HARIAN TOOLMAN",
        intro: [`30 aktivitas terakhir · ${docPeriod(s)}`],
        columns: [
          { key: "no", label: "No", align: "center" },
          { key: "tgl", label: "Tanggal", align: "center" },
          { key: "keg", label: "Kegiatan" },
          { key: "sum", label: "Sumber", align: "center" },
          { key: "ket", label: "Keterangan" },
        ],
        rows: top.map((r, n) => [String(n + 1), r[0], r[1], r[2], r[3]]),
        notes: ["Jurnal digabung otomatis dari peminjaman, work order, dan riwayat sistem DKV-WLMS."],
      };
    },
  },
  {
    id: "doc-tmn-kendali",
    code: "ADM-TMN-03",
    roles: ["toolman"],
    name: "Kartu Kendali / Riwayat Perawatan Alat",
    description: "Riwayat perawatan per unit/PC: tanggal servis, keluhan, komponen diganti, instalasi software/hardware, dan status.",
    category: "Administrasi Toolman",
    badge: "live",
    build: (db, s) => {
      const fid = facFilter(db, s);
      const list = db.maintenance
        .filter((m) => !fid || m.facilityId === fid)
        .sort((a, b) => a.facilityId.localeCompare(b.facilityId) || b.scheduledAt.localeCompare(a.scheduledAt));
      const biaya = list.filter((m) => m.status !== "terjadwal").reduce((a, m) => a + m.cost, 0);
      return {
        title: "KARTU KENDALI / RIWAYAT PERAWATAN ALAT",
        intro: [`Kelompokkan per unit/ruangan · ${docPeriod(s)}`],
        columns: [
          { key: "no", label: "No", align: "center" },
          { key: "ruang", label: "Unit / Ruangan" },
          { key: "tgl", label: "Tgl Servis", align: "center" },
          { key: "uraian", label: "Keluhan / Uraian Perawatan" },
          { key: "tek", label: "Teknisi", align: "center" },
          { key: "st", label: "Status", align: "center" },
          { key: "biaya", label: "Biaya", align: "right" },
        ],
        rows: list.map((m, n) => [
          String(n + 1),
          roomName(db, m.facilityId),
          dmy(m.scheduledAt),
          m.title,
          m.technician,
          m.status === "selesai" ? "Selesai" : m.status === "dikerjakan" ? "Dikerjakan" : "Terjadwal",
          fmtIDR(m.cost),
        ]),
        totalRow: ["", "", "", "", "", "REALISASI", fmtIDR(biaya)],
        notes: ["Riwayat perawatan per unit · cocokkan dengan Kartu Kendali Perbaikan Alat (ADM-DKV-11)."],
      };
    },
  },
  {
    id: "doc-tmn-dir",
    code: "ADM-TMN-04",
    roles: ["toolman"],
    name: "Daftar Inventaris Ruangan (DIR)",
    description: "Daftar seluruh aset tetap di dalam tiap unit (PC, kamera, meja, AC) beserta kode barang dan kondisi (Baik/Rusak).",
    category: "Administrasi Toolman",
    badge: "live",
    build: (db, s) => {
      const fid = facFilter(db, s);
      const list = db.items
        .filter((i) => !fid || i.facilityId === fid)
        .sort((a, b) => a.facilityId.localeCompare(b.facilityId) || a.code.localeCompare(b.code));
      const ruang = new Set(list.map((i) => i.facilityId)).size;
      return {
        title: "DAFTAR INVENTARIS RUANGAN (DIR)",
        intro: [`Seluruh aset tetap per unit · ${docPeriod(s)}${fid ? " · terfilter ruangan" : ""}`],
        columns: [
          { key: "no", label: "No", align: "center" },
          { key: "ruang", label: "Ruangan" },
          { key: "kode", label: "Kode Barang", align: "center" },
          { key: "nama", label: "Nama Aset" },
          { key: "kat", label: "Kategori" },
          { key: "kond", label: "Kondisi", align: "center" },
          { key: "stok", label: "Stok", align: "center" },
          { key: "sedia", label: "Tersedia", align: "center" },
          { key: "thn", label: "Tahun", align: "center" },
        ],
        rows: list.map((i, n) => [
          String(n + 1),
          roomName(db, i.facilityId),
          i.code,
          i.name,
          i.category,
          CONDITION_LABEL[i.condition],
          String(i.stock),
          String(i.available),
          String(i.acquired),
        ]),
        notes: [`${list.length} aset pada ${ruang} ruangan · kondisi (Baik/Rusak) mengikuti data inventaris terkini.`],
      };
    },
  },
  {
    id: "doc-tmn-bhp",
    code: "ADM-TMN-05",
    roles: ["toolman"],
    name: "Buku Mutasi & Stok Bahan (BHP)",
    description: "Catatan keluar-masuk bahan habis pakai (kertas, tinta kertas foto, art paper, lakban, dll) beserta stok real-time.",
    category: "Administrasi Toolman",
    badge: "live",
    build: (db, s) => {
      const list = [...db.materials].sort((a, b) => a.name.localeCompare(b.name));
      const nilai = list.reduce((a, m) => a + m.stock * m.price, 0);
      const menipis = list.filter((m) => m.stock < m.minStock).length;
      return {
        title: "BUKU MUTASI & STOK BAHAN (BHP)",
        intro: [`Posisi stok real-time per ${dmy(s.tanggalDokumen)} · ${docPeriod(s)}`],
        columns: [
          { key: "no", label: "No", align: "center" },
          { key: "bahan", label: "Bahan Habis Pakai" },
          { key: "kat", label: "Kategori" },
          { key: "sat", label: "Satuan", align: "center" },
          { key: "stok", label: "Stok", align: "center" },
          { key: "min", label: "Minimum", align: "center" },
          { key: "sel", label: "Selisih", align: "center" },
          { key: "harga", label: "Harga Satuan", align: "right" },
          { key: "nilai", label: "Nilai Stok", align: "right" },
          { key: "lok", label: "Lokasi" },
          { key: "st", label: "Status", align: "center" },
        ],
        rows: list.map((m, n) => [
          String(n + 1),
          m.name,
          m.category,
          m.unit,
          String(m.stock),
          String(m.minStock),
          String(m.stock - m.minStock),
          fmtIDR(m.price),
          fmtIDR(m.stock * m.price),
          m.location || "—",
          m.stock === 0 ? "Habis" : m.stock < m.minStock ? "Menipis" : "Aman",
        ]),
        totalRow: ["", "", "", "", "", "", "", "", fmtIDR(nilai), "TOTAL PERSEDIAAN", ""],
        notes: [`${list.length} jenis bahan · ${menipis} di bawah minimum · mutasi harian dicatat pada modul Stok Bahan.`],
      };
    },
  },
  {
    id: "doc-tmn-kerusakan",
    code: "ADM-TMN-06",
    roles: ["toolman"],
    name: "Berita Acara Kerusakan / Kehilangan",
    description: "Dokumen resmi pelaporan kerusakan atau kehilangan saat praktik, lengkap dengan tanda tangan saksi, penanggung jawab.",
    category: "Administrasi Toolman",
    badge: "live",
    build: (db, s) => {
      const list = db.items
        .filter((i) => i.condition === "rusak_berat")
        .sort((a, b) => a.name.localeCompare(b.name));
      return {
        title: "BERITA ACARA KERUSAKAN / KEHILANGAN",
        intro: [`Pelaporan resmi kejadian saat praktik per ${dmy(s.tanggalDokumen)} · saksi & penanggung jawab menandatangani di bawah.`],
        columns: [
          { key: "no", label: "No", align: "center" },
          { key: "kode", label: "Kode", align: "center" },
          { key: "nama", label: "Nama Aset" },
          { key: "ruang", label: "Ruangan" },
          { key: "thn", label: "Tahun", align: "center" },
          { key: "nilai", label: "Nilai", align: "right" },
          { key: "kond", label: "Kondisi", align: "center" },
          { key: "jenis", label: "Jenis Laporan", align: "center" },
        ],
        rows: list.map((i, n) => [
          String(n + 1),
          i.code,
          i.name,
          roomName(db, i.facilityId),
          String(i.acquired),
          fmtIDR(i.price * i.stock),
          CONDITION_LABEL[i.condition],
          "Kerusakan berat",
        ]),
        notes:
          list.length === 0
            ? ["Belum ada aset berstatus Rusak Berat · untuk kehilangan, salin format ini dan isi Jenis Laporan = Kehilangan."]
            : [`${list.length} kejadian tercatat · untuk kehilangan ubah Jenis Laporan menjadi Kehilangan dan lampirkan keterangan saksi.`],
      };
    },
  },
  {
    id: "doc-tmn-laporan",
    code: "ADM-TMN-07",
    roles: ["toolman", "kepsek"],
    name: "Laporan Bulanan / Semesteran Toolman",
    description: "Rekapitulasi pemeliharaan alat, stok bahan habis pakai, kondisi BHP, dan usulan pengadaan yang diserahkan ke Kabeng.",
    category: "Administrasi Toolman",
    badge: "live",
    build: (db, s) => {
      const bulan = s.tanggalDokumen.slice(0, 7);
      const namaBulan = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
      const idx = Number(bulan.slice(5, 7)) - 1;
      const pinjamBulan = db.loans.filter((l) => l.borrowedAt.slice(0, 7) === bulan);
      const kembaliBulan = db.loans.filter((l) => l.returnedAt && l.returnedAt.slice(0, 7) === bulan);
      const telat = kembaliBulan.filter((l) => l.returnedAt! > l.dueDate).length;
      const woBulan = db.maintenance.filter((m) => m.scheduledAt.slice(0, 7) === bulan);
      const woSelesai = woBulan.filter((m) => m.status === "selesai").length;
      const biayaBulan = woBulan.filter((m) => m.status !== "terjadwal").reduce((a, m) => a + m.cost, 0);
      const menipis = db.materials.filter((m) => m.stock < m.minStock).sort((a, b) => a.stock - a.minStock - (b.stock - b.minStock));
      const rusak = db.items.filter((i) => i.condition !== "baik");
      const nilaiRusak = rusak.reduce((a, i) => a + i.price * i.stock, 0);
      return {
        title: "LAPORAN BULANAN / SEMESTERAN TOOLMAN",
        intro: [`Diserahkan kepada Kepala Bengkel · ${docPeriod(s)}`],
        blocks: [
          {
            heading: "1 · Periode Laporan",
            lines: [`Bulan berjalan: ${namaBulan[idx]} ${bulan.slice(0, 4)}`, `Semester ${s.semester} · Tahun Ajaran ${s.tahunAjaran} · disusun per ${dmy(s.tanggalDokumen)}`],
          },
          {
            heading: "2 · Peminjaman Alat",
            lines: [
              `Dipinjam bulan ini: ${pinjamBulan.length} transaksi (${pinjamBulan.reduce((a, l) => a + l.qty, 0)} unit)`,
              `Dikembalikan bulan ini: ${kembaliBulan.length} transaksi · terlambat: ${telat}`,
            ],
          },
          {
            heading: "3 · Work Order & Perawatan",
            lines: [`WO dijadwalkan bulan ini: ${woBulan.length} · selesai: ${woSelesai} · realisasi biaya ${fmtIDR(biayaBulan)}`],
          },
          {
            heading: "4 · Stok Bahan (BHP)",
            lines: [
              `Jenis bahan: ${db.materials.length} · di bawah minimum: ${menipis.length}`,
              menipis.length > 0 ? `Usulan restok teratas: ${menipis.slice(0, 3).map((m) => m.name).join(", ")}` : "Seluruh bahan aman di atas batas minimum",
            ],
          },
          {
            heading: "5 · Aset & K3",
            lines: [`Aset bermasalah: ${rusak.length} dari ${db.items.length} jenis · nilai terdampak ${fmtIDR(nilaiRusak)}`],
          },
          {
            heading: "6 · Usulan ke Kabeng",
            lines: [
              "Pengadaan bahan menipis mengikuti RAB (ADM-DKV-02).",
              "Perbaikan/penggantian aset rusak berat mengikuti Berita Acara Penghapusan (ADM-DKV-12).",
              "Tindak lanjut WO terbuka mengikuti Kartu Kendali Perbaikan Alat (ADM-DKV-11).",
            ],
          },
        ],
        notes: ["Laporan ini dibangun dari data live DKV-WLMS sehingga angka selalu terkini saat dicetak."],
      };
    },
  },
  {
    id: "doc-tmn-sop-dinding",
    code: "ADM-TMN-08",
    roles: ["toolman"],
    name: "Dokumen SOP & Tata Tertib (Dinding Bengkel)",
    description: "Lembar ringkasan aturan ruangan dan cara mengoperasikan/memeriksa alat sistem untuk ditempel di dinding bengkel.",
    category: "Administrasi Toolman",
    badge: "live",
    build: (_db, s) => ({
      title: "DOKUMEN SOP & TATA TERTIB (DINDING BENGKEL)",
      intro: [`Ringkasan aturan ruangan untuk ditempel · ${SOPS.length} SOP aktif · ${docPeriod(s)}`],
      blocks: SOPS.map((sop, i) => ({
        heading: `${i + 1}. ${sop.code} — ${sop.title}`,
        lines: [
          `Tujuan: ${sop.goal}`,
          `Penanggung jawab: ${sop.roles}`,
          ...sop.steps.slice(0, 4).map((st, j) => `${j + 1}. ${st}`),
          ...(sop.steps.length > 4 ? [`… ${sop.steps.length - 4} langkah lanjutan pada dokumen ${sop.code}.`] : []),
        ],
      })),
      notes: ["Cetak ukuran A2, laminasi, dan tempel pada dinding tiap ruangan bengkel · langkah lengkap ada pada tab SOP Bengkel DKV."],
    }),
  },
];

export const DOC_DEFS: DocDef[] = [...DOC_DEFS_RAW].sort((a, b) => a.code.localeCompare(b.code));

export const DOC_CATEGORIES: string[] = ["Semua", ...Array.from(new Set(DOC_DEFS.map((d) => d.category)))];

/* laporan cepat sesuai peran (untuk halaman Laporan) */
export function quickReportsFor(role: Role): DocDef[] {
  const pick = (ids: string[]) => ids.map((id) => DOC_DEFS.find((d) => d.id === id)!).filter(Boolean);
  switch (role) {
    case "guru":
      return pick(["doc-saya", "doc-kegiatan-saya", "doc-jadwal"]);
    case "toolman":
      return pick(["doc-kondisi-aset", "doc-stok-min", "doc-tuntutan", "doc-logbook", "doc-wo", "doc-rab"]);
    case "kaprog":
      return pick(["doc-kegiatan", "doc-jadwal", "doc-kir", "doc-rekap-pinjaman"]);
    case "kepsek":
      return pick(["doc-eksekutif", "doc-buku-induk", "doc-rab", "doc-wo"]);
    case "ketua":
      return pick(["doc-rekap-pinjaman", "doc-logbook", "doc-bast", "doc-rab", "doc-wo"]);
    default:
      return pick(["doc-eksekutif", "doc-buku-induk", "doc-rab", "doc-logbook", "doc-users"]);
  }
}

/* ============ ekspor Excel/CSV ============ */
export function docToCSV(doc: BuiltDoc, s: DocSettings): string {
  const lines: string[][] = [
    [`${(s.schoolName || "SMK NEGERI 2 MAJALENGKA").toUpperCase()} — ${(s.schoolMajor || "Kompetensi Keahlian Desain Komunikasi VISUAL").toUpperCase()}`],
    [doc.title],
    [docPeriod(s)],
    [],
  ];
  if (doc.intro) for (const line of doc.intro) lines.push([line]);
  if (doc.columns?.length) {
    lines.push(doc.columns.map((c) => c.label));
    for (const r of doc.rows ?? []) lines.push(r);
    if (doc.totalRow) lines.push(doc.totalRow);
  }
  if (doc.blocks) for (const b of doc.blocks) lines.push([b.heading ?? "", ...b.lines].flat());
  if (doc.notes) {
    lines.push([]);
    for (const n of doc.notes) lines.push([`Catatan: ${n}`]);
  }
  const header = lines[0] ?? [];
  return toCSV(header, lines.slice(1));
}

/* util publik untuk kartu dokumen */
export function docFileName(def: DocDef, ext: string): string {
  return `${def.code}-${def.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}.${ext}`;
}

/** Unduh dokumen sebagai CSV siap-Excel (kop + judul + tabel). */
export function downloadDocCSV(doc: BuiltDoc, s: DocSettings, fileName: string): void {
  const csv = docToCSV(doc, s);
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName.endsWith(".csv") ? fileName : `${fileName}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
