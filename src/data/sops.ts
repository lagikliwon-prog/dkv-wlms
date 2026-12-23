/* SOP bengkel DKV — SMK Negeri 2 Majalengka
   Dipakai tab "SOP Bengkel DKV" pada halaman AI, SOP & Dokumen. */

export interface SOP {
  id: string;
  code: string;
  title: string;
  category: string;
  goal: string;
  scope: string;
  roles: string;
  steps: string[];
  refs: string;
}

export const SOPS: SOP[] = [
  {
    id: "sop-01",
    code: "SOP-DKV-01",
    title: "Peminjaman & Pengembalian Alat Praktik",
    category: "Sirklus & Peminjaman",
    goal: "Menjamin setiap alat yang keluar dari bengkel tercatat, terverifikasi pemakainya, dan kembali tepat waktu dalam kondisi baik.",
    scope: "Berlaku untuk seluruh alat inventaris DKV (kamera, lensa, lighting, PC, tablet gambar, mesin produksi) yang dipinjam guru maupun siswa untuk keperluan praktik.",
    roles: "Pemohon (guru/siswa) · Toolman (verifikasi & serah terima) · Ketua Bengkel (persetujuan).",
    steps: [
      "Pemohon mengajukan peminjaman melalui DKV-WLMS lengkap dengan foto selfi, keperluan, dan tenggat pengembalian.",
      "Sistem memeriksa ketersediaan stok; pengajuan non-kritis menunggu persetujuan Toolman/Ketua Bengkel.",
      "Toolman memverifikasi identitas pemohon (cocokkan foto selfi) dan kondisi alat saat penyerahan.",
      "Alat diserahkan; stok tersedia otomatis dikurangi dan status menjadi 'Sedang Dipinjam'.",
      "Pengembalian dilakukan paling lambat sesuai tenggat; Toolman memeriksa kondisi fisik alat.",
      "Bila terlambat, sistem menandai otomatis dan Toolman memberikan teguran sesuai keterlambatan.",
      "Stok dikembalikan, status menjadi 'Dikembalikan', dan seluruh transaksi tercatat pada Logbook.",
    ],
    refs: "Peraturan SMKN 2 Majalengka tentang Pengelolaan Alat Laboratorium · DKV-WLMS SOP-PJM-2026",
  },
  {
    id: "sop-02",
    code: "SOP-DKV-02",
    title: "Perawatan Berkala & Work Order Pemeliharaan",
    category: "Perawatan & Perbaikan",
    goal: "Menjaga ketersediaan alat dalam kondisi prima melalui pencegahan kerusakan dan penanganan kerusakan yang terstruktur.",
    scope: "Seluruh fasilitas B1–B5, Studio Foto, Podcast, Percetakan, Gudang, beserta alat di dalamnya.",
    roles: "Toolman (pelaksana) · Teknisi/vendor (pelaksana khusus) · Ketua Bengkel (persetujuan biaya).",
    steps: [
      "Toolman menjadwalkan perawatan berkala (mingguan/bulanan) sesuai kalender pemeliharaan.",
      "Temuan kerusakan dicatat sebagai work order dengan prioritas rendah/sedang/tinggi.",
      "Ketua Bengkel meninjau estimasi biaya; biaya di atas ambang batas memerlukan persetujuan Kepala Sekolah.",
      "Pekerjaan dikerjakan — alat ditandai 'Pemeliharaan' dan tidak boleh dipinjam selama pengerjaan.",
      "Hasil pekerjaan diverifikasi: foto, suhu, fungsi, dan kalibrasi dicatat pada work order.",
      "Status ditutup menjadi 'Selesai', biaya aktual tercatat, dan fasilitas kembali operasional.",
    ],
    refs: "DKV-WLMS SOP-PML-2026 · Kartu Inventaris Ruangan (KIR) · Log servis vendor.",
  },
  {
    id: "sop-03",
    code: "SOP-DKV-03",
    title: "Keselamatan & K3 di Bengkel DKV",
    category: "Keselamatan",
    goal: "Mencegah kecelakaan kerja, kebakaran, dan kerusakan alat akibat penggunaan yang tidak aman.",
    scope: "Berlaku bagi guru, siswa, tamu, dan teknisi yang memasuki seluruh ruang bengkel & studio DKV.",
    roles: "Seluruh penghuni bengkel · Toolman (pengawas K3) · Guru mata pelajaran (pengawas kelas).",
    steps: [
      "Masuk bengkel wajib mengenakan pakaian kerja rapi; tidak boleh memakai sandal terbuka.",
      "Sebelum praktik, guru menjelaskan prosedur aman penggunaan mesin (heat press, vinyl cutter, offset).",
      "Kabel tidak boleh menyeberangi jalur lalu lintas; gunakan kabel protector.",
      "Alat listrik dalam keadaan mati saat tidak digunakan; cabut steker pada akhir jam pelajaran.",
      "Tabung pemadam api wajib terjangkau; jalur evakuasi tidak boleh terhalang barang.",
      "Kecilakan/kerusakan segera dilaporkan ke Toolman dan dicatat sebagai work order prioritas tinggi.",
    ],
    refs: "UU No. 1 Tahun 1970 tentang Keselamatan Kerja · PP 50/2012 · Panduan K3 SMK.",
  },
  {
    id: "sop-04",
    code: "SOP-DKV-04",
    title: "Unit Produksi & Layanan Cetak (TeFa DKV)",
    category: "Unit Produksi",
    goal: "Mengelola pesanan produksi cetak/sablon sekolah & eksternal secara tertib, akuntabel, dan mendukung pembelajaran.",
    scope: "Layanan offset, digital print, sablon kaos/stiker, jilid, laminating, serta produksi kelas (pameran, event).",
    roles: "Ketua Bengkel (penerima order) · Toolman (produksi) · Siswa terlibat (praktik kerja) · Keuangan sekolah (penerimaan).",
    steps: [
      "Pesanan dicatat: jenis, ukuran, bahan, jumlah, tenggat, dan harga (harga dasar + margin sekolah).",
      "Ketua Bengkel menyetujui harga & tenggat; pesanan besar memerlukan DP.",
      "Bahan diambil dari gudang — stok bahan otomatis berkurang melalui sistem.",
      "Produksi dikerjakan sesuai urutan tenggat; QC dilakukan sebelum serah terima.",
      "Pesanan diserahkan, pembayaran dicatat, dan bukti serah terima (BAST) ditandatangani pemesan.",
      "Evaluasi produksi bulanan: omzet, sisa bahan, dan kendala mesin dilaporkan ke Kepala Program.",
    ],
    refs: "Juknis TeFa Kemendikbud · DKV-WLMS SOP-TEF-2026 · Formulir BAST Produksi.",
  },
  {
    id: "sop-05",
    code: "SOP-DKV-05",
    title: "Penerimaan Bahan & Input Stok Gudang",
    category: "Persediaan",
    goal: "Memastikan bahan yang diterima sesuai pesanan, bermutu, dan tercatat akurat di sistem.",
    scope: "Seluruh bahan praktik: kertas, tinta, vinyl, kaos, screen, bahan finishing, dan ATK produksi.",
    roles: "Toolman (penerima) · Guru pengampu (verifikasi mutu) · Supplier (pihak ketiga).",
    steps: [
      "Periksa surat jalan & jumlah fisik terhadap pesanan pembelian.",
      "Periksa mutu: kemasan utuh, nomor lot/tanggal kedaluwarsa tinta, tidak ada cacat kertas.",
      "Bila tidak sesuai, tolak sebagian/total dan catat retur pada berita acara.",
      "Data bahan diinput ke DKV-WLMS: nama, kategori, satuan, stok, stok minimum, harga, lokasi rak.",
      "Bahan ditempatkan pada rak sesuai label lokasi; label QR dipastikan terbaca.",
      "Stok minimum dipantau mingguan; sistem memberi peringatan otomatis saat bahan menipis.",
    ],
    refs: "PO pengadaan bahan DKV · Kartu Stok Gudang · DKV-WLMS SOP-GDG-2026.",
  },
  {
    id: "sop-06",
    code: "SOP-DKV-06",
    title: "Penanganan Aset Rusak & Penghapusan",
    category: "Inventarisasi Aset",
    goal: "Menangani aset rusak secara bertanggung jawab: diperbaiki bila layak, diusulkan penghapusan bila tidak.",
    scope: "Aset bergerak milik bengkel DKV dengan kondisi 'Rusak Ringan' atau 'Rusak Berat'.",
    roles: "Toolman (penilai awal) · Ketua Bengkel (usulan) · Kepala Sekolah (persetujuan penghapusan).",
    steps: [
      "Kerusakan dilaporkan & diverifikasi Toolman; kondisi diperbarui pada kartu inventaris.",
      "Rusak ringan → dibuat work order perbaikan dengan estimasi biaya.",
      "Rusak berat / biaya perbaikan > 50% nilai aset → diusulkan penghapusan.",
      "Berita acara kerusakan disiapkan: foto, kronologi, dan penilaian teknis.",
      "Kepala Sekolah menyetujui; aset dicabut dari daftar (status nonaktif) dan dimusnahkan/dihibahkan.",
      "Nilai penghapusan dicatat untuk pertanggungjawaban BOP/BOS dan laporan tahunan.",
    ],
    refs: "PP 27/2014 tentang Pengelolaan BMN · Perbup pengelolaan aset daerah · DKV-WLMS SOP-AST-2026.",
  },
];
