import { useMemo, useState } from "react";
import { CalendarClock, CheckCircle2, CircleDollarSign, Loader, Plus, User, Wrench } from "lucide-react";
import { useStore } from "../lib/store";
import { Avatar, Badge, Field, Modal, inputCls } from "../components/ui";
import { fmtDate, fmtIDR, todayStr } from "../lib/utils";
import type { MaintenanceRecord, MaintenanceStatus } from "../types";

const COLS: { id: MaintenanceStatus; label: string; icon: typeof Wrench; accent: string; head: string }[] = [
  { id: "terjadwal", label: "Terjadwal", icon: CalendarClock, accent: "border-t-amber", head: "text-[#9a6a10]" },
  { id: "dikerjakan", label: "Sedang Dikerjakan", icon: Loader, accent: "border-t-[#2a4d8f]", head: "text-[#2a4d8f]" },
  { id: "selesai", label: "Selesai", icon: CheckCircle2, accent: "border-t-teal", head: "text-teal" },
];
const PRIORITY: Record<MaintenanceRecord["priority"], { label: string; tone: "red" | "amber" | "slate" }> = {
  tinggi: { label: "Prioritas Tinggi", tone: "red" },
  sedang: { label: "Prioritas Sedang", tone: "amber" },
  rendah: { label: "Prioritas Rendah", tone: "slate" },
};

