import { useMemo } from "react";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  CalendarClock,
  HandHelping,
  History,
  Package,
  Printer,
  TrendingUp,
  Warehouse,
  Wrench,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useStore } from "../lib/store";
import { ROLE_TASKS } from "../lib/roleGuide";
import { Avatar, Badge, StatCard } from "../components/ui";
import { fmtDateFull, fmtNum, isOverdue, timeAgo, todayStr } from "../lib/utils";
import { ROLE_LABEL, LOAN_STATUS_LABEL } from "../types";

const PIE_COLORS = ["#e4572e", "#0e6e5c", "#e9a03b", "#2a6f97", "#9b5de5", "#ef476f", "#847577", "#264653"];
const TREND = [
  { bln: "Jul", dipinjam: 24, kembali: 22 },
  { bln: "Agu", dipinjam: 31, kembali: 28 },
  { bln: "Sep", dipinjam: 27, kembali: 26 },
  { bln: "Okt", dipinjam: 38, kembali: 34 },
  { bln: "Nov", dipinjam: 42, kembali: 39 },
];

function LoanBadge({ status }: { status: string }) {
  const map: Record<string, { tone: "green" | "amber" | "red" | "slate" | "blue"; }> = {
    menunggu: { tone: "amber" },
    dipinjam: { tone: "blue" },
    terlambat: { tone: "red" },
    dikembalikan: { tone: "green" },
    ditolak: { tone: "slate" },
  };
  return <Badge tone={map[status]?.tone ?? "slate"} dot>{LOAN_STATUS_LABEL[status as keyof typeof LOAN_STATUS_LABEL]}</Badge>;
}

