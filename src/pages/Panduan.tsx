import {
  ArrowLeftRight,
  ArrowRight,
  Bot,
  BookOpen,
  Building2,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  Database,
  LayoutDashboard,
  ListChecks,
  Package,
  Target,
  Users,
  Warehouse,
  Wrench,
} from "lucide-react";
import { useStore } from "../lib/store";
import { ROLE_LABEL, type Role } from "../types";
import { quickReportsFor } from "../lib/documents";
import { ROLE_TASKS, docsForRole } from "../lib/roleGuide";

const ROLE_ORDER: Role[] = ["superadmin", "kepsek", "kaprog", "ketua", "toolman", "guru"];

const MENU_GUIDE = [
  { icon: LayoutDashboard, name: "Dasbor", desc: "Ringkasan angka hari ini + kartu tugas peran Anda saat masuk.", who: "Semua peran" },
  { icon: Building2, name: "Fasilitas & Studio", desc: "10 ruangan bengkel/studio: kapasitas, penanggung jawab, dan status penggunaan.", who: "Super Admin · Ketua Bengkel" },
  { icon: Package, name: "Inventaris QR", desc: "Data aset: tambah, ubah, cari, filter kondisi, dan ekspor CSV.", who: "Super Admin · Ketua · Toolman" },
  { icon: ArrowLeftRight, name: "Peminjaman Alat", desc: "Ajukan, setujui, dan kembalikan alat — foto selfi peminjam, denda keterlambatan.", who: "Semua peran · persetujuan: Super Admin · Ketua · Toolman" },
  { icon: CalendarDays, name: "Kegiatan Praktik", desc: "Jadwal kegiatan/praktik per kelas dan ruangan.", who: "Super Admin · Kaprog · Ketua · Guru" },
  { icon: Warehouse, name: "Stok Bahan", desc: "Stok bahan habis pakai, batas minimum, dan kartu keluar/masuk.", who: "Super Admin · Ketua · Toolman" },
  { icon: Wrench, name: "Pemeliharaan", desc: "Jadwal & catatan perawatan berkala: biaya, teknisi, status pekerjaan.", who: "Super Admin · Ketua · Toolman" },
  { icon: ClipboardList, name: "Laporan Operasional", desc: "4 tab laporan operasional + Laporan Cepat yang dikurasi sesuai peran.", who: "Semua peran" },
  { icon: Bot, name: "AI, SOP & Dokumen", desc: "Asisten AI offline, 6 SOP bengkel, dan 41 dokumen administrasi — filter peran, Excel, cetak PDF.", who: "Semua peran" },
  { icon: Users, name: "Pengguna & Peran", desc: "Buat akun dinas, ubah peran, aktif/nonaktifkan pengguna.", who: "Super Admin" },
];

const BACKUP_GUIDE = [
  { title: "Backup", desc: "Unduh seluruh data sebagai file JSON. Lakukan rutin — minimal mingguan atau sebelum perubahan besar." },
  { title: "Pulihkan", desc: "Unggah file JSON backup untuk mengembalikan data (aset, bahan, pengguna, peminjaman, log)." },
  { title: "Reset Data", desc: "Kembalikan data operasional ke kondisi awal aplikasi (data contoh bawaan)." },
  { title: "Data Baru", desc: "Super Admin: mulai aplikasi baru yang bersih — akun Super Admin, fasilitas, dan pengaturan dokumen dipertahankan; sisanya dikosongkan." },
];

