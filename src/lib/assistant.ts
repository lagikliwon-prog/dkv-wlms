/* ---------- Asisten AI DKV — mesin jawaban berbasis data live ----------
   Berjalan sepenuhnya lokal (tanpa internet): pertanyaan dipetakan ke intent,
   lalu jawaban dihitung langsung dari DB bengkel sehingga selalu akurat. */

import type { DB, Role, User } from "../types";
import { CONDITION_LABEL, ROLE_LABEL } from "../types";
import { fmtIDRShort, fmtNum, daysLate, isOverdue, todayStr } from "./utils";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  time: string;
}

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

function longDate(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
}

/* ---------- saran pertanyaan sesuai peran ---------- */
const GENERAL_SUGGESTIONS = [
  "Ringkasan kondisi bengkel hari ini",
  "Alat apa yang terlambat dikembalikan?",
  "Bahan apa yang menipis?",
  "Aset apa yang rusak?",
  "Jadwal kegiatan praktik hari ini",
  "Apa saja yang bisa kamu bantu?",
];

export function suggestionsFor(role: Role): string[] {
  switch (role) {
    case "guru":
      return ["Peminjaman saya", "Jadwal kegiatan hari ini", "Alat apa yang tersedia?", "Bahan apa yang menipis?", "Ringkasan kondisi bengkel hari ini", "Apa saja yang bisa kamu bantu?"];
    case "toolman":
      return ["Bahan apa yang menipis?", "Work order pemeliharaan aktif", "Aset apa yang rusak?", "Pengajuan menunggu persetujuan", "Peminjaman terlambat", "Ringkasan kondisi bengkel hari ini"];
    case "kepsek":
      return ["Ringkasan kondisi bengkel hari ini", "Nilai aset bengkel", "Berapa pengguna aktif?", "Utilisasi fasilitas", "Biaya servis tahun ini", "Apa saja yang bisa kamu bantu?"];
    case "kaprog":
      return ["Jadwal kegiatan hari ini", "Utilisasi fasilitas", "Peminjaman terlambat", "Bahan apa yang menipis?", "Ringkasan kondisi bengkel hari ini", "Apa saja yang bisa kamu bantu?"];
    case "ketua":
      return ["Pengajuan menunggu persetujuan", "Peminjaman terlambat", "Bahan apa yang menipis?", "Work order pemeliharaan aktif", "Nilai aset bengkel", "Ringkasan kondisi bengkel hari ini"];
    default:
      return GENERAL_SUGGESTIONS;
  }
}

export function welcomeMessage(user: User): string {
  const first = user.name.split(",")[0];
  const role = ROLE_LABEL[user.role];
  return [
    `Halo, **${first}**! Saya asisten DKV-WLMS untuk peran **${role}**.`,
    "Saya membaca data bengkel secara langsung — bukan tebak-tebakan, jadi angka yang saya berikan selalu terkini.",
    "",
    "Silakan klik salah satu saran di bawah, atau ketik pertanyaan bebas seperti *\"berapa aset rusak?\"*.",
  ].join("\n");
}

/* ---------- util ---------- */
const norm = (s: string) => s.toLowerCase().replace(/[?!.,]/g, " ").replace(/\s+/g, " ").trim();

function score(query: string, keywords: string[]): number {
  let s = 0;
  for (const k of keywords) {
    if (query.includes(k)) s += k.includes(" ") ? 3 : 2;
  }
  return s;
}

function bulleted(items: string[]): string {
  return items.map((i) => `• ${i}`).join("\n");
}

/* ---------- pembangun jawaban per intent ---------- */
type Intent = { id: string; keywords: string[]; build: (db: DB, user: User) => string };