export default function Pemeliharaan() {
  const { db, can, addMaintenance, advanceMaintenance } = useStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: "", facilityId: db.facilities[0]?.id ?? "fac-b1", technician: "",
    scheduledAt: todayStr(), status: "terjadwal" as MaintenanceStatus,
    priority: "sedang" as MaintenanceRecord["priority"], cost: 0, note: "",
  });

  const byStatus = useMemo(() => {
    const m: Record<MaintenanceStatus, MaintenanceRecord[]> = { terjadwal: [], dikerjakan: [], selesai: [] };
    db.maintenance.forEach((r) => m[r.status].push(r));
    m.terjadwal.sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
    m.dikerjakan.sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
    m.selesai.sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt));
    return m;
  }, [db.maintenance]);

  const totalCost = db.maintenance.reduce((s, r) => s + (r.status !== "terjadwal" ? r.cost : 0), 0);
  const openCount = byStatus.terjadwal.length + byStatus.dikerjakan.length;

  const submit = () => {
    if (!form.title.trim() || !form.technician.trim()) return;
    addMaintenance({ ...form, cost: Number(form.cost) });
    setModalOpen(false);
    setForm({ ...form, title: "", technician: "", note: "", cost: 0 });
  };

  return (
    <div className="space-y-4 p-4 sm:p-6">
      {/* ===== ringkasan ===== */}
      <div className="flex flex-wrap items-end justify-between gap-3 anim-fade-up">
        <div>
          <h2 className="font-display text-xl font-black tracking-tight text-ink">Pemeliharaan Fasilitas</h2>
          <p className="text-[10.5px] font-semibold text-ink-soft">
            {openCount} pekerjaan terbuka · realisasi biaya {fmtIDR(totalCost)} · vendor &amp; teknisi internal
          </p>
        </div>
        {can("manageMaintenance") && (
          <button onClick={() => setModalOpen(true)} className="flex h-10 items-center gap-1.5 rounded-2xl bg-flame px-4 text-[10.5px] font-extrabold uppercase tracking-wider text-white shadow-[0_8px_20px_-8px_rgb(228_87_46/0.8)] transition hover:brightness-105">
            <Plus size={15} strokeWidth={2.5} /> Jadwalkan Servis
          </button>
        )}
      </div>

      {/* ===== kanban ===== */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {COLS.map((col) => {
          const list = byStatus[col.id];
          const Icon = col.icon;
          return (
            <section key={col.id} aria-label={col.label} className={`flex flex-col rounded-2xl border border-line border-t-4 ${col.accent} bg-card p-3 shadow-card anim-fade-up`}>
              <header className="flex items-center justify-between border-b border-line pb-2.5">
                <h3 className={`flex items-center gap-2 text-[10.5px] font-black uppercase tracking-[0.18em] ${col.head}`}>
                  <Icon size={15} strokeWidth={2.2} className={col.id === "dikerjakan" ? "animate-spin [animation-duration:2.5s]" : ""} /> {col.label}
                </h3>
                <span className="rounded-lg bg-night px-2 py-0.5 font-mono text-[10px] font-bold text-amber">{list.length}</span>
              </header>
              <div className="scrollbar-thin mt-2.5 max-h-[62vh] space-y-2.5 overflow-y-auto pr-0.5">
                {list.length === 0 && <p className="rounded-xl border border-dashed border-line-strong p-4 text-center text-[9.5px] font-semibold text-ink-soft">Tidak ada pekerjaan.</p>}
                {list.map((rec) => {
                  const facility = db.facilities.find((f) => f.id === rec.facilityId);
                  const prio = PRIORITY[rec.priority];
                  return (
                    <article key={rec.id} className="rounded-2xl border border-line bg-panel p-3 shadow-sm transition hover:shadow-card">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[8px] font-bold uppercase tracking-[0.18em] text-ink-soft">{rec.code}</span>
                        <Badge tone={prio.tone}>{prio.label}</Badge>
                      </div>
                      <h4 className="mt-1.5 text-[11px] font-extrabold leading-snug text-ink">{rec.title}</h4>
                      <p className="mt-1.5 flex items-center gap-1.5 text-[9px] font-semibold text-ink-soft">
                        <span className="rounded-md bg-night px-1.5 py-0.5 font-mono text-[7.5px] font-bold text-amber">{facility?.code}</span>
                        <span className="truncate">{facility?.name}</span>
                      </p>
                      <div className="mt-2 flex items-center gap-1.5 border-t border-line pt-2">
                        <Avatar name={rec.technician} size={18} />
                        <span className="min-w-0 flex-1 truncate text-[8.5px] font-bold text-ink">{rec.technician}</span>
                        <span className="font-mono text-[8px] font-semibold text-ink-soft">{fmtDate(rec.scheduledAt)}</span>
                      </div>
                      <p className="mt-1.5 flex items-center gap-1 text-[8px] font-semibold text-ink-soft"><CircleDollarSign size={10} /> {fmtIDR(rec.cost)}</p>
                      {rec.note && <p className="mt-1 line-clamp-2 text-[8.5px] italic leading-snug text-ink-soft/90">{rec.note}</p>}
                      {can("manageMaintenance") && rec.status !== "selesai" && (
                        <button
                          onClick={() => advanceMaintenance(rec.id)}
                          className={`mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[8.5px] font-extrabold uppercase tracking-[0.16em] text-white transition hover:brightness-110 ${rec.status === "terjadwal" ? "bg-[#2a4d8f]" : "bg-teal"}`}
                        >
                          {rec.status === "terjadwal" ? <><Wrench size={11} /> Mulai Kerjakan</> : <><CheckCircle2 size={11} /> Tandai Selesai</>}
                        </button>
                      )}
                      {rec.status === "selesai" && <p className="mt-2 flex items-center justify-center gap-1.5 rounded-xl bg-teal-soft py-1.5 text-[8.5px] font-black uppercase tracking-[0.18em] text-teal"><CheckCircle2 size={11} /> Work Order Selesai</p>}
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* ===== modal jadwal ===== */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} wide title="Jadwalkan Pemeliharaan" subtitle="Work order tercatat & tampil di papan kerja toolman" footer={
        <>
          <button onClick={() => setModalOpen(false)} className="rounded-xl border border-line px-4 py-2 text-[10.5px] font-extrabold uppercase tracking-wider text-ink-soft transition hover:text-ink">Batal</button>
          <button onClick={submit} className="rounded-xl bg-flame px-5 py-2 text-[10.5px] font-extrabold uppercase tracking-wider text-white transition hover:brightness-105">Terbitkan Work Order</button>
        </>
      }>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><Field label="Jenis Pekerjaan" required><input autoFocus className={inputCls} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="mis. Servis berkala proyektor B1" /></Field></div>
          <Field label="Fasilitas" required>
            <select className={inputCls} value={form.facilityId} onChange={(e) => setForm({ ...form, facilityId: e.target.value })}>
              {db.facilities.map((f) => <option key={f.id} value={f.id}>{f.code} — {f.name}</option>)}
            </select>
          </Field>
          <Field label="Teknisi / Vendor" required><input className={inputCls} value={form.technician} onChange={(e) => setForm({ ...form, technician: e.target.value })} placeholder="mis. Toolman / CV Mitra Elektrik" /></Field>
          <Field label="Tanggal Jadwal" required><input type="date" min={todayStr()} className={`${inputCls} font-mono`} value={form.scheduledAt} onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })} /></Field>
          <Field label="Prioritas">
            <div className="grid grid-cols-3 gap-1.5">
              {(["rendah", "sedang", "tinggi"] as const).map((p) => (
                <button key={p} type="button" onClick={() => setForm({ ...form, priority: p })} className={`rounded-xl border px-2 py-2 text-[10px] font-extrabold uppercase tracking-wide transition ${form.priority === p ? "border-flame bg-flame-soft text-flame-deep" : "border-line bg-card text-ink-soft hover:text-ink"}`}>{p}</button>
              ))}
            </div>
          </Field>
          <Field label="Estimasi Biaya (IDR)" hint={fmtIDR(form.cost)}><input type="number" min={0} step={50000} className={`${inputCls} font-mono`} value={form.cost} onChange={(e) => setForm({ ...form, cost: Number(e.target.value) })} /></Field>
          <div className="sm:col-span-2"><Field label="Catatan Teknis"><textarea rows={2} className={inputCls} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Temuan & tindakan yang direncanakan…" /></Field></div>
        </div>
        <p className="mt-3 flex items-center gap-1.5 rounded-xl border border-line bg-card px-3 py-2 text-[9px] font-bold text-ink-soft"><User size={12} /> Pekerjaan prioritas tinggi otomatis muncul di panel notifikasi Ketua Bengkel.</p>
      </Modal>
    </div>
  );
}
