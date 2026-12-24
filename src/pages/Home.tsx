import { ArrowLeftRight, ArrowRight, Bot, ClipboardList, Package, ShieldCheck, Sparkles } from "lucide-react";
import { useStore } from "../lib/store";
import LogoMark from "../components/Logo";

const FEATURES = [
  {
    icon: Package,
    title: "Inventaris Ber-QR Code",
    desc: "142+ aset terdata dengan kode, kondisi, nilai, dan kartu inventaris per ruangan.",
  },
  {
    icon: ArrowLeftRight,
    title: "Peminjaman & Perawatan",
    desc: "Alur persetujuan, foto peminjam, denda keterlambatan, hingga jadwal maintenance berkala.",
  },
  {
    icon: Bot,
    title: "41 Dokumen & 6 SOP",
    desc: "Dokumen administrasi siap cetak sesuai peran, lengkap dengan pratinjau, Excel, dan PDF.",
  },
  {
    icon: ClipboardList,
    title: "Laporan Sesuai Peran",
    desc: "Laporan cepat yang dikurasi untuk Guru, Toolman, Kaprog, Kepsek, Ketua, dan Super Admin.",
  },
];

const ROLES = ["Guru", "Toolman", "Kaprog DKV", "Kepala Sekolah", "Ketua Bengkel", "Super Admin"];

export default function Home() {
  const { navigate, db } = useStore();

  return (
    <div className="dot-grid relative min-h-screen overflow-x-hidden bg-night text-cream">
      {/* ===== navigasi atas ===== */}
      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <div className="flex items-center gap-3">
          {db.docSettings.schoolLogo ? (
            <img src={db.docSettings.schoolLogo} alt="Logo sekolah" className="h-10 w-10 rounded-xl border border-white/10 bg-white/95 object-contain" />
          ) : (
            <LogoMark size={40} dark />
          )}
          <div>
            <p className="font-display text-lg font-black leading-none tracking-tight text-cream">
              DKV<span className="text-flame">-</span>WLMS
            </p>
            <p className="mt-1 text-[8px] font-bold uppercase tracking-[0.28em] text-cream/55">{db.docSettings.schoolName || "SMK Negeri 2 Majalengka"}</p>
          </div>
        </div>
        <button
          onClick={() => navigate("login")}
          className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-cream transition hover:border-amber/50 hover:bg-white/10"
        >
          Masuk <ArrowRight size={14} />
        </button>
      </header>

      {/* ===== hero ===== */}
      <section className="relative z-10 mx-auto max-w-6xl px-5 pb-16 pt-10 text-center sm:px-8 sm:pt-16">
        <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-amber/30 bg-amber/10 px-4 py-1.5">
          <Sparkles size={12} className="text-amber" />
          <span className="text-[9px] font-extrabold uppercase tracking-[0.22em] text-amber">
            Kompetensi Keahlian Desain Komunikasi Visual
          </span>
        </div>

        <h1 className="mx-auto mt-6 max-w-3xl font-display text-[34px] font-black leading-[1.06] tracking-tight text-cream sm:text-[46px] xl:text-[54px]">
          Satu sistem untuk seluruh{" "}
          <span className="relative inline-block text-flame">
            bengkel
            <svg className="absolute -bottom-1.5 left-0 w-full" viewBox="0 0 200 12" fill="none" aria-hidden>
              <path d="M2 8c60-5 130-5 196 0" stroke="#e9a03b" strokeWidth="4" strokeLinecap="round" opacity="0.9" />
            </svg>
          </span>{" "}
          &amp; laboratorium DKV.
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-[13px] font-medium leading-relaxed text-cream/75">
          Fasilitas B1–B5, studio foto, podcast, percetakan, dan gudang — inventaris, peminjaman alat,
          kegiatan praktik, SOP resmi, dan laporan operasional dalam satu tempat.
        </p>

        {/* chip fasilitas */}
        <div className="mx-auto mt-6 flex max-w-2xl flex-wrap justify-center gap-1.5">
          {["B1", "B2", "B3", "B4", "B5", "Studio Foto", "Podcast", "Percetakan", "Gudang", "Ruang Guru"].map((f) => (
            <span key={f} className="rounded-lg border border-white/12 bg-white/6 px-2.5 py-1 text-[9.5px] font-bold text-cream/85">
              {f}
            </span>
          ))}
        </div>

        {/* kartu fitur */}
        <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-2xl border border-white/10 bg-white/5 p-4 text-left backdrop-blur-sm">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber/15 text-amber">
                <f.icon size={17} strokeWidth={1.8} />
              </span>
              <p className="mt-3 font-display text-[13px] font-black text-cream">{f.title}</p>
              <p className="mt-1 text-[10.5px] font-medium leading-relaxed text-cream/65">{f.desc}</p>
            </div>
          ))}
        </div>

        {/* CTA login */}
        <div className="mx-auto mt-10 max-w-xl rounded-3xl border border-white/12 bg-gradient-to-b from-white/8 to-white/3 p-6 sm:p-8">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal/15 text-teal">
            <ShieldCheck size={24} strokeWidth={1.8} />
          </span>
          <p className="mt-3 font-display text-lg font-black text-cream">Siap masuk?</p>
          <p className="mx-auto mt-1.5 max-w-md text-[11.5px] font-medium leading-relaxed text-cream/70">
            Masuk dengan akun dinas Anda sendiri — setiap peran membuka dokumen, laporan, dan tugas
            yang berbeda. Tidak ada akun demo yang dibagikan.
          </p>
          <button
            onClick={() => navigate("login")}
            className="group mt-5 inline-flex h-13 items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-flame to-flame-deep px-8 py-4 text-[13px] font-extrabold uppercase tracking-[0.14em] text-white shadow-[0_16px_34px_-12px_rgb(228_87_46/0.8)] transition hover:brightness-105 active:scale-[0.99]"
          >
            Masuk ke Aplikasi
            <ArrowRight size={17} className="transition-transform duration-200 group-hover:translate-x-1" />
          </button>
          <p className="mt-3 text-[10px] font-semibold text-cream/50">Belum punya akses? Hubungi Super Admin sekolah.</p>
        </div>

        {/* peran */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
          <span className="text-[9px] font-black uppercase tracking-[0.24em] text-cream/45">Enam peran:</span>
          {ROLES.map((r) => (
            <span key={r} className="rounded-full border border-white/12 bg-white/5 px-3 py-1.5 text-[9.5px] font-bold text-cream/80">
              {r}
            </span>
          ))}
        </div>
      </section>

      {/* ===== footer ===== */}
      <footer className="relative z-10 border-t border-white/8 px-5 py-6 text-center">
        <p className="text-[10px] font-semibold text-cream/45">
          © 2026 {db.docSettings.schoolName || "SMK Negeri 2 Majalengka"} — DKV-WLMS · Sistem Manajemen Bengkel &amp; Laboratorium DKV
        </p>
      </footer>
    </div>
  );
}
