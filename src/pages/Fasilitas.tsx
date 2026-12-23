import { useMemo, useState } from "react";
import {
  Armchair,
  Building2,
  Camera,
  DoorOpen,
  Image,
  MapPin,
  Mic,
  Monitor,
  Package,
  PaintBucket,
  Printer,
  Search,
  Users,
  Warehouse,
  Wrench,
} from "lucide-react";
import { useStore } from "../lib/store";
import { Avatar, Badge, EmptyState, Modal } from "../components/ui";
import { CONDITION_LABEL, type Facility, type FacilityStatus } from "../types";
import { fmtNum } from "../lib/utils";

const FAC_ICON: Record<string, typeof Monitor> = {
  B1: Monitor, B2: Monitor, B3: PaintBucket, B4: Wrench, B5: Image,
  SF: Camera, PP: Mic, PC: Printer, GD: Warehouse, RG: Users,
};
const STATUS_META: Record<FacilityStatus, { label: string; tone: "green" | "amber" | "red" }> = {
  operasional: { label: "Operasional", tone: "green" },
  pemeliharaan: { label: "Pemeliharaan", tone: "amber" },
  nonaktif: { label: "Nonaktif", tone: "red" },
};

export default function Fasilitas() {
  const { db, can, setFacilityStatus } = useStore();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"semua" | FacilityStatus>("semua");
  const [selected, setSelected] = useState<Facility | null>(null);

  const filtered = useMemo(
    () =>
      db.facilities.filter((f) => {
        if (statusFilter !== "semua" && f.status !== statusFilter) return false;
        const q = query.trim().toLowerCase();
        if (!q) return true;
        return [f.name, f.code, f.kind, f.pic, f.floor].join(" ").toLowerCase().includes(q);
      }),
    [db.facilities, query, statusFilter]
  );

  const counts = useMemo(
    () => ({
      operasional: db.facilities.filter((f) => f.status === "operasional").length,
      pemeliharaan: db.facilities.filter((f) => f.status === "pemeliharaan").length,
      kapasitas: db.facilities.reduce((s, f) => s + f.capacity, 0),
      aset: db.facilities.reduce((s, f) => s + db.items.filter((i) => i.facilityId === f.id).length, 0),
    }),
    [db.facilities, db.items]
  );

  const selectedItems = selected ? db.items.filter((i) => i.facilityId === selected.id) : [];

  return (
    <div className="space-y-4 p-4 sm:p-6">
      {/* ===== ringkasan ===== */}
      <div className="flex flex-wrap items-center gap-2 anim-fade-up">
        <div className="mr-2">
          <h2 className="font-display text-xl font-black tracking-tight text-ink">10 Fasilitas &amp; Studio</h2>
          <p className="text-[10.5px] font-semibold text-ink-soft">Bengkel B1–B5 · Studio Foto · Podcast · Percetakan · Gudang · Ruang Guru</p>
        </div>
        <Badge tone="green" dot>{counts.operasional} operasional</Badge>
        <Badge tone="amber" dot>{counts.pemeliharaan} pemeliharaan</Badge>
        <Badge tone="blue">±{fmtNum(counts.kapasitas)} kursi</Badge>
        <Badge tone="slate">{counts.aset} jenis aset</Badge>
      </div>

      {/* ===== toolbar ===== */}
      <div className="flex flex-wrap items-center gap-2 anim-fade-up" style={{ animationDelay: "60ms" }}>
        <div className="relative min-w-[200px] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-soft" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari fasilitas, PIC, atau lantai…" aria-label="Cari fasilitas" className="h-10 w-full rounded-2xl border border-line bg-panel pl-10 pr-4 text-[12px] outline-none transition focus:border-flame focus:ring-2 focus:ring-flame/20" />
        </div>
        <div className="flex items-center gap-1 rounded-2xl border border-line bg-panel p-1">
          {(["semua", "operasional", "pemeliharaan", "nonaktif"] as const).map((s) => (
            <button key={s} onClick={() => setStatusFilter(s)} className={`rounded-xl px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider transition ${statusFilter === s ? "bg-night text-cream shadow" : "text-ink-soft hover:text-ink"}`}>
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* ===== grid kartu ===== */}
      {filtered.length === 0 ? (
        <EmptyState icon={<Building2 size={26} />} title="Tidak ada fasilitas cocok" hint="Ubah kata pencarian atau filter status." />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {filtered.map((f, idx) => {
            const Icon = FAC_ICON[f.code] ?? Building2;
            const meta = STATUS_META[f.status];
            const assetCount = db.items.filter((i) => i.facilityId === f.id).length;
            return (
              <article key={f.id} className="group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-panel shadow-card transition-all duration-200 hover:-translate-y-1 hover:shadow-pop anim-fade-up" style={{ animationDelay: `${idx * 45}ms` }}>
                {/* pita aksen */}
                <div className="h-1.5 w-full" style={{ background: `linear-gradient(90deg, ${f.accent}, ${f.accent}88)` }} />
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-inner" style={{ background: `linear-gradient(145deg, ${f.accent}, ${f.accent}aa)` }}>
                        <Icon size={22} strokeWidth={1.9} />
                      </span>
                      <div>
                        <p className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-ink-soft">{f.code} · {f.kind}</p>
                        <h3 className="mt-0.5 font-display text-[14.5px] font-bold leading-tight tracking-tight text-ink">{f.name}</h3>
                      </div>
                    </div>
                    <Badge tone={meta.tone} dot>{meta.label}</Badge>
                  </div>

                  <p className="mt-2.5 line-clamp-2 min-h-[28px] text-[10px] font-medium leading-snug text-ink-soft">{f.description}</p>

                  <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[9.5px]">
                    <div className="flex items-center gap-1.5 text-ink-soft"><MapPin size={11} className="shrink-0" />{f.floor}</div>
                    <div className="flex items-center gap-1.5 text-ink-soft"><Armchair size={11} className="shrink-0" />Kapasitas {f.capacity} org</div>
                    <div className="flex items-center gap-1.5 text-ink-soft"><DoorOpen size={11} className="shrink-0" />{f.hours}</div>
                    <div className="flex items-center gap-1.5 text-ink-soft"><Package size={11} className="shrink-0" />{assetCount} jenis aset</div>
                  </dl>

                  {/* kondisi + utilisasi */}
                  <div className="mt-3 space-y-2 border-t border-line pt-3">
                    <div>
                      <div className="flex items-center justify-between text-[8.5px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">
                        <span>Kondisi Fisik</span><span className="font-mono text-ink">{f.condition}/100</span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-paper">
                        <div className={`h-full rounded-full ${f.condition >= 85 ? "bg-teal" : f.condition >= 70 ? "bg-amber" : "bg-[#b3382a]"}`} style={{ width: `${f.condition}%` }} />
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center justify-between text-[8.5px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">
                        <span>Utilisasi / Minggu</span><span className="font-mono text-ink">{f.utilization}%</span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-paper">
                        <div className="h-full rounded-full" style={{ width: `${f.utilization}%`, background: f.accent }} />
                      </div>
                    </div>
                  </div>

                  {/* aksi */}
                  <div className="mt-3 flex items-center gap-2 pt-1">
                    <button onClick={() => setSelected(f)} className="flex-1 rounded-xl border border-night bg-night px-3 py-2 text-[10px] font-extrabold uppercase tracking-[0.14em] text-cream transition hover:bg-night-2">
                      Detail &amp; Aset
                    </button>
                    {can("manageFacilities") && (
                      <select
                        value={f.status}
                        onChange={(e) => setFacilityStatus(f.id, e.target.value as FacilityStatus)}
                        aria-label={`Ubah status ${f.name}`}
                        className="h-[34px] cursor-pointer rounded-xl border border-line bg-card px-2 text-[10px] font-bold text-ink outline-none transition focus:border-flame"
                      >
                        <option value="operasional">Operasional</option>
                        <option value="pemeliharaan">Pemeliharaan</option>
                        <option value="nonaktif">Nonaktif</option>
                      </select>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* ===== modal detail ===== */}
      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        wide
        title={selected ? `${selected.code} — ${selected.name}` : ""}
        subtitle={selected ? `${selected.floor} · PIC: ${selected.pic} · Jam: ${selected.hours}` : undefined}
        footer={<button onClick={() => setSelected(null)} className="rounded-xl border border-line bg-panel px-4 py-2 text-[10.5px] font-extrabold uppercase tracking-wider text-ink transition hover:bg-paper">Tutup</button>}
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-2xl border border-line bg-card p-3">
              <Avatar name={selected.pic} size={36} />
              <div className="min-w-0">
                <p className="text-[8.5px] font-black uppercase tracking-[0.2em] text-ink-soft">Penanggung Jawab Fasilitas</p>
                <p className="text-[12px] font-bold text-ink">{selected.pic}</p>
              </div>
              <div className="ml-auto"><Badge tone={STATUS_META[selected.status].tone} dot>{STATUS_META[selected.status].label}</Badge></div>
            </div>
            <p className="text-[11px] leading-relaxed text-ink-soft">{selected.description}</p>
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-[9px] font-black uppercase tracking-[0.22em] text-ink-soft">
                <Package size={12} /> Aset di Fasilitas Ini ({selectedItems.length})
              </p>
              {selectedItems.length === 0 ? (
                <p className="rounded-xl border border-dashed border-line-strong p-4 text-center text-[10.5px] text-ink-soft">Belum ada aset terdata untuk fasilitas ini.</p>
              ) : (
                <ul className="scrollbar-thin max-h-64 space-y-1.5 overflow-y-auto">
                  {selectedItems.map((i) => (
                    <li key={i.id} className="flex items-center gap-2.5 rounded-xl border border-line bg-panel px-3 py-2">
                      <span className="rounded-md bg-night px-1.5 py-0.5 font-mono text-[8px] font-bold text-amber">{i.code}</span>
                      <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-ink">{i.name}</span>
                      <span className="font-mono text-[9.5px] text-ink-soft">{i.available}/{i.stock} {i.unit}</span>
                      <Badge tone={i.condition === "baik" ? "green" : i.condition === "rusak_ringan" ? "amber" : "red"}>{CONDITION_LABEL[i.condition]}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>

    </div>
  );
}
