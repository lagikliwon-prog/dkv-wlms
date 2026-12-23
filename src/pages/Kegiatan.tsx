import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, ClipboardList, Clock3, MapPin, Plus, Users } from "lucide-react";
import { useStore } from "../lib/store";
import { Avatar, Badge, EmptyState, Field, Modal, inputCls } from "../components/ui";
import { fmtDateFull, todayStr } from "../lib/utils";
import type { Activity } from "../types";

const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

export default function Kegiatan() {
  const { db, can, addActivity } = useStore();
  const [selectedDay, setSelectedDay] = useState<string | null>(todayStr());
  const [offset, setOffset] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState<Omit<Activity, "id" | "status">>({
    title: "", facilityId: db.facilities[0]?.id ?? "fac-b1", className: "", teacher: "",
    date: todayStr(), time: "08.00 – 09.30", topic: "",
  });

  /* strip 14 hari */
  const days = useMemo(() => {
    const base = new Date();
    base.setDate(base.getDate() + offset * 14);
    return Array.from({ length: 14 }, (_, i) => {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      const iso = d.toISOString().slice(0, 10);
      const count = db.activities.filter((a) => a.date === iso).length;
      return { iso, dow: HARI[d.getDay()], day: d.getDate(), month: d.toLocaleDateString("id-ID", { month: "short" }), count, isToday: iso === todayStr() };
    });
  }, [db.activities, offset]);

  const visible = useMemo(() => {
    let list = [...db.activities];
    if (selectedDay) list = list.filter((a) => a.date === selectedDay);
    return list.sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  }, [db.activities, selectedDay]);

  const grouped = useMemo(() => {
    const m = new Map<string, Activity[]>();
    visible.forEach((a) => { const arr = m.get(a.date) ?? []; arr.push(a); m.set(a.date, arr); });
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [visible]);

  const weekCount = db.activities.filter((a) => a.date >= todayStr()).length;
  const classCount = new Set(db.activities.map((a) => a.className)).size;

  const submit = () => {
    if (!form.title.trim() || !form.className.trim() || !form.teacher.trim()) return;
    addActivity({ ...form, status: "terjadwal" });
    setModalOpen(false);
    setForm({ ...form, title: "", className: "", teacher: "", topic: "" });
  };

  const statusBadge = (s: Activity["status"]) =>
    s === "berjalan" ? <Badge tone="flame" dot>Berlangsung</Badge> : s === "selesai" ? <Badge tone="green">Selesai</Badge> : <Badge tone="blue">Terjadwal</Badge>;

  return (
    <div className="space-y-4 p-4 sm:p-6">
      {/* ===== ringkasan ===== */}
      <div className="flex flex-wrap items-end justify-between gap-3 anim-fade-up">
        <div>
          <h2 className="font-display text-xl font-black tracking-tight text-ink">Kegiatan Praktik</h2>
          <p className="text-[10.5px] font-semibold text-ink-soft">Agenda pratikum seluruh kelas DKV · {weekCount} kegiatan mendatang · {classCount} rombel</p>
        </div>
        {can("createActivity") && (
          <button onClick={() => setModalOpen(true)} className="flex h-10 items-center gap-1.5 rounded-2xl bg-flame px-4 text-[10.5px] font-extrabold uppercase tracking-wider text-white shadow-[0_8px_20px_-8px_rgb(228_87_46/0.8)] transition hover:brightness-105">
            <Plus size={15} strokeWidth={2.5} /> Jadwalkan Praktik
          </button>
        )}
      </div>

      {/* ===== strip 14 hari ===== */}
      <div className="rounded-2xl border border-line bg-panel p-3 shadow-card anim-fade-up" style={{ animationDelay: "60ms" }}>
        <div className="flex items-center gap-2">
          <button onClick={() => setOffset((v) => v - 1)} className="rounded-xl border border-line p-1.5 text-ink-soft transition hover:text-ink" aria-label="14 hari sebelumnya"><ChevronLeft size={16} /></button>
          <div className="scrollbar-thin flex flex-1 gap-1.5 overflow-x-auto" role="tablist" aria-label="Pilih tanggal">
            {days.map((d) => {
              const active = selectedDay === d.iso;
              return (
                <button key={d.iso} role="tab" aria-selected={active} onClick={() => setSelectedDay(active ? null : d.iso)}
                  className={`flex w-[62px] shrink-0 flex-col items-center rounded-2xl border px-2 py-2 transition ${active ? "border-flame bg-flame text-white shadow-[0_8px_16px_-8px_rgb(228_87_46/0.9)]" : d.isToday ? "border-amber/60 bg-amber-soft" : "border-line bg-card hover:border-flame/40"}`}>
                  <span className={`text-[8px] font-black uppercase tracking-[0.2em] ${active ? "text-white/85" : "text-ink-soft"}`}>{d.dow}</span>
                  <span className={`mt-0.5 font-display text-[19px] font-black leading-none ${active ? "text-white" : "text-ink"}`}>{d.day}</span>
                  <span className={`mt-0.5 text-[8px] font-bold uppercase ${active ? "text-white/80" : "text-ink-soft"}`}>{d.month}</span>
                  <span className={`mt-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-[8px] font-bold ${d.count > 0 ? (active ? "bg-white/25 text-white" : "bg-night text-amber") : "text-transparent"}`}>{d.count}</span>
                </button>
              );
            })}
          </div>
          <button onClick={() => setOffset((v) => v + 1)} className="rounded-xl border border-line p-1.5 text-ink-soft transition hover:text-ink" aria-label="14 hari berikutnya"><ChevronRight size={16} /></button>
        </div>
        {selectedDay && (
          <button onClick={() => setSelectedDay(null)} className="mt-2 w-full rounded-xl border border-dashed border-line-strong py-1.5 text-[9px] font-extrabold uppercase tracking-[0.2em] text-ink-soft transition hover:text-flame-deep">
            Tampilkan seluruh agenda ({db.activities.length})
          </button>
        )}
      </div>

      {/* ===== agenda ===== */}
      {grouped.length === 0 ? (
        <EmptyState icon={<CalendarDays size={26} />} title="Tidak ada kegiatan pada tanggal ini" hint="Pilih tanggal lain di strip di atas, atau tampilkan seluruh agenda." />
      ) : (
        <div className="space-y-4">
          {grouped.map(([date, list]) => (
            <section key={date} className="anim-fade-up">
              <div className="flex items-center gap-3">
                <h3 className="font-display text-[14px] font-bold tracking-tight text-ink">{fmtDateFull(date)}</h3>
                <span className="rounded-full bg-night px-2 py-0.5 font-mono text-[8.5px] font-bold text-amber">{list.length} sesi</span>
                <div className="h-px flex-1 bg-line" />
              </div>
              <div className="mt-2 grid grid-cols-1 gap-2.5 lg:grid-cols-2">
                {list.map((a) => {
                  const facility = db.facilities.find((f) => f.id === a.facilityId);
                  return (
                    <article key={a.id} className="group flex gap-3 rounded-2xl border border-line bg-panel p-3 shadow-card transition hover:-translate-y-0.5 hover:shadow-pop">
                      {/* blok jam */}
                      <div className="flex w-[74px] shrink-0 flex-col items-center justify-center rounded-2xl bg-night px-1 py-2 text-center">
                        <Clock3 size={13} className="text-amber" />
                        <p className="mt-1.5 font-mono text-[11px] font-bold leading-tight text-cream">{a.time.split("–")[0]?.trim()}</p>
                        <p className="font-mono text-[10px] font-semibold leading-tight text-cream/50">{a.time.split("–")[1]?.trim()}</p>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-[11.5px] font-extrabold leading-snug text-ink">{a.title}</h4>
                          {statusBadge(a.status)}
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[9.5px] font-semibold text-ink-soft">
                          <span className="flex items-center gap-1"><MapPin size={10} className="text-flame" />{facility?.code} · {facility?.name}</span>
                          <span className="flex items-center gap-1"><Users size={10} className="text-teal" />{a.className}</span>
                        </div>
                        <p className="mt-1 line-clamp-1 text-[9px] font-medium italic text-ink-soft/85" title={a.topic}>{a.topic}</p>
                        <div className="mt-1.5 flex items-center gap-1.5 border-t border-line pt-1.5">
                          <Avatar name={a.teacher} size={16} />
                          <span className="text-[9px] font-bold text-ink">{a.teacher}</span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* ===== modal tambah ===== */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} wide title="Jadwalkan Praktik Baru" subtitle="Agenda otomatis tercatat di log aktivitas bengkel" footer={
        <>
          <button onClick={() => setModalOpen(false)} className="rounded-xl border border-line px-4 py-2 text-[10.5px] font-extrabold uppercase tracking-wider text-ink-soft transition hover:text-ink">Batal</button>
          <button onClick={submit} className="rounded-xl bg-flame px-5 py-2 text-[10.5px] font-extrabold uppercase tracking-wider text-white transition hover:brightness-105">Simpan Agenda</button>
        </>
      }>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><Field label="Judul Kegiatan" required><input autoFocus className={inputCls} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="mis. Praktik Fotografi Produk — kelas XII" /></Field></div>
          <Field label="Fasilitas" required>
            <select className={inputCls} value={form.facilityId} onChange={(e) => setForm({ ...form, facilityId: e.target.value })}>
              {db.facilities.map((f) => <option key={f.id} value={f.id}>{f.code} — {f.name}</option>)}
            </select>
          </Field>
          <Field label="Rombel / Kelas" required><input className={inputCls} value={form.className} onChange={(e) => setForm({ ...form, className: e.target.value })} placeholder="XII DKV 1" /></Field>
          <Field label="Guru Pengajar" required><input className={inputCls} value={form.teacher} onChange={(e) => setForm({ ...form, teacher: e.target.value })} placeholder="Rina Marlina, S.Pd" /></Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Tanggal" required><input type="date" className={`${inputCls} font-mono`} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
            <Field label="Jam" required><input className={`${inputCls} font-mono`} value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} placeholder="08.00 – 09.30" /></Field>
          </div>
          <div className="sm:col-span-2"><Field label="Topik / Rincian Praktik"><input className={inputCls} value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} placeholder="mis. Setting tiga titik lampu & styling produk" /></Field></div>
        </div>
        <p className="mt-3 flex items-center gap-1.5 rounded-xl border border-amber/30 bg-amber-soft px-3 py-2 text-[9px] font-bold text-[#9a6a10]"><ClipboardList size={12} /> Pastikan fasilitas yang dipilih tidak bentrok dengan agenda lain pada jam yang sama.</p>
      </Modal>
    </div>
  );
}
