import { useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, Menu, Search, AlertTriangle, Info, CheckCircle2, OctagonAlert } from "lucide-react";
import { useStore, type Route } from "../lib/store";
import { ROLE_LABEL } from "../types";
import { fmtDateFull, timeAgo } from "../lib/utils";

const PAGE_TITLES: Record<Route, string> = {
  dashboard: "Dasbor Operasional",
  fasilitas: "Fasilitas & Studio",
  inventaris: "Inventaris Ber-QR Code",
  peminjaman: "Peminjaman Alat",
  kegiatan: "Kegiatan Praktik",
  bahan: "Stok Bahan Praktik",
  pemeliharaan: "Pemeliharaan Fasilitas",
  laporan: "Laporan Operasional",
  pengguna: "Pengguna & Peran (RBAC)",
  dokumen: "AI, SOP & Dokumen",
  panduan: "Panduan Penggunaan",
  home: "Beranda",
  login: "Masuk",
};

const kindStyle = {
  danger: { icon: <OctagonAlert size={15} />, cls: "bg-[#fbe4e1] text-[#b3382a]" },
  warning: { icon: <AlertTriangle size={15} />, cls: "bg-amber-soft text-[#9a6a10]" },
  info: { icon: <Info size={15} />, cls: "bg-[#e3ecfa] text-[#2a4d8f]" },
  success: { icon: <CheckCircle2 size={15} />, cls: "bg-teal-soft text-teal" },
};

export default function TopBar({ onOpenMobile }: { onOpenMobile: () => void }) {
  const { db, route, user, navigate, globalQuery, setGlobalQuery, markAllRead } = useStore();
  const [bellOpen, setBellOpen] = useState(false);
  const bellRef = useRef<HTMLDivElement>(null);
  const unread = db.notifications.filter((n) => !n.read).length;

  useEffect(() => {
    if (!bellOpen) return;
    const h = (e: MouseEvent) => {
      if (!bellRef.current?.contains(e.target as Node)) setBellOpen(false);
    };
    window.addEventListener("mousedown", h);
    return () => window.removeEventListener("mousedown", h);
  }, [bellOpen]);

  if (!user) return null;

  return (
    <header className="print-hidden sticky top-0 z-20 border-b border-line bg-paper/85 backdrop-blur-md">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
        <button onClick={onOpenMobile} className="rounded-xl border border-line bg-panel p-2 text-ink lg:hidden" aria-label="Buka menu">
          <Menu size={18} />
        </button>

        {/* breadcrumb */}
        <div className="hidden min-w-0 md:block">
          <p className="text-[8.5px] font-black uppercase tracking-[0.3em] text-ink-soft/80">DKV-WLMS</p>
          <h1 className="truncate font-display text-[15px] font-bold leading-tight tracking-tight text-ink">{PAGE_TITLES[route]}</h1>
        </div>

        {/* pencarian global */}
        <form
          className="relative ml-auto w-full max-w-[190px] sm:max-w-xs md:max-w-sm"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            navigate("inventaris");
          }}
        >
          <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-soft" />
          <input
            value={globalQuery}
            onChange={(e) => setGlobalQuery(e.target.value)}
            placeholder="Cari aset, kode QR, bahan… (Enter)"
            aria-label="Pencarian global"
            className="h-10 w-full rounded-2xl border border-line bg-panel pl-10 pr-4 text-[12px] font-medium text-ink shadow-sm outline-none transition placeholder:text-ink-soft/60 focus:border-flame focus:ring-2 focus:ring-flame/20"
          />
          <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-line bg-paper px-1.5 py-0.5 font-mono text-[9px] font-bold text-ink-soft sm:block">
            QR
          </kbd>
        </form>

        {/* tanggal */}
        <div className="hidden h-10 items-center rounded-2xl border border-line bg-panel px-3 text-[10px] font-bold leading-tight text-ink-soft xl:flex">
          {fmtDateFull(new Date().toISOString())}
        </div>

        {/* ===== lonceng notifikasi ===== */}
        <div className="relative" ref={bellRef}>
          <button
            onClick={() => setBellOpen((v) => !v)}
            aria-label={`Notifikasi, ${unread} belum dibaca`}
            aria-expanded={bellOpen}
            className="relative rounded-2xl border border-line bg-panel p-2.5 text-ink transition hover:border-flame/40 hover:text-flame-deep"
          >
            <Bell size={17} strokeWidth={2} />
            {unread > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-paper bg-flame px-1 text-[8.5px] font-black text-white">
                {unread}
              </span>
            )}
          </button>

          {bellOpen && (
            <div className="anim-modal absolute right-0 z-30 mt-2 w-[min(92vw,380px)] overflow-hidden rounded-2xl border border-line bg-panel shadow-pop">
              <div className="flex items-center justify-between gap-2 border-b border-line bg-card px-4 py-2.5">
                <p className="text-[11px] font-black uppercase tracking-[0.14em] text-ink">Notifikasi</p>
                <button onClick={markAllRead} className="flex items-center gap-1 rounded-lg px-2 py-1 text-[9.5px] font-bold text-teal transition hover:bg-teal-soft">
                  <CheckCheck size={12} /> Tandai semua dibaca
                </button>
              </div>
              <ul className="scrollbar-thin max-h-[380px] divide-y divide-line overflow-y-auto">
                {db.notifications.map((n) => (
                  <li key={n.id} className={`flex items-start gap-2.5 px-4 py-3 transition ${n.read ? "opacity-60" : "bg-flame-soft/30"}`}>
                    <span className={`mt-0.5 shrink-0 rounded-lg p-1.5 ${kindStyle[n.kind].cls}`}>{kindStyle[n.kind].icon}</span>
                    <span className="min-w-0">
                      <span className="block text-[11px] font-bold leading-snug text-ink">{n.title}</span>
                      <span className="mt-0.5 block text-[10px] leading-snug text-ink-soft">{n.detail}</span>
                      <span className="mt-1 block font-mono text-[8.5px] font-semibold uppercase tracking-wider text-ink-soft/70">{timeAgo(n.time)}</span>
                    </span>
                    {!n.read && <span className="ml-auto mt-1.5 h-2 w-2 shrink-0 rounded-full bg-flame" />}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* peran */}
        <div className="hidden h-10 items-center gap-2 rounded-2xl border border-ink/10 bg-night px-3 text-cream md:flex" title="Hak akses sesuai peran">
          <span className="h-2 w-2 rounded-full bg-amber" />
          <span className="text-[9px] font-black uppercase tracking-[0.18em] text-amber">{ROLE_LABEL[user.role]}</span>
        </div>
      </div>
    </header>
  );
}