const INTENTS: Intent[] = [
  {
    id: "sapaan",
    keywords: ["halo", "hai", "hi ", "pagi", "siang", "sore", "malam", "apa kabar", "siapa kamu", "siapa anda"],
    build: (_db, user) => welcomeMessage(user),
  },
  {
    id: "ringkasan",
    keywords: ["ringkasan", "status bengkel", "kondisi bengkel", "gambaran", "summary", "rekap hari ini", "dashboard", "seluruh data", "semua data"],
    build: (db) => {
      const op = db.facilities.filter((f) => f.status === "operasional").length;
      const pm = db.facilities.filter((f) => f.status === "pemeliharaan").length;
      const unit = db.items.reduce((s, i) => s + i.stock, 0);
      const nilai = db.items.reduce((s, i) => s + i.stock * i.price, 0);
      const aktif = db.loans.filter((l) => l.status === "dipinjam" || l.status === "terlambat").length;
      const telat = db.loans.filter((l) => (l.status === "dipinjam" && isOverdue(l.dueDate)) || l.status === "terlambat").length;
      const tunggu = db.loans.filter((l) => l.status === "menunggu").length;
      const menipis = db.materials.filter((m) => m.stock < m.minStock).length;
      const rusak = db.items.filter((i) => i.condition !== "baik").length;
      const kegiatan = db.activities.filter((a) => a.date === todayStr()).length;
      const wo = db.maintenance.filter((m) => m.status !== "selesai").length;
      return [
        `**Ringkasan bengkel — ${longDate(todayStr())}**`,
        bulleted([
          `Fasilitas: **${op} operasional**, ${pm} dalam pemeliharaan dari ${db.facilities.length} ruangan.`,
          `Inventaris: **${db.items.length} jenis** · ${fmtNum(unit)} unit · nilai **${fmtIDRShort(nilai)}** (${rusak} jenis tidak baik).`,
          `Peminjaman: **${aktif} unit dipinjam**, ${telat} terlambat, ${tunggu} menunggu persetujuan.`,
          `Persediaan: **${menipis} bahan** di bawah stok minimum dari ${db.materials.length} jenis.`,
          `Operasional: ${kegiatan} kegiatan praktik hari ini, ${wo} work order belum selesai.`,
        ]),
      ].join("\n");
    },
  },
  {
    id: "terlambat",
    keywords: ["terlambat", "lewat tenggat", "telat", "overdue", "kelewat"],
    build: (db) => {
      const list = db.loans.filter((l) => (l.status === "dipinjam" && isOverdue(l.dueDate)) || l.status === "terlambat");
      if (list.length === 0) return "**Peminjaman terlambat**\nTidak ada peminjaman yang melewati tenggat. Semua tepat waktu — bagus! 👍";
      return [
        `**${list.length} peminjaman melewati tenggat**`,
        bulleted(list.map((l) => `${l.borrowerName.split(",")[0]} — ${l.itemName} (${l.code}), lewat **${daysLate(l.dueDate)} hari** dari ${l.dueDate.split("-").reverse().join("/")}.`)),
        "",
        "Saran: kirim pengingat ke peminjam dan catat teguran pada logbook bila melebihi 7 hari.",
      ].join("\n");
    },
  },
  {
    id: "menunggu",
    keywords: ["menunggu", "persetujuan", "pengajuan", "approve", "disetujui", "ajuan"],
    build: (db) => {
      const list = db.loans.filter((l) => l.status === "menunggu");
      if (list.length === 0) return "**Pengajuan peminjaman**\nTidak ada pengajuan yang menunggu persetujuan saat ini.";
      return [
        `**${list.length} pengajuan menunggu persetujuan**`,
        bulleted(list.map((l) => `${l.borrowerName.split(",")[0]} (${ROLE_LABEL[l.borrowerRole]}) meminjam ${l.itemName} ×${l.qty} — keperluan: ${l.purpose.slice(0, 60)}${l.purpose.length > 60 ? "…" : ""}`)),
        "",
        "Buka tab **Peminjaman Alat** untuk menyetujui atau menolak.",
      ].join("\n");
    },
  },
  {
    id: "bahan",
    keywords: ["menipis", "stok minimum", "stok minimum", "restok", "bahan habis", "di bawah minimum", "persediaan", "bahan praktik"],
    build: (db) => {
      const list = db.materials
        .filter((m) => m.stock < m.minStock)
        .sort((a, b) => a.stock - a.minStock - (b.stock - b.minStock));
      if (list.length === 0) return "**Stok bahan**\nSemua bahan berada di atas stok minimum. Tidak perlu restok mendesak.";
      const kebutuhan = list.reduce((s, m) => s + (m.minStock - m.stock) * m.price, 0);
      return [
        `**${list.length} bahan di bawah stok minimum**`,
        bulleted(list.map((m) => `${m.name} — stok **${m.stock} ${m.unit}** (min ${m.minStock}) · kurang ${m.minStock - m.stock} ${m.unit} · lokasi ${m.location}.`)),
        "",
        `Estimasi biaya restok total: **${fmtIDRShort(kebutuhan)}** — buka tab **Stok Bahan** untuk input restok.`,
      ].join("\n");
    },
  },
  {
    id: "rusak",
    keywords: ["rusak", "tidak baik", "perlu servis", "cacad", "kondisi alat", "repair"],
    build: (db) => {
      const list = db.items.filter((i) => i.condition !== "baik");
      if (list.length === 0) return "**Kondisi aset**\nSeluruh aset tercatat dalam kondisi baik.";
      const berat = list.filter((i) => i.condition === "rusak_berat").length;
      return [
        `**${list.length} jenis aset tidak baik** (${berat} rusak berat)`,
        bulleted(list.slice(0, 8).map((i) => `${i.code} · ${i.name} — **${CONDITION_LABEL[i.condition]}** (${i.available}/${i.stock} tersedia, ${db.facilities.find((f) => f.id === i.facilityId)?.code ?? "?"}).`)),
        list.length > 8 ? `\n…and ${list.length - 8} lainnya.` : "",
        "",
        "Catat perbaikan lewat tab **Pemeliharaan** (work order) agar terlacak biayanya.",
      ].join("\n");
    },
  },
  {
    id: "fasilitas",
    keywords: ["fasilitas", "ruangan", "studio", "lab ", "bengkel b", "kondisi ruangan", "utilisasi"],
    build: (db) => [
      `**Fasilitas & Studio (${db.facilities.length} ruangan)**`,
      bulleted(
        db.facilities.map((f) => `${f.code} · ${f.name} — **${f.status === "operasional" ? "Operasional" : f.status === "pemeliharaan" ? "Pemeliharaan" : "Nonaktif"}** · kondisi ${f.condition}/100 · utilisasi ${f.utilization}%.`)
      ),
    ].join("\n"),
  },
  {
    id: "aset",
    keywords: ["nilai aset", "total aset", "rupiah", "inventaris", "berapa aset", "jumlah aset", "harga aset", "buku induk"],
    build: (db) => {
      const nilai = db.items.reduce((s, i) => s + i.stock * i.price, 0);
      const unit = db.items.reduce((s, i) => s + i.stock, 0);
      const termahal = [...db.items].sort((a, b) => b.price - a.price).slice(0, 3);
      return [
        "**Nilai inventaris bengkel**",
        bulleted([
          `${db.items.length} jenis aset · **${fmtNum(unit)} unit** · total nilai **${fmtIDRShort(nilai)}**.`,
          ...termahal.map((i) => `Termahal: ${i.name} — ${fmtIDRShort(i.price)}/unit (${i.stock} unit).`),
        ]),
        "",
        "Unduh **Buku Induk Inventaris** di tab AI, SOP & Dokumen untuk daftar lengkap.",
      ].join("\n");
    },
  },
  {
    id: "kegiatan",
    keywords: ["kegiatan", "jadwal hari", "praktik hari", "agenda", "pelajaran hari", "class"],
    build: (db, user) => {
      const today = db.activities.filter((a) => a.date === todayStr());
      const mine = today.filter((a) => a.teacher === user.name);
      const show = mine.length > 0 ? mine : today;
      if (show.length === 0) return "**Kegiatan hari ini**\nTidak ada kegiatan praktik terjadwal hari ini.";
      return [
        `**Kegiatan praktik ${mine.length > 0 ? "(milik Anda)" : "hari ini"} — ${longDate(todayStr())}**`,
        bulleted(show.map((a) => `${a.time} · ${a.title} — ${a.className} · ${db.facilities.find((f) => f.id === a.facilityId)?.code ?? "?"} · ${a.status}.`)),
      ].join("\n");
    },
  },
  {
    id: "pengguna",
    keywords: ["pengguna", "akun", "berapa guru", "siapa saja", "user", "daftar guru", "login"],
    build: (db) => {
      const aktif = db.users.filter((u) => u.active).length;
      const perRole = (["superadmin", "kepsek", "kaprog", "ketua", "toolman", "guru"] as Role[]).map((r) => {
        const n = db.users.filter((u) => u.role === r && u.active).length;
        return `${ROLE_LABEL[r]}: **${n}**`;
      });
      return [
        `**Pengguna terdaftar: ${db.users.length}** (${aktif} aktif, ${db.users.length - aktif} nonaktif)`,
        bulleted(perRole),
        "",
        "Kelola akun di halaman **Pengguna & Peran** (khusus Super Admin).",
      ].join("\n");
    },
  },
  {
    id: "pemeliharaan",
    keywords: ["pemeliharaan", "work order", "maintenance", "perbaikan mesin", "servis"],
    build: (db) => {
      const open = db.maintenance.filter((m) => m.status !== "selesai");
      if (open.length === 0) return "**Pemeliharaan**\nSemua work order sudah selesai. Tidak ada pekerjaan tertunda.";
      return [
        `**${open.length} work order belum selesai**`,
        bulleted(open.map((m) => `${m.code} · ${m.title} — ${m.status === "dikerjakan" ? "**sedang dikerjakan**" : "terjadwal"} (${m.priority}, ${m.technician}).`)),
      ].join("\n");
    },
  },
  {
    id: "pinjaman-saya",
    keywords: ["peminjaman saya", "pinjaman saya", "saya meminjam", "alat saya", "pinjam saya"],
    build: (db, user) => {
      const mine = db.loans.filter((l) => l.borrowerId === user.id);
      if (mine.length === 0) return "**Peminjaman saya**\nAnda belum memiliki riwayat peminjaman.";
      const aktif = mine.filter((l) => l.status === "dipinjam" || l.status === "terlambat");
      return [
        `**Peminjaman saya: ${mine.length} transaksi** (${aktif.length} masih aktif)`,
        bulleted(
          mine.slice(0, 6).map((l) => `${l.itemName} ×${l.qty} — ${l.status === "dikembalikan" ? `kembali ${l.returnedAt ?? "-"}` : `tenggat ${l.dueDate}${(l.status === "dipinjam" || l.status === "terlambat") && isOverdue(l.dueDate) ? " (**terlambat**)" : ""}`}.`)
        ),
        "",
        "Rincian lengkap ada di tab **Peminjaman Alat** → filter 'Pinjaman Saya'.",
      ].join("\n");
    },
  },
  {
    id: "tersedia",
    keywords: ["tersedia", "siapa yang pinjam", "ketersediaan", "alat kosong", "bisa dipinjam"],
    build: (db) => {
      const top = [...db.items].filter((i) => i.available > 0).sort((a, b) => b.available - a.available).slice(0, 6);
      return [
        "**Alat paling tersedia saat ini**",
        bulleted(top.map((i) => `${i.name} — **${i.available}/${i.stock} ${i.unit}** di ${db.facilities.find((f) => f.id === i.facilityId)?.code ?? "?"}.`)),
        "",
        "Cari lengkap lewat tab **Inventaris QR** (filter tersedia).",
      ].join("\n");
    },
  },
  {
    id: "dokumen",
    keywords: ["dokumen", "laporan", "cetak", "pdf", "excel", "sop", "kartu inventaris", "kir", "rab", "program kerja", "bast"],
    build: () => [
      "**Dokumen & Laporan siap pakai**",
      bulleted([
        "Tab **Asisten AI** — tanya data bengkel seperti sekarang.",
        "Tab **SOP Bengkel** — 6 SOP resmi (peminjaman, K3, unit produksi, dll.) siap cetak PDF.",
        "Tab **Dokumen Administrasi** — 13 dokumen live: Buku Induk, KIR, RAB, Logbook, BAST, Program Kerja… tinggal Pratinjau → Cetak/Excel.",
        "Halaman **Laporan Operasional** — rekap grafik periode + cetak A4.",
      ]),
      "",
      "Semua dokumen memakai kop surat & pejabat dari **Pengaturan Dokumen** — ubah tahun ajaran, tanggal, dan nama pejabat sesuai kebutuhan.",
    ].join("\n"),
  },
  {
    id: "bantu",
    keywords: ["bisa apa", "bantuan", "help", "cara pakai", "fitur", "menu apa", "kemampuan"],
    build: () => [
      "**Yang bisa saya bantu**",
      bulleted([
        "Ringkasan & kondisi bengkel secara real-time",
        "Peminjaman: terlambat, menunggu persetujuan, pinjaman Anda",
        "Persediaan bahan yang menipis + estimasi biaya restok",
        "Aset rusak, nilai inventaris, kondisi fasilitas",
        "Jadwal kegiatan praktik, work order, data pengguna",
        "Arahkan Anda ke dokumen/laporan yang tepat",
      ]),
      "",
      "Contoh pertanyaan: *\"berapa aset rusak?\"*, *\"bahan apa yang menipis?\"*, *\"siapa yang terlambat?\"*",
    ].join("\n"),
  },
];