const FAQ = [
  {
    q: "Database apa yang digunakan?",
    a: "Aplikasi ini tidak memakai database server (MySQL/Postgres/Firebase). Seluruh data disimpan di localStorage browser dengan kunci dkvwlms.db.v1 — satu objek JSON berisi aset, bahan, pengguna, fasilitas, peminjaman, kegiatan, pemeliharaan, notifikasi, log, dan pengaturan dokumen. Karena tersimpan di browser perangkat, lakukan Backup JSON secara rutin bila berganti perangkat atau membersihkan cache browser.",
  },
  {
    q: "Apakah data hilang saat browser ditutup?",
    a: "Tidak. Data tetap tersimpan di perangkat yang sama. Yang membuat data hilang: membersihkan data situs browser, menggunakan perangkat/browser lain, atau menekan Reset Data. Selalu simpan file backup.",
  },
  {
    q: "Kenapa daftar dokumen berbeda untuk tiap peran?",
    a: "Dokumen difilter otomatis sesuai peran (tag \"Untuk: …\" pada kartu). Non-Super Admin langsung melihat dokumen perannya; klik chip \"Peran Saya\" untuk membuka semua. Super Admin melihat ke-41 dokumen.",
  },
  {
    q: "Bagaimana cara mencetak atau mengunduh dokumen?",
    a: "Buka tab Dokumen Administrasi → tombol Pratinjau pada kartu → Cetak / PDF (gunakan dialog cetak browser, pilih \"Simpan sebagai PDF\") atau tombol Excel untuk mengunduh CSV.",
  },
  {
    q: "Bagaimana menambah atau mengubah pengguna?",
    a: "Hanya Super Admin: menu Pengguna & Peran → tambah pengguna, tentukan peran (Guru, Toolman, Kaprog, Kepsek, Ketua Bengkel, Super Admin), dan status aktif.",
  },
  {
    q: "Apa fungsi asisten AI dan SOP?",
    a: "Di tab AI, SOP & Dokumen: asisten menjawab pertanyaan dari data aplikasi secara offline (tanpa internet), 6 SOP bengkel dapat dibuka/dicetak, dan 41 dokumen administrasi siap pratinjau, Excel, dan PDF.",
  },
];

