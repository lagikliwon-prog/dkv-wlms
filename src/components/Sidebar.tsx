import {
  ArrowLeftRight,
  Bot,
  BookOpen,
  Building2,
  CalendarDays,
  ClipboardList,
  Download,
  FilePlus,
  LayoutDashboard,
  Package,
  Upload,
  Users,
  Warehouse,
  Wrench,
  X,
} from "lucide-react";
import { createPortal } from "react-dom";
import { useStore, type Route } from "../lib/store";
import LogoMark, { Wordmark } from "./Logo";
import { Avatar } from "./ui";
import { ROLE_LABEL } from "../types";
import { exportJSON, readFileText, stampedFilename } from "../lib/io";
import { LogOut, RotateCcw } from "lucide-react";
import { useRef, useState } from "react";

interface NavItem {
  id: Route;
  label: string;
  icon: typeof LayoutDashboard;
  section: "MENU UTAMA" | "OPERASIONAL" | "LAPORAN & SISTEM";
  badge?: number;
  perm?: "viewReports" | "manageUsers";
}

export default function Sidebar({ mobileOpen, onCloseMobile }: { mobileOpen: boolean; onCloseMobile: () => void }) {
  const store = useStore();
  const { db, user, route, navigate, can, logout, resetData, startFresh, toast, restoreBackup } = store;
  const backupRef = useRef<HTMLInputElement>(null);
  const [showFresh, setShowFresh] = useState(false);
  if (!user) return null;

  const doBackup = () => {
    exportJSON(stampedFilename("dkv-wlms-backup", "json"), db);
    toast("success", "Backup diunduh", "Simpan file JSON sebagai cadangan data.");
  };
  const doRestore = async (file: File | undefined | null) => {
    if (!file) return;
    try {
      const text = await readFileText(file);
      restoreBackup(JSON.parse(text));
    } catch {
      toast("error", "File tidak valid", "Pilih file backup JSON hasil tombol Backup.");
    }
  };

  const pendingLoans = db.loans.filter((l) => l.status === "menunggu").length;
  const lowStock = db.materials.filter((m) => m.stock < m.minStock).length;
  const overdue = db.loans.filter((l) => (l.status === "dipinjam" && l.dueDate < new Date().toISOString().slice(0, 10)) || l.status === "terlambat").length;
  const maintOpen = db.maintenance.filter((m) => m.status !== "selesai").length;

  const items: NavItem[] = [
    { id: "dashboard", label: "Dasbor", icon: LayoutDashboard, section: "MENU UTAMA" },
    { id: "fasilitas", label: "Fasilitas & Studio", icon: Building2, section: "OPERASIONAL" },
    { id: "inventaris", label: "Inventaris QR", icon: Package, section: "OPERASIONAL" },
    { id: "peminjaman", label: "Peminjaman Alat", icon: ArrowLeftRight, section: "OPERASIONAL", badge: pendingLoans + overdue },
    { id: "kegiatan", label: "Kegiatan Praktik", icon: CalendarDays, section: "OPERASIONAL" },
    { id: "bahan", label: "Stok Bahan", icon: Warehouse, section: "OPERASIONAL", badge: lowStock },
    { id: "pemeliharaan", label: "Pemeliharaan", icon: Wrench, section: "OPERASIONAL", badge: maintOpen },
    { id: "laporan", label: "Laporan Operasional", icon: ClipboardList, section: "LAPORAN & SISTEM", perm: "viewReports" },
    { id: "dokumen", label: "AI, SOP & Dokumen", icon: Bot, section: "LAPORAN & SISTEM" },
    { id: "pengguna", label: "Pengguna & Peran", icon: Users, section: "LAPORAN & SISTEM", perm: "manageUsers" },
    { id: "panduan", label: "Panduan", icon: BookOpen, section: "LAPORAN & SISTEM" },
  ];

  const visible = items.filter((i) => {
    if (i.perm === "viewReports") return can("viewReports");
    if (i.perm === "manageUsers") return can("manageUsers");
    return true;
  });

  const sections = ["MENU UTAMA", "OPERASIONAL", "LAPORAN & SISTEM"] as const;

  const body = (
    <aside className="flex h-full w-[268px] flex-col bg-night text-cream">
      {/* ===== header / logo ===== */}
      <div className="flex items-center justify-between gap-2 border-b border-white/5 px-5 pb-5 pt-5">
        <div className="flex items-center gap-3">
          {db.docSettings.schoolLogo ? (
            <img src={db.docSettings.schoolLogo} alt="Logo sekolah" className="h-[42px] w-[42px] shrink-0 rounded-xl border border-white/10 bg-white/95 object-contain" />
          ) : (
            <LogoMark size={42} dark />
          )}
          <Wordmark />
        </div>
        <button onClick={onCloseMobile} className="rounded-lg p-1.5 text-cream/60 hover:bg-white/5 lg:hidden" aria-label="Tutup menu">
          <X size={18} />
        </button>
      </div>

      {/* ===== identitas sekolah ===== */}
      <div className="mx-4 mt-4 rounded-2xl border border-white/8 bg-night-2 px-4 py-3">
        <p className="text-[8.5px] font-extrabold uppercase tracking-[0.24em] text-amber/90">{db.docSettings.schoolName || "SMK Negeri 2 Majalengka"}</p>
        <p className="mt-1 text-[10.5px] font-semibold leading-snug text-cream/75">
          {db.docSettings.schoolMajor || "Kompetensi Keahlian Desain Komunikasi Visual"}
        </p>
        <div className="mt-2 flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 anim-pulse-dot rounded-full bg-emerald-400" />
          <span className="text-[9.5px] font-semibold text-cream/50">{db.facilities.length} fasilitas terpantau · Semester {db.docSettings.semester} {db.docSettings.tahunAjaran}</span>
        </div>
      </div>

      {/* ===== navigasi ===== */}
      <nav className="scrollbar-thin mt-3 flex-1 overflow-y-auto px-3 pb-4" aria-label="Navigasi utama">
        {sections.map((sec) => {
          const secItems = visible.filter((i) => i.section === sec);
          if (secItems.length === 0) return null;
          return (
            <div key={sec} className="mt-4 first:mt-1">
              <p className="px-3 pb-1.5 text-[8px] font-black uppercase tracking-[0.28em] text-cream/35">{sec}</p>
              <ul className="space-y-1">
                {secItems.map((item) => {
                  const active = route === item.id;
                  const Icon = item.icon;
                  return (
                    <li key={item.id}>
                      <button
                        onClick={() => {
                          navigate(item.id);
                          onCloseMobile();
                        }}
                        aria-current={active ? "page" : undefined}
                        className={`group relative flex w-full items-center gap-3 rounded-xl px-3 py-[9px] text-left text-[12px] font-semibold transition-all duration-150 ${
                          active ? "bg-gradient-to-r from-flame to-[#c7431f] text-white shadow-[0_8px_18px_-8px_rgb(228_87_46/0.7)]" : "text-cream/62 hover:bg-white/5 hover:text-cream"
                        }`}
                      >
                        <Icon size={17} strokeWidth={2} className={active ? "text-white" : "text-cream/45 transition group-hover:text-amber"} />
                        <span className="flex-1 truncate">{item.label}</span>
                        {item.badge ? (
                          <span className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[9px] font-black ${active ? "bg-white/25 text-white" : "bg-flame text-white"}`}>
                            {item.badge}
                          </span>
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      {/* ===== footer pengguna ===== */}
      <div className="border-t border-white/5 px-4 py-4">
        <div className="flex items-center gap-3">
          <Avatar name={user.name} size={40} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11.5px] font-bold leading-tight text-cream">{user.name}</p>
            <p className="mt-0.5 truncate text-[9px] font-extrabold uppercase tracking-[0.14em] text-amber/80">{ROLE_LABEL[user.role]}</p>
          </div>
          <button
            onClick={logout}
            title="Keluar dari aplikasi"
            aria-label="Keluar"
            className="rounded-xl border border-white/8 bg-night-2 p-2 text-cream/55 transition hover:border-flame/40 hover:text-flame"
          >
            <LogOut size={16} />
          </button>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-1.5">
          <button
            onClick={doBackup}
            title="Unduh cadangan seluruh data (JSON)"
            className="flex items-center justify-center gap-1 rounded-xl border border-white/6 px-2 py-1.5 text-[9px] font-bold uppercase tracking-[0.12em] text-cream/45 transition hover:border-teal/50 hover:text-teal"
          >
            <Download size={11} /> Backup
          </button>
          <button
            onClick={() => backupRef.current?.click()}
            title="Pulihkan data dari file backup JSON"
            className="flex items-center justify-center gap-1 rounded-xl border border-white/6 px-2 py-1.5 text-[9px] font-bold uppercase tracking-[0.12em] text-cream/45 transition hover:border-teal/50 hover:text-teal"
          >
            <Upload size={11} /> Pulihkan
          </button>
          <button
            onClick={() => {
              if (window.confirm("Kembalikan seluruh data ke kondisi demo awal? Perubahan lokal akan hilang.")) resetData();
            }}
            title="Reset data ke kondisi demo awal"
            className="flex items-center justify-center gap-1 rounded-xl border border-white/6 px-2 py-1.5 text-[9px] font-bold uppercase tracking-[0.12em] text-cream/45 transition hover:border-white/15 hover:text-cream/80"
          >
            <RotateCcw size={11} /> Reset
          </button>
        </div>
        {user.role === "superadmin" && (
          <button
            onClick={() => setShowFresh(true)}
            title="Kosongkan data demo & mulai aplikasi baru (Super Admin)"
            className="mt-1.5 flex w-full items-center justify-center gap-1 rounded-xl border border-flame/40 bg-flame/10 px-2 py-1.5 text-[9px] font-bold uppercase tracking-[0.12em] text-flame transition hover:bg-flame/20"
          >
            <FilePlus size={11} /> Data Baru
          </button>
        )}
        <input
          ref={backupRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            void doRestore(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>
    </aside>
  );

  return (
    <>
      {/* desktop */}
      <div className="print-hidden fixed inset-y-0 left-0 z-30 hidden lg:block">{body}</div>
      {/* mobile drawer */}
      <div
        className={`print-hidden fixed inset-0 z-40 lg:hidden ${mobileOpen ? "" : "pointer-events-none"}`}
        aria-hidden={!mobileOpen}
      >
        <div
          className={`absolute inset-0 bg-night/70 backdrop-blur-sm transition-opacity duration-200 ${mobileOpen ? "opacity-100" : "opacity-0"}`}
          onClick={onCloseMobile}
        />
        <div className={`absolute inset-y-0 left-0 shadow-pop transition-transform duration-250 ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>
          {body}
        </div>
      </div>

      {/* modal: mulai aplikasi baru (kosongkan data demo) */}
      {showFresh &&
        createPortal(
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-night/60 p-4 backdrop-blur-[3px]"
            onClick={() => setShowFresh(false)}
            role="dialog"
            aria-modal="true"
            aria-labelledby="fresh-title"
          >
            <div
              className="w-full max-w-md rounded-2xl border border-line bg-panel p-5 shadow-pop anim-modal"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3">
                <span className="rounded-xl bg-flame-soft p-2.5 text-flame-deep">
                  <FilePlus size={18} />
                </span>
                <div>
                  <h3 id="fresh-title" className="font-display text-[15px] font-bold tracking-tight text-ink">
                    Mulai Aplikasi Baru?
                  </h3>
                  <p className="text-[9px] font-black uppercase tracking-[0.14em] text-ink-soft">Kosongkan seluruh data demo</p>
                </div>
              </div>

              <div className="mt-4 space-y-2 rounded-xl border border-line bg-card p-3 text-[10.5px] font-medium leading-relaxed text-ink-soft">
                <p>
                  <b className="text-teal">Tetap dipertahankan:</b> akun Super Admin, struktur ruangan/fasilitas, dan pengaturan
                  dokumen (periode, kop, pejabat penandatangan).
                </p>
                <p>
                  <b className="text-[#b3382a]">Dikosongkan:</b> aset inventaris, stok bahan, pengguna lain, peminjaman alat,
                  kegiatan praktik, work order, pemeliharaan, notifikasi, dan riwayat log.
                </p>
              </div>

              <p className="mt-2.5 text-[9.5px] font-semibold text-ink-soft">
                Saran: unduh <b>Backup</b> dulu agar data demo dapat dipulihkan kapan saja melalui tombol Pulihkan.
              </p>

              <div className="mt-4 flex gap-2">
                <button
                  onClick={() => setShowFresh(false)}
                  className="flex-1 rounded-xl border border-line bg-card px-4 py-2.5 text-[10px] font-extrabold uppercase tracking-wider text-ink-soft transition hover:text-ink"
                >
                  Batal
                </button>
                <button
                  onClick={() => {
                    startFresh();
                    setShowFresh(false);
                  }}
                  className="flex-1 rounded-xl bg-[#b3382a] px-4 py-2.5 text-[10px] font-extrabold uppercase tracking-wider text-white transition hover:brightness-110"
                >
                  Kosongkan &amp; Mulai Baru
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
