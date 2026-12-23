import type { Role } from "../types";
import type { DocDef } from "./documents";
import { DOC_DEFS } from "./documents";

/**
 * Ringkasan tugas yang disarankan untuk dijalankan peran saat masuk ke aplikasi.
 * Ditampilkan di Dasbor (kartu "Tugas Peran Anda saat Masuk") dan halaman Panduan.
 */
export const ROLE_TASKS: Record<Role, string[]> = {
  superadmin: [
    "Pantau Dasbor: aset, peminjaman terlambat, bahan menipis, dan pekerjaan hari ini.",
    "Kelola Pengguna & Peran: buat akun dinas, ubah peran, aktif/nonaktifkan pengguna.",
    "Jaga Pengaturan dokumen: identitas sekolah, kop surat, pejabat penandatangan, tahun ajaran.",
    "Jalankan Backup JSON secara rutin; gunakan Pulihkan bila data rusak dan Data Baru untuk demo bersih.",
    "Audit Laporan Eksekutif dan seluruh 41 dokumen administrasi bengkel.",
  ],
  guru: [
    "Buka Kegiatan Saya & cek Jadwal Lab untuk kelas yang Anda ampu hari ini.",
    "Ajukan Peminjaman Alat sebelum praktik; periksa Pinjaman Saya untuk tenggat & denda.",
    "Isi Logbook Penggunaan Lab setiap selesai sesi pelajaran praktik.",
    "Patuhi Tata Tertib & SOP Alat Spesifik; pastikan tahu jalur evakuasi dari Poster K3.",
    "Unduh Laporan Cepat (Pinjaman Saya, Kegiatan Saya, Jadwal) bila diminta wali kelas.",
  ],
  toolman: [
    "Proses Peminjaman Alat: setujui pengajuan yang menunggu, tagih alat yang terlambat (Tuntutan Pengembalian).",
    "Cek Stok Bahan & Kondisi Aset: restok yang di bawah minimum, perbarui kondisi rusak.",
    "Jalankan Jadwal Maintenance dan perbarui Kartu Kendali Perbaikan tiap unit.",
    "Isi Jurnal Harian serta log peminjaman setiap hari kerja.",
    "Backup data & arsip karya siswa berkala (Logbook Backup Data).",
  ],
  kaprog: [
    "Tinjau Program Kerja semester dan Jadwal Lab; pastikan piket kebersihan terisi.",
    "Audit KIR serta Daftar Spesifikasi PC per ruangan.",
    "Rekap Kegiatan Praktik per Kelas untuk evaluasi mingguan.",
    "Siapkan verifikasi TUK dan kesiapan alat UKK/LKS.",
    "Usulkan Pelatihan/Magang guru bila kompetensi perlu ditingkatkan.",
  ],
  kepsek: [
    "Baca Laporan Eksekutif sebagai ringkasan satu halaman kondisi bengkel.",
    "Setujui RAB pengadaan dan Berita Acara Penghapusan Barang.",
    "Audit Buku Induk Inventaris serta Buku Kas TeFa.",
    "Pantau pelaksanaan uji kompetensi (TUK/UKK) dan pelatihan guru.",
    "Terima Laporan Bulanan/Semesteran Toolman sebagai bahan keputusan.",
  ],
  ketua: [
    "Pimpin Program Kerja bengkel dan nilai/maju­kan RAB pengadaan.",
    "Setujui Peminjaman Alat, BAST barang masuk/keluar, dan Tuntutan Pengembalian.",
    "Kendali Kartu Kendali Perbaikan: biaya, teknisi, dan progres servis.",
    "Kelola TeFa: Katalog harga, Job Sheet, dan Buku Kas.",
    "Pantau Rekapitulasi Pinjaman seluruh kelas.",
  ],
};

/** Dokumen yang tersedia bagi suatu peran — aturan yang sama dengan filter "Peran Saya" di halaman Dokumen. */
export function docsForRole(role: Role): DocDef[] {
  return DOC_DEFS.filter((d) => !d.roles || role === "superadmin" || d.roles.includes(role));
}