export default function Panduan() {
  const { user, navigate } = useStore();
  if (!user) return null;
  const role = user.role;
  const roles = [role, ...ROLE_ORDER.filter((r) => r !== role)];

  return (
    <div className="space-y-5 p-4 sm:p-6">
      {/* ===== header ===== */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[9.5px] font-extrabold uppercase tracking-[0.24em] text-ink-soft">Bantuan · Untuk semua peran</p>
          <h1 className="mt-1 font-display text-2xl font-black text-ink">Panduan Penggunaan Aplikasi</h1>
          <p className="mt-1 max-w-2xl text-[11.5px] font-medium text-ink-soft">
            Alur kerja harian, ringkasan tugas tiap peran saat masuk, dokumen & laporan yang tersedia, hingga backup data.
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-panel px-4 py-3 text-[11px] font-semibold text-ink-soft shadow-card">
          Masuk sebagai <span className="font-extrabold text-ink">{user.name}</span>
          <span className="ml-2 rounded-lg bg-night px-2 py-1 text-[9.5px] font-extrabold uppercase tracking-wider text-cream">{ROLE_LABEL[role]}</span>
        </div>
      </div>

      {/* ===== 1. memulai ===== */}
      <section className="rounded-2xl border border-line bg-panel p-5 shadow-card" aria-label="Memulai">
        <h2 className="flex items-center gap-2 font-display text-sm font-black text-ink">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-night text-[11px] font-black text-cream">1</span>
          Memulai dalam 3 Langkah
        </h2>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          {[
            { t: "Masuk", d: "Gunakan email dinas + kata sandi Anda. Lupa sandi? Hubungi Super Admin." },
            { t: "Kenali Menu", d: "Sidebar kiri dikelompokkan: Menu Utama, Operasional, dan Laporan & Sistem." },
            { t: "Ikuti Peran Anda", d: "Dasbor menampilkan tugas peran; dokumen & laporan otomatis disaring sesuai peran." },
          ].map((s, i) => (
            <div key={s.t} className="rounded-xl border border-line bg-paper p-3.5">
              <p className="text-[9.5px] font-extrabold uppercase tracking-wider text-amber">Langkah {i + 1}</p>
              <p className="mt-1 font-display text-[13px] font-black text-ink">{s.t}</p>
              <p className="mt-1 text-[11px] font-medium leading-relaxed text-ink-soft">{s.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ===== 2. panduan fitur ===== */}
      <section className="rounded-2xl border border-line bg-panel p-5 shadow-card" aria-label="Panduan fitur">
        <h2 className="flex items-center gap-2 font-display text-sm font-black text-ink">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-night text-[11px] font-black text-cream">2</span>
          Panduan Fitur per Menu
        </h2>
        <div className="mt-3 divide-y divide-line">
          {MENU_GUIDE.map((m) => (
            <div key={m.name} className="flex items-start gap-3 py-2.5">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-line bg-paper text-ink">
                <m.icon size={15} strokeWidth={1.8} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-[12.5px] font-black text-ink">{m.name}</p>
                <p className="text-[11px] font-medium leading-relaxed text-ink-soft">{m.desc}</p>
              </div>
              <span className="hidden shrink-0 rounded-lg bg-paper px-2 py-1 text-center text-[9.5px] font-bold leading-tight text-ink-soft sm:block sm:max-w-[190px]">{m.who}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ===== 3. ringkasan tugas tiap peran ===== */}
      <section aria-label="Ringkasan tugas tiap peran">
        <h2 className="flex items-center gap-2 font-display text-sm font-black text-ink">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-night text-[11px] font-black text-cream">3</span>
          Ringkasan Tugas Tiap Peran saat Masuk
        </h2>
        <p className="mt-1 text-[11px] font-medium text-ink-soft">
          Peran Anda ({ROLE_LABEL[role]}) ditandai paling atas. Setiap kartu memuat tugas, dokumen, dan Laporan Cepat per tersebut.
        </p>
        <div className="mt-3 space-y-4">
          {roles.map((r) => {
            const docs = docsForRole(r);
            const quick = quickReportsFor(r);
            const me = r === role;
            return (
              <section
                key={r}
                className={`panduan-peran rounded-2xl border p-5 shadow-card ${me ? "border-night bg-night text-cream" : "border-line bg-panel"}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <h3 className={`font-display text-[15px] font-black ${me ? "text-cream" : "text-ink"}`}>{ROLE_LABEL[r]}</h3>
                    {me && <span className="rounded-lg bg-amber px-2 py-1 text-[9px] font-extrabold uppercase tracking-wider text-night">Peran Anda</span>}
                  </div>
                  <div className={`flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-wider ${me ? "text-cream/70" : "text-ink-soft"}`}>
                    <span className={`rounded-lg px-2.5 py-1 ${me ? "bg-white/10 text-cream" : "bg-paper text-ink"}`}>{docs.length} dokumen</span>
                    <span className={`rounded-lg px-2.5 py-1 ${me ? "bg-white/10 text-cream" : "bg-paper text-ink"}`}>{quick.length} laporan cepat</span>
                  </div>
                </div>

                <div className="mt-3">
                  <p className={`flex items-center gap-1.5 text-[9.5px] font-extrabold uppercase tracking-[0.2em] ${me ? "text-amber" : "text-amber-700"}`}>
                    <Target size={12} /> Tugas saat masuk
                  </p>
                  <ol className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
                    {ROLE_TASKS[r].map((t, i) => (
                      <li key={i} className={`flex items-start gap-2 rounded-xl px-3 py-2 text-[11px] font-medium ${me ? "bg-white/8 text-cream/90" : "bg-paper text-ink-soft"}`}>
                        <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-md text-[9px] font-black ${me ? "bg-amber text-night" : "bg-night text-cream"}`}>{i + 1}</span>
                        <span>{t}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="mt-3 grid gap-3 lg:grid-cols-2">
                  <div className={`rounded-xl border p-3.5 ${me ? "border-white/10 bg-white/5" : "border-line bg-paper"}`}>
                    <p className={`flex items-center gap-1.5 text-[9.5px] font-extrabold uppercase tracking-[0.2em] ${me ? "text-amber" : "text-amber-700"}`}>
                      <ListChecks size={12} /> Dokumen tersedia ({docs.length})
                    </p>
                    <div className="mt-1.5 max-h-56 overflow-y-auto scrollbar-thin sm:columns-2">
                      {docs.map((d) => (
                        <p key={d.id} className={`mb-1 break-inside-avoid text-[10.5px] font-medium leading-snug ${me ? "text-cream/85" : "text-ink-soft"}`}>
                          <span className={`font-mono text-[9.5px] font-bold ${me ? "text-amber" : "text-night"}`}>{d.code}</span> {d.name}
                        </p>
                      ))}
                    </div>
                  </div>
                  <div className={`rounded-xl border p-3.5 ${me ? "border-white/10 bg-white/5" : "border-line bg-paper"}`}>
                    <p className={`flex items-center gap-1.5 text-[9.5px] font-extrabold uppercase tracking-[0.2em] ${me ? "text-amber" : "text-amber-700"}`}>
                      <ClipboardCheck size={12} /> Laporan Cepat ({quick.length})
                    </p>
                    <ol className="mt-1.5 space-y-1.5">
                      {quick.map((q) => (
                        <li key={q.id} className={`rounded-lg px-3 py-2 text-[11px] font-semibold ${me ? "bg-white/8 text-cream/90" : "bg-white text-ink"}`}>
                          <span className={`font-mono text-[9.5px] font-bold ${me ? "text-amber" : "text-night"}`}>{q.code}</span> {q.name}
                          <p className={`mt-0.5 text-[10px] font-medium ${me ? "text-cream/60" : "text-ink-soft"}`}>{q.description}</p>
                        </li>
                      ))}
                    </ol>
                    <button
                      onClick={() => navigate("laporan")}
                      className={`mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[10px] font-extrabold uppercase tracking-wider transition ${me ? "bg-amber text-night hover:brightness-105" : "bg-night text-cream hover:bg-night-2"}`}
                    >
                      Buka Laporan Cepat <ArrowRight size={13} />
                    </button>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      </section>

      {/* ===== 4. backup ===== */}
      <section className="rounded-2xl border border-line bg-panel p-5 shadow-card" aria-label="Backup dan keamanan data">
        <h2 className="flex items-center gap-2 font-display text-sm font-black text-ink">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-night text-[11px] font-black text-cream">4</span>
          Backup & Keamanan Data
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {BACKUP_GUIDE.map((b) => (
            <div key={b.title} className="rounded-xl border border-line bg-paper p-3.5">
              <p className="flex items-center gap-1.5 font-display text-[12.5px] font-black text-ink">
                <Database size={13} className="text-amber-700" /> {b.title}
              </p>
              <p className="mt-1 text-[10.5px] font-medium leading-relaxed text-ink-soft">{b.desc}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 rounded-xl bg-night px-4 py-2.5 text-[10.5px] font-semibold text-cream/85">
          <b className="text-amber">Tips:</b> tombol Backup / Pulihkan / Reset berada di bagian bawah sidebar. Unduhan backup berupa file JSON — simpan di Google Drive atau flashdisk sekolah.
        </p>
      </section>

      {/* ===== 5. FAQ ===== */}
      <section className="rounded-2xl border border-line bg-panel p-5 shadow-card" aria-label="Pertanyaan umum">
        <h2 className="flex items-center gap-2 font-display text-sm font-black text-ink">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-night text-[11px] font-black text-cream">5</span>
          Pertanyaan Umum (FAQ)
        </h2>
        <div className="mt-3 space-y-2.5">
          {FAQ.map((f, i) => (
            <details key={f.q} open={i === 0} className="group rounded-xl border border-line bg-paper px-4 py-3">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[12px] font-extrabold text-ink">
                <span className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-amber-700">Q{i + 1}</span>
                  {f.q}
                </span>
                <ArrowRight size={14} className="shrink-0 rotate-90 text-ink-soft transition group-open:-rotate-90" />
              </summary>
              <p className="mt-2 border-t border-line pt-2 text-[11px] font-medium leading-relaxed text-ink-soft">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ===== footer ===== */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-night px-5 py-4 text-cream">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-amber">
            <BookOpen size={18} />
          </span>
          <div>
            <p className="font-display text-[13px] font-black">Masih ada yang membingungkan?</p>
            <p className="text-[10.5px] font-medium text-cream/70">Tanya asisten AI di menu AI, SOP & Dokumen — bisa menjawab dari data aplikasi secara offline.</p>
          </div>
        </div>
        <button
          onClick={() => navigate("dokumen")}
          className="flex items-center gap-2 rounded-xl bg-amber px-4 py-2.5 text-[10.5px] font-extrabold uppercase tracking-wider text-night transition hover:brightness-105"
        >
          Buka AI, SOP & Dokumen <ArrowRight size={14} />
        </button>
      </div>
    </div>
  );
}