export default function Dashboard() {
  const store = useStore();
  const { db, user, navigate, setGlobalQuery, can } = store;

  const stats = useMemo(() => {
    const totalUnit = db.items.reduce((s, i) => s + i.stock, 0);
    const availUnit = db.items.reduce((s, i) => s + i.available, 0);
    const totalAssetValue = db.items.reduce((s, i) => s + i.stock * i.price, 0);
    const activeBorrowed = db.loans.filter((l) => l.status === "dipinjam" || l.status === "terlambat").reduce((s, l) => s + l.qty, 0);
    const pending = db.loans.filter((l) => l.status === "menunggu").length;
    const overdueList = db.loans.filter((l) => l.status === "terlambat" || (l.status === "dipinjam" && isOverdue(l.dueDate)));
    const lowStock = db.materials.filter((m) => m.stock < m.minStock);
    const upcoming = db.activities.filter((a) => a.date >= todayStr());
    const maintOpen = db.maintenance.filter((m) => m.status !== "selesai");
    return { totalUnit, availUnit, totalAssetValue, activeBorrowed, pending, overdueList, lowStock, upcoming, maintOpen };
  }, [db]);

  const categoryDist = useMemo(() => {
    const map = new Map<string, number>();
    db.items.forEach((i) => map.set(i.category, (map.get(i.category) ?? 0) + i.stock));
    return Array.from(map.entries()).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [db.items]);

  const decLoans = db.loans.filter((l) => l.borrowedAt.startsWith("2026-12")).length;
  const decReturned = db.loans.filter((l) => l.returnedAt?.startsWith("2026-12")).length;
  const trend = [...TREND, { bln: "Des", dipinjam: decLoans + 14, kembali: decReturned + 12 }];

  const utilFacilities = useMemo(
    () => [...db.facilities].sort((a, b) => b.utilization - a.utilization).slice(0, 6),
    [db.facilities]
  );
  const maxUtil = Math.max(...utilFacilities.map((f) => f.utilization), 1);

  const hour = new Date().getHours();
  const greet = hour < 11 ? "Selamat pagi" : hour < 15 ? "Selamat siang" : hour < 18 ? "Selamat sore" : "Selamat malam";
  const firstName = (user?.name ?? "").split(",")[0].split(" ")[0];
  const attention: { icon: typeof Wrench; tone: string; title: string; sub: string; action: () => void }[] = [
    ...(stats.overdueList.length
      ? [{
          icon: AlertTriangle, tone: "bg-[#fbe4e1] text-[#b3382a]",
          title: `${stats.overdueList.length} peminjaman terlambat`,
          sub: stats.overdueList.map((l) => l.itemName.split(" ").slice(0, 3).join(" ")).join(" · "),
          action: () => { setGlobalQuery(""); navigate("peminjaman"); },
        }]
      : []),
    ...(stats.lowStock.length
      ? [{
          icon: Package, tone: "bg-amber-soft text-[#9a6a10]",
          title: `${stats.lowStock.length} bahan di bawah minimum`,
          sub: stats.lowStock.slice(0, 3).map((m) => m.name.split(" ").slice(0, 3).join(" ")).join(" · "),
          action: () => navigate("bahan"),
        }]
      : []),
    ...(stats.maintOpen.length
      ? [{
          icon: Wrench, tone: "bg-[#e3ecfa] text-[#2a4d8f]",
          title: `${stats.maintOpen.length} pemeliharaan berjalan/terjadwal`,
          sub: stats.maintOpen.map((m) => m.title.split("—")[0].trim().slice(0, 44)).join(" · "),
          action: () => navigate("pemeliharaan"),
        }]
      : []),
  ];

  return (
    <div className="space-y-5 p-4 sm:p-6">
      {/* ===== sapaan ===== */}
      <div className="flex flex-wrap items-end justify-between gap-4 anim-fade-up">
        <div>
          <p className="text-[9.5px] font-black uppercase tracking-[0.3em] text-flame-deep">{fmtDateFull(todayStr())}</p>
          <h2 className="mt-1 font-display text-[26px] font-black leading-tight tracking-tight text-ink sm:text-[32px]">
            {greet}, <span className="text-flame">{firstName}!</span>
          </h2>
          <p className="mt-0.5 max-w-lg text-[11.5px] font-medium text-ink-soft">
            Ringkasan operasional bengkel &amp; laboratorium DKV hari ini — {stats.pending} pengajuan menunggu,{" "}
            {stats.overdueList.length} alat terlambat dikembalikan.
          </p>
        </div>
        {can("viewReports") && (
          <button
            onClick={() => navigate("laporan")}
            className="group flex items-center gap-2 rounded-2xl border border-night bg-night px-4 py-2.5 text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-cream shadow-card transition hover:bg-night-2"
          >
            <Printer size={14} /> Laporan Bulanan
            <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" />
          </button>
        )}
      </div>

      {/* ===== stat cards ===== */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4 anim-fade-up" style={{ animationDelay: "60ms" }}>
        <StatCard label="Total Unit Aset" value={fmtNum(stats.totalUnit)} sub={`${fmtNum(stats.availUnit)} unit tersedia · ${stats.totalAssetValue >= 1e9 ? `Rp ${(stats.totalAssetValue / 1e9).toFixed(2)} M` : ""} nilai aset`} icon={<Package size={22} strokeWidth={1.8} />} tone="flame" onClick={() => navigate("inventaris")} />
        <StatCard label="Sedang Dipinjam" value={String(stats.activeBorrowed)} sub={`${stats.pending} menunggu persetujuan`} icon={<HandHelping size={22} strokeWidth={1.8} />} tone="teal" onClick={() => navigate("peminjaman")} />
        <StatCard label="Bahan Menipis" value={String(stats.lowStock.length)} sub="di bawah stok minimum" icon={<Warehouse size={22} strokeWidth={1.8} />} tone="amber" onClick={() => navigate("bahan")} />
        <StatCard label="Praktik Terjadwal" value={String(stats.upcoming.length)} sub={`${stats.maintOpen.length} pemeliharaan terbuka`} icon={<CalendarClock size={22} strokeWidth={1.8} />} tone="night" onClick={() => navigate("kegiatan")} />
      </div>

      {/* ===== ringkasan tugas peran ===== */}
      {user && (
        <div className="grid grid-cols-12 gap-4">
          <section
            className="col-span-12 rounded-2xl border border-line bg-panel p-5 shadow-card anim-fade-up"
            style={{ animationDelay: "85ms" }}
            aria-label="Ringkasan tugas peran"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="rounded-xl bg-night px-2.5 py-1 text-[9.5px] font-extrabold uppercase tracking-wider text-cream">
                  {ROLE_LABEL[user.role]}
                </span>
                <h2 className="font-display text-[15px] font-black text-ink">Tugas Peran Anda saat Masuk</h2>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => navigate("panduan")}
                  className="flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-2 text-[10px] font-extrabold uppercase tracking-wider text-ink transition hover:bg-paper"
                >
                  Panduan Lengkap <ArrowRight size={13} />
                </button>
                {can("viewReports") && (
                  <button
                    onClick={() => navigate("laporan")}
                    className="rounded-xl border border-line bg-white px-3 py-2 text-[10px] font-extrabold uppercase tracking-wider text-ink transition hover:bg-paper"
                  >
                    Laporan Cepat
                  </button>
                )}
                <button
                  onClick={() => navigate("dokumen")}
                  className="rounded-xl border border-line bg-white px-3 py-2 text-[10px] font-extrabold uppercase tracking-wider text-ink transition hover:bg-paper"
                >
                  Dokumen Saya
                </button>
              </div>
            </div>
            <ol className="mt-3 grid gap-2 sm:grid-cols-2">
              {ROLE_TASKS[user.role].map((t, i) => (
                <li key={i} className="flex items-start gap-2 rounded-xl border border-line bg-paper px-3 py-2 text-[11px] font-medium text-ink-soft">
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-md bg-night text-[9px] font-black text-cream">
                    {i + 1}
                  </span>
                  <span>{t}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}

      {/* ===== grafik + terbaru ===== */}
      <div className="grid grid-cols-12 gap-4">
        {/* tren peminjaman */}
        <section className="col-span-12 rounded-2xl border border-line bg-panel p-5 shadow-card lg:col-span-7 anim-fade-up" style={{ animationDelay: "110ms" }} aria-label="Tren peminjaman">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 font-display text-[15px] font-bold tracking-tight text-ink"><TrendingUp size={16} className="text-flame" /> Tren Peminjaman Alat</h3>
              <p className="mt-0.5 text-[10px] font-semibold text-ink-soft">6 bulan terakhir · Juli – Desember 2026</p>
            </div>
            <Badge tone="flame">+12,4% vs 2025</Badge>
          </div>
          <div className="mt-4 h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 6, right: 4, left: -14, bottom: 0 }}>
                <defs>
                  <linearGradient id="gPinjam" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#e4572e" stopOpacity={0.85} />
                    <stop offset="95%" stopColor="#e4572e" stopOpacity={0.04} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 5" stroke="#e3dfd0" vertical={false} />
                <XAxis dataKey="bln" tick={{ fontSize: 10.5, fill: "#6f6a5e", fontWeight: 700 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "#6f6a5e" }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ stroke: "#e4572e", strokeDasharray: "4 4" }}
                  contentStyle={{ borderRadius: 14, border: "1px solid #e3dfd0", background: "#fffdf8", fontSize: 11, fontWeight: 700, boxShadow: "0 12px 32px -12px rgb(33 29 25 / 0.4)" }}
                />
                <Area type="monotone" dataKey="dipinjam" name="Peminjaman" stroke="#e4572e" strokeWidth={2.4} fill="url(#gPinjam)" />
                <Area type="monotone" dataKey="kembali" name="Pengembalian" stroke="#0e6e5c" strokeWidth={2} strokeDasharray="5 4" fill="transparent" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* distribusi kategori */}
        <section className="col-span-12 rounded-2xl border border-line bg-panel p-5 shadow-card md:col-span-5 lg:col-span-5 anim-fade-up" style={{ animationDelay: "140ms" }} aria-label="Distribusi aset per kategori">
          <h3 className="flex items-center gap-2 font-display text-[15px] font-bold tracking-tight text-ink"><Boxes size={16} className="text-teal" /> Komposisi Aset per Kategori</h3>
          <p className="mt-0.5 text-[10px] font-semibold text-ink-soft">Berdasarkan jumlah unit terdata</p>
          <div className="mt-2 flex h-44 items-center gap-3">
            <div className="h-full w-[46%]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={categoryDist} dataKey="value" innerRadius={44} outerRadius={66} paddingAngle={3} strokeWidth={2} stroke="#fffdf8">
                    {categoryDist.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 14, border: "1px solid #e3dfd0", fontSize: 11, fontWeight: 700 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="scrollbar-thin max-h-full flex-1 space-y-1 overflow-y-auto pr-1">
              {categoryDist.map((c, i) => (
                <li key={c.name} className="flex items-center gap-1.5 text-[9.5px] font-semibold text-ink">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                  <span className="flex-1 truncate">{c.name}</span>
                  <span className="font-mono text-[9px] text-ink-soft">{c.value}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      {/* ===== utilitas + perlu perhatian + terbaru ===== */}
      <div className="grid grid-cols-12 gap-4">
        {/* utilisasi fasilitas */}
        <section className="col-span-12 rounded-2xl border border-line bg-panel p-5 shadow-card md:col-span-7 anim-fade-up" style={{ animationDelay: "170ms" }}>
          <div className="flex items-center justify-between">
            <h3 className="font-display text-[15px] font-bold tracking-tight text-ink">Utilisasi Fasilitas <span className="text-ink-soft">/ minggu</span></h3>
            <button onClick={() => navigate("fasilitas")} className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-flame-deep transition hover:text-flame">
              Semua fasilitas <ArrowUpRight size={12} />
            </button>
          </div>
          <ul className="mt-3 space-y-2.5">
            {utilFacilities.map((f) => (
              <li key={f.id}>
                <div className="flex items-center justify-between gap-2 text-[10.5px] font-bold text-ink">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="flex h-6 w-7 shrink-0 items-center justify-center rounded-md bg-night font-mono text-[8px] font-bold text-amber">{f.code}</span>
                    <span className="truncate">{f.name}</span>
                  </span>
                  <span className="font-mono text-[10px] text-ink-soft">{f.utilization}%</span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-paper">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{ width: `${(f.utilization / maxUtil) * 100}%`, background: `linear-gradient(90deg, ${f.accent}cc, ${f.accent})` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* perlu perhatian */}
        <section className="col-span-12 rounded-2xl border border-line bg-night p-5 text-cream shadow-card md:col-span-5 anim-fade-up" style={{ animationDelay: "200ms" }}>
          <h3 className="flex items-center gap-2 font-display text-[15px] font-bold tracking-tight text-cream">
            <span className="flex h-2.5 w-2.5 anim-pulse-dot rounded-full bg-flame" /> Perlu Perhatian Hari Ini
          </h3>
          <div className="mt-3 space-y-2">
            {attention.length === 0 && <p className="rounded-xl border border-white/10 bg-white/5 p-4 text-center text-[11px] font-semibold text-cream/70">Semua aman — tidak ada tindakan mendesak.</p>}
            {attention.map((a, i) => (
              <button key={i} onClick={a.action} className="group flex w-full items-start gap-3 rounded-2xl border border-white/8 bg-night-2 p-3 text-left transition hover:border-flame/35 hover:bg-night-3">
                <span className={`mt-0.5 shrink-0 rounded-xl p-2 ${a.tone}`}><a.icon size={16} strokeWidth={2} /></span>
                <span className="min-w-0">
                  <span className="block text-[11px] font-bold leading-snug text-cream">{a.title}</span>
                  <span className="mt-0.5 block truncate text-[9.5px] font-medium text-cream/55">{a.sub}</span>
                </span>
                <ArrowRight size={14} className="ml-auto mt-2 shrink-0 text-cream/35 transition group-hover:translate-x-0.5 group-hover:text-amber" />
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* ===== peminjaman terbaru + aktivitas ===== */}
      <div className="grid grid-cols-12 gap-4">
        <section className="col-span-12 overflow-hidden rounded-2xl border border-line bg-panel shadow-card lg:col-span-7 anim-fade-up" style={{ animationDelay: "230ms" }}>
          <div className="flex items-center justify-between border-b border-line bg-card px-5 py-3">
            <h3 className="font-display text-[15px] font-bold tracking-tight text-ink">Peminjaman Terbaru</h3>
            <button onClick={() => navigate("peminjaman")} className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-flame-deep transition hover:text-flame">
              Lihat semua <ArrowRight size={12} />
            </button>
          </div>
          <ul className="divide-y divide-line">
            {db.loans.slice(0, 5).map((l) => (
              <li key={l.id} className="flex items-center gap-3 px-5 py-2.5 transition hover:bg-card">
                <Avatar name={l.borrowerName} size={32} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-bold text-ink">{l.itemName} <span className="font-mono text-[9px] text-ink-soft">×{l.qty}</span></p>
                  <p className="truncate text-[9.5px] font-medium text-ink-soft">{l.borrowerName} · tenggat {l.dueDate.slice(8, 10)}/{l.dueDate.slice(5, 7)}</p>
                </div>
                <LoanBadge status={l.status === "dipinjam" && isOverdue(l.dueDate) ? "terlambat" : l.status} />
              </li>
            ))}
          </ul>
        </section>

        <section className="col-span-12 rounded-2xl border border-line bg-panel p-5 shadow-card lg:col-span-5 anim-fade-up" style={{ animationDelay: "260ms" }}>
          <h3 className="flex items-center gap-2 font-display text-[15px] font-bold tracking-tight text-ink"><History size={16} className="text-ink-soft" /> Log Aktivitas</h3>
          <ol className="mt-3 space-y-0 border-l-2 border-line pl-4">
            {db.log.slice(0, 6).map((entry) => (
              <li key={entry.id} className="relative pb-3 last:pb-0">
                <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-panel bg-flame" />
                <p className="text-[10.5px] font-medium leading-snug text-ink"><b>{entry.actor.split(",")[0]}</b> {entry.action}</p>
                <p className="mt-0.5 font-mono text-[8.5px] font-semibold uppercase tracking-wider text-ink-soft/75">{timeAgo(entry.time)}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