/* fallback kapabilitas */
function fallback(query: string): string {
  return [
    "Saya belum menemukan intent yang cocok untuk pertanyaan itu, coba rumuskan lebih spesifik.",
    "",
    "Pertanyaan yang saya pahami:",
    bulleted([
      "Ringkasan kondisi bengkel hari ini",
      "Peminjaman terlambat / menunggu persetujuan / peminjaman saya",
      "Bahan menipis · aset rusak · nilai inventaris",
      "Fasilitas & utilisasi · jadwal kegiatan · work order · pengguna",
      "Di mana menemukan dokumen (KIR, RAB, Logbook, BAST, SOP)",
    ]),
    "",
    `Percakapan Anda: *“${query.slice(0, 80)}”*`,
  ].join("\n");
}

/* ---------- entri utama ---------- */
export function assistantReply(query: string, db: DB, user: User): string {
  const q = norm(query);
  if (!q) return fallback(query);

  let best: { intent: Intent; score: number } | null = null;
  for (const intent of INTENTS) {
    const s = score(q, intent.keywords);
    if (s > 0 && (!best || s > best.score)) best = { intent, score: s };
  }
  if (!best) return fallback(q);
  return best.intent.build(db, user);
}

/* id pesan unik */
let msgSeq = 0;
export function chatId(): string {
  msgSeq += 1;
  return `cm-${Date.now().toString(36)}-${msgSeq}`;
}
