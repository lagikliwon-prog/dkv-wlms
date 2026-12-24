import { useMemo, useState } from "react";
import { BarChart3, Download, FileText, Printer, ShieldCheck } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useStore } from "../lib/store";
import DocPreview from "../components/DocPreview";
import { docFileName, downloadDocCSV, quickReportsFor, type BuiltDoc } from "../lib/documents";
import { ROLE_LABEL } from "../types";
import { fmtIDR, fmtIDRShort, fmtNum, todayStr, daysLate, isOverdue } from "../lib/utils";

type Period = "bulan" | "3bulan" | "semester";

export default function Laporan() {
  const { db, user } = useStore();
  const [period, setPeriod] = useState<Period>("semester");
  const [quickDoc, setQuickDoc] = useState<{ doc: BuiltDoc; fileName: string } | null>(null);
  const docSettings = db.docSettings;
  const quickReports = user ? quickReportsFor(user.role) : [];

  const periodStart = period === "bulan" ? "2026-12-01" : period === "3bulan" ? "2026-10-01" : "2026-07-01";
  const loans = useMemo(() => db.loans.filter((l) => l.borrowedAt >= periodStart), [db.loans, periodStart]);

  const m = useMemo(() => {
    const dikembalikan = loans.filter((l) => l.status === "dikembalikan");
    const terlambat = dikembalikan.filter((l) => l.returnedAt && l.returnedAt > l.dueDate).length;
    const aktif = loans.filter((l) => l.status === "dipinjam" && !isOverdue(l.dueDate)).length + loans.filter((l) => l.status === "terlambat" || (l.status === "dipinjam" && isOverdue(l.dueDate))).length;
    const assetValue = db.items.reduce((s, i) => s + i.stock * i.price, 0);
    const maintCost = db.maintenance.filter((x) => x.status !== "terjadwal").reduce((s, x) => s + x.cost, 0);
    const maintOpen = db.maintenance.filter((x) => x.status !== "selesai").length;
    const avgUtil = Math.round(db.facilities.reduce((s, f) => s + f.utilization, 0) / db.facilities.length);
    const lowStock = db.materials.filter((x) => x.stock < x.minStock).length;
    const lateActive = loans.filter((l) => l.status === "terlambat" || (l.status === "dipinjam" && isOverdue(l.dueDate)));
    return { dikembalikan: dikembalikan.length, terlambat, aktif, assetValue, maintCost, maintOpen, avgUtil, lowStock, lateActive };
  }, [loans, db.items, db.maintenance, db.facilities, db.materials]);

  const perFacility = useMemo(
    () =>
      db.facilities.map((f) => ({
        code: f.code,
        name: f.name,
        aset: db.items.filter((i) => i.facilityId === f.id).length,
        unit: db.items.filter((i) => i.facilityId === f.id).reduce((s, i) => s + i.stock, 0),
        utilisasi: f.utilization,
        peminjaman: loans.filter((l) => l.facilityId === f.id).length,
        servis: db.maintenance.filter((x) => x.facilityId === f.id).length,
        biayaServis: db.maintenance.filter((x) => x.facilityId === f.id && x.status !== "terjadwal").reduce((s, x) => s + x.cost, 0),
      })),
    [db.facilities, db.items, db.maintenance, loans]
  );

  const chartData = perFacility.filter((p) => p.peminjaman > 0).map((p) => ({ name: p.code, peminjaman: p.peminjaman }));
  const CHART_COLORS = ["#e4572e", "#0e6e5c", "#e9a03b", "#2a6f97", "#9b5de5", "#ef476f"];

  const exportCSV = () => {
    const header = ["Kode", "Fasilitas", "Jenis Aset", "Unit", "Utilisasi %", "Peminjaman (periode)", "Servis", "Biaya Servis (IDR)"];
    const rows = perFacility.map((p) => [p.code, p.name, String(p.aset), String(p.unit), String(p.utilisasi), String(p.peminjaman), String(p.servis), String(p.biayaServis)]);
    const csv = "﻿" + [header, ...rows].map((r) => r.map((c) => `"${c.split('"').join('""')}"`).join(";")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = "laporan-operasional-dkv.csv"; a.click(); URL.revokeObjectURL(url);
  };

  const periodeLabel = period === "bulan" ? "Desember 2026" : period === "3bulan" ? "Okt – Des 2026" : "Semester Ganjil 2026/2027";
  const today = new Date();
  const dateLine = `${today.getDate()} ${["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"][today.getMonth()]} ${today.getFullYear()}`;

  return (
    <div className="space-y-4 p-4 sm:p-6">
      {/* ===== toolbar (hilang saat cetak) ===== */}
      <div className="print-hidden flex flex-wrap items-center gap-2 anim-fade-up">
        <div>
          <h2 className="font-display text-xl font-black tracking-tight text-ink">Laporan Operasional Ketua Bengkel</h2>
          <p className="text-[10.5px] font-semibold text-ink-soft">Periode: <b className="text-ink">{periodeLabel}</b> · disusun otomatis dari data transaksi</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-2xl border border-line bg-panel p-1" role="tablist" aria-label="Periode laporan">
            {([["bulan", "Bulan Ini"], ["3bulan", "3 Bulan"], ["semester", "Semester"]] as [Period, string][]).map(([id, label]) => (
              <button key={id} role="tab" aria-selected={period === id} onClick={() => setPeriod(id)} className={`rounded-xl px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider transition ${period === id ? "bg-night text-cream shadow" : "text-ink-soft hover:text-ink"}`}>{label}</button>
            ))}
          </div>
          <button onClick={exportCSV} className="flex h-10 items-center gap-1.5 rounded-2xl border border-line bg-panel px-3 text-[10.5px] font-extrabold text-ink transition hover:border-teal hover:text-teal" title="Unduh rekap CSV">
            <Download size={14} /> CSV
          </button>
          <button onClick={() => window.print()} className="flex h-10 items-center gap-1.5 rounded-2xl bg-night px-4 text-[10.5px] font-extrabold uppercase tracking-wider text-cream shadow-card transition hover:bg-night-2">
            <Printer size={14} /> Cetak A4
          </button>
        </div>
      </div>

      {/* ===== laporan cepat sesuai peran ===== */}
      {user && quickReports.length > 0 && (
        <section className="print-hidden space-y-2.5 anim-fade-up" style={{ animationDelay: "40ms" }}>
          <div className="flex items-center gap-2.5">
            <span className="rounded-xl bg-flame-soft p-2 text-flame-deep">
              <FileText size={16} />
            </span>
            <div>
              <h3 className="font-display text-[14.5px] font-bold tracking-tight text-ink">Laporan Cepat — sesuai peran {ROLE_LABEL[user.role]}</h3>
              <p className="text-[9.5px] font-semibold text-ink-soft">
                {quickReports.length} dokumen pilihan {ROLE_LABEL[user.role]} · dibangun dari data live · pratinjau → cetak PDF / unduh Excel
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
            {quickReports.map((def) => (
              <article key={def.id} className="flex flex-col rounded-2xl border border-line bg-panel p-3.5 shadow-card transition hover:-translate-y-0.5 hover:shadow-pop">
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded-md bg-night px-1.5 py-0.5 font-mono text-[8.5px] font-bold text-amber">{def.code}</span>
                  <span className="text-[8px] font-black uppercase tracking-wider text-ink-soft">{def.category}</span>
                </div>
                <h4 className="mt-1.5 font-display text-[13px] font-bold leading-tight tracking-tight text-ink">{def.name}</h4>
                <p className="mt-1 line-clamp-2 flex-1 text-[9.5px] font-medium leading-snug text-ink-soft">{def.description}</p>
                <div className="mt-2.5 flex gap-1.5 border-t border-line pt-2.5">
                  <button
                    onClick={() => setQuickDoc({ doc: def.build(db, docSettings, user), fileName: docFileName(def, "csv") })}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-night px-3 py-2 text-[9.5px] font-extrabold uppercase tracking-wider text-cream transition hover:bg-night-2"
                  >
                    <FileText size={12} /> Pratinjau
                  </button>
                  <button
                    onClick={() => downloadDocCSV(def.build(db, docSettings, user), docSettings, docFileName(def, "csv"))}
                    title="Unduh Excel (CSV)"
                    className="flex items-center gap-1 rounded-xl border border-teal/40 bg-teal-soft px-2.5 py-2 text-[9.5px] font-extrabold uppercase tracking-wider text-teal transition hover:brightness-95"
                  >
                    <Download size={12} /> Excel
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* ===== lembar laporan ===== */}
      <div className="print-full print-block overflow-hidden rounded-2xl border border-line bg-white shadow-card">
        {/* kop surat — terlihat penuh saat cetak */}
        <div className="flex items-center gap-4 border-b-4 border-double border-night/70 px-6 py-4">
          {db.docSettings.schoolLogo ? (
            <img src={db.docSettings.schoolLogo} alt="Logo sekolah" className="h-16 w-16 shrink-0 rounded-[14px] border border-line bg-white object-contain" />
          ) : (
            <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden className="shrink-0">
              <rect width="64" height="64" rx="14" fill="#201c18" />
              <circle cx="32" cy="32" r="14.5" stroke="#e4572e" strokeWidth="4.6" />
              <circle cx="32" cy="32" r="5.2" fill="#e9a03b" />
            </svg>
          )}
          <div className="min-w-0">
            <p className="text-[9px] font-bold uppercase tracking-[0.3em] text-ink-soft">Pemerintah Daerah Provinsi Jawa Barat · Dinas Pendidikan</p>
            <h1 className="font-display text-[17px] font-black leading-tight tracking-tight text-night">{db.docSettings.schoolName || "SMK NEGERI 2 MAJALENGKA"}</h1>
            <p className="text-[8px] font-semibold leading-snug text-ink-soft">
              {[db.docSettings.schoolAddress || "Jl. K.H. Abdul Halim No. 89, Majalengka 45418", db.docSettings.schoolPhone ? `Telp ${db.docSettings.schoolPhone}` : "", db.docSettings.schoolWebsite || "smkwt.sch.id", db.docSettings.schoolMajor || "Kompetensi Keahlian Desain Komunikasi Visual"].filter(Boolean).join(" · ")}
            </p>
          </div>
        </div>

        <div className="px-6 py-4">
          <p className="text-center font-display text-[15px] font-black uppercase tracking-[0.12em] text-night">Laporan Operasional Bengkel &amp; Laboratorium DKV</p>
          <p className="mt-0.5 text-center font-mono text-[9px] font-semibold uppercase tracking-[0.25em] text-ink-soft">Periode {periodeLabel} · Dicetak {todayStr().split("-").reverse().join("/")} oleh {user?.name}</p>

          {/* ringkasan eksekutif */}
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { l: "Transaksi Peminjaman", v: fmtNum(loans.length) },
              { l: "Dikembalikan Tepat Waktu", v: fmtNum(Math.max(0, m.dikembalikan - m.terlambat)) },
              { l: "Terlambat (periode)", v: fmtNum(m.terlambat) },
              { l: "Sedang Dipinjam", v: fmtNum(m.aktif) },
              { l: "Nilai Aset Terdata", v: fmtIDRShort(m.assetValue) },
              { l: "Realisasi Biaya Servis", v: fmtIDRShort(m.maintCost) },
              { l: "Utilisasi Rata-rata", v: `${m.avgUtil}%` },
              { l: "Bahan di Bawah Minimum", v: fmtNum(m.lowStock) },
            ].map((s, i) => (
              <div key={i} className="rounded-xl border border-line bg-card px-3 py-2">
                <p className="text-[7px] font-black uppercase leading-tight tracking-[0.14em] text-ink-soft">{s.l}</p>
                <p className="mt-0.5 font-display text-[16px] font-black tracking-tight text-night">{s.v}</p>
              </div>
            ))}
          </div>

          {/* grafik */}
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-5 print-block">
            <div className="rounded-xl border border-line p-3 lg:col-span-3">
              <p className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-[0.2em] text-ink-soft"><BarChart3 size={12} /> Peminjaman per Fasilitas</p>
              <div className="mt-2 h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ left: -18, right: 4 }}>
                    <CartesianGrid strokeDasharray="3 5" stroke="#e3dfd0" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#6f6a5e", fontWeight: 700 }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#6f6a5e" }} axisLine={false} tickLine={false} />
                    <Tooltip cursor={{ fill: "#f4f1e8" }} contentStyle={{ borderRadius: 12, border: "1px solid #e3dfd0", fontSize: 11, fontWeight: 700 }} />
                    <Bar dataKey="peminjaman" name="Peminjaman" radius={[6, 6, 0, 0]}>
                      {chartData.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="rounded-xl border border-line p-3 lg:col-span-2">
              <p className="text-[9px] font-black uppercase tracking-[0.2em] text-ink-soft">Temuan &amp; Catatan Ketua Bengkel</p>
              <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-[9.5px] font-medium leading-snug text-ink">
                <li>{m.lateActive.length > 0 ? <>Peminjaman terlambat: {m.lateActive.map((l) => `${l.itemName.split(" ").slice(0, 2).join(" ")} (${daysLate(l.dueDate)} hari)`).join("; ")} — surat peringatan telah dikirim.</> : "Tidak ada peminjaman terlambat pada periode ini."}</li>
                <li>Bengkel B4 nonaktif sementara (perbaikan listrik 3 fase); praktik dialihkan ke B1 &amp; B2.</li>
                <li>{m.lowStock} jenis bahan praktik di bawah minimum — anggaran restok diusulkan ke BOS reguler.</li>
                <li>Kalibrasi monitor &amp; servis Godox berjalan sesuai jadwal akhir semester.</li>
              </ol>
              <div className="mt-2 rounded-lg border border-amber/40 bg-amber-soft px-2.5 py-1.5 text-[8px] font-bold text-[#7a5208]">
                Rekomendasi: pengadaan 2 unit kamera pengganti &amp; laminating A2 tahun anggaran 2027.
              </div>
            </div>
          </div>

          {/* tabel rekap */}
          <div className="scrollbar-thin mt-4 overflow-x-auto print-block">
            <table className="w-full min-w-[720px] border-collapse text-[9px]">
              <thead>
                <tr className="bg-night text-cream">
                  {["Kode", "Fasilitas", "Jenis Aset", "Unit", "Utilisasi", "Peminjaman", "Servis", "Biaya Servis"].map((h) => (
                    <th key={h} scope="col" className="border border-night-3 px-2 py-1.5 text-left text-[7.5px] font-black uppercase tracking-[0.16em] text-cream/85">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {perFacility.map((p) => (
                  <tr key={p.code} className="odd:bg-card">
                    <td className="border border-line px-2 py-1.5 font-mono font-bold">{p.code}</td>
                    <td className="border border-line px-2 py-1.5 font-semibold">{p.name}</td>
                    <td className="border border-line px-2 py-1.5 text-center">{p.aset}</td>
                    <td className="border border-line px-2 py-1.5 text-center">{p.unit}</td>
                    <td className="border border-line px-2 py-1.5 text-center">{p.utilisasi}%</td>
                    <td className="border border-line px-2 py-1.5 text-center font-bold">{p.peminjaman}</td>
                    <td className="border border-line px-2 py-1.5 text-center">{p.servis}</td>
                    <td className="border border-line px-2 py-1.5 text-right font-mono">{fmtIDR(p.biayaServis)}</td>
                  </tr>
                ))}
                <tr className="bg-amber-soft/60 font-black">
                  <td className="border border-line px-2 py-1.5" colSpan={2}>TOTAL</td>
                  <td className="border border-line px-2 py-1.5 text-center">{perFacility.reduce((s, p) => s + p.aset, 0)}</td>
                  <td className="border border-line px-2 py-1.5 text-center">{perFacility.reduce((s, p) => s + p.unit, 0)}</td>
                  <td className="border border-line px-2 py-1.5 text-center">{m.avgUtil}%</td>
                  <td className="border border-line px-2 py-1.5 text-center">{loans.length}</td>
                  <td className="border border-line px-2 py-1.5 text-center">{perFacility.reduce((s, p) => s + p.servis, 0)}</td>
                  <td className="border border-line px-2 py-1.5 text-right font-mono">{fmtIDR(perFacility.reduce((s, p) => s + p.biayaServis, 0))}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* tanda tangan */}
          <div className="mt-6 flex flex-wrap items-end justify-between gap-6 text-[10px] text-night">
            <div className="text-center">
              <p className="font-semibold">Mengetahui,</p>
              <p className="font-semibold">Kepala SMK Negeri 2 Majalengka</p>
              <div className="h-16" />
              <p className="font-black underline underline-offset-2">Drs. H. Maman Sulaeman, M.Pd</p>
              <p className="font-mono text-[8px] text-ink-soft">NIP. 196805051993031005</p>
            </div>
            <div className="text-center">
              <p className="flex items-center justify-center gap-1 font-mono text-[8px] font-bold uppercase tracking-widest text-teal"><ShieldCheck size={10} /> Dokumen digital — DKV-WLMS</p>
              <p className="mt-0.5 font-semibold">Majalengka, {dateLine}</p>
              <p className="font-semibold">Ketua Bengkel DKV</p>
              <div className="h-16" />
              <p className="font-black underline underline-offset-2">Dewi Anggraeni, S.Pd</p>
              <p className="font-mono text-[8px] text-ink-soft">NIP. 198505172010012008</p>
            </div>
          </div>
        </div>
      </div>

      {/* ===== pratinjau laporan cepat ===== */}
      {quickDoc && <DocPreview doc={quickDoc.doc} settings={docSettings} fileName={quickDoc.fileName} onClose={() => setQuickDoc(null)} />}
    </div>
  );
}
