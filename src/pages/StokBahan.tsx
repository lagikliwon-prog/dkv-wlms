import { useMemo, useState } from "react";
import { AlertTriangle, Check, ChevronDown, Download, PackagePlus, Pencil, Plus, Search, Trash2, Upload, Warehouse } from "lucide-react";
import { useStore } from "../lib/store";
import { Badge, EmptyState, Field, Modal, inputCls } from "../components/ui";
import ImportModal from "../components/ImportModal";
import { col, exportCSV, exportJSON, num, type CSVRecord } from "../lib/io";
import { fmtIDR, fmtNum } from "../lib/utils";
import type { ImportMode, Material } from "../types";

const EXPORT_HEADERS = ["Nama", "Kategori", "Satuan", "Stok", "Stok Minimum", "Harga", "Lokasi"];
const TEMPLATE_SAMPLE = ["Kertas Matte 200gsm A4", "Kertas & Karton", "rim", "20", "10", "95000", "Gudang · Rak A1"];
const EMPTY_FORM = { name: "", category: "Kertas & Karton", unit: "pack", stock: 10, minStock: 5, price: 50000, location: "Gudang · Rak A1" };

export default function StokBahan() {
  const { db, can, addMaterial, updateMaterial, deleteMaterial, restockMaterial, importMaterials, toast } = useStore();
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("semua");
  const [onlyLow, setOnlyLow] = useState(false);
  const [restok, setRestok] = useState<Material | null>(null);
  const [restokQty, setRestokQty] = useState(10);
  const [addOpen, setAddOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [form, setForm] = useState({ ...EMPTY_FORM });

  const categories = useMemo(() => Array.from(new Set(db.materials.map((m) => m.category))).sort(), [db.materials]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return db.materials.filter((m) => {
      if (cat !== "semua" && m.category !== cat) return false;
      if (onlyLow && m.stock >= m.minStock) return false;
      if (!q) return true;
      return [m.name, m.category, m.location].join(" ").toLowerCase().includes(q);
    });
  }, [db.materials, query, cat, onlyLow]);

  const lowItems = db.materials.filter((m) => m.stock < m.minStock);
  const totalValue = db.materials.reduce((s, m) => s + m.stock * m.price, 0);
  const criticalValue = lowItems.reduce((s, m) => s + Math.max(0, m.minStock - m.stock) * m.price, 0);

  const submitRestok = () => {
    if (restok && restokQty > 0) restockMaterial(restok.id, restokQty);
    setRestok(null);
  };
  const openAdd = () => {
    setEditId(null);
    setForm({ ...EMPTY_FORM });
    setAddOpen(true);
  };
  const openEdit = (m: Material) => {
    setEditId(m.id);
    setForm({ name: m.name, category: m.category, unit: m.unit, stock: m.stock, minStock: m.minStock, price: m.price, location: m.location });
    setAddOpen(true);
  };
  const submitForm = () => {
    if (!form.name.trim()) return;
    const payload = { ...form, name: form.name.trim(), stock: Number(form.stock), minStock: Number(form.minStock), price: Number(form.price) };
    if (editId) updateMaterial(editId, payload);
    else addMaterial(payload);
    setAddOpen(false);
    setEditId(null);
    setForm({ ...EMPTY_FORM });
  };

  /* ===== ekspor (ikut filter aktif) ===== */
  const exportRows = filtered.map((m) => [m.name, m.category, m.unit, String(m.stock), String(m.minStock), String(m.price), m.location]);
  const doExportCSV = () => exportCSV("stok-bahan-dkv.csv", EXPORT_HEADERS, exportRows);
  const doExportJSON = () => exportJSON("stok-bahan-dkv.json", filtered);

  /* ===== impor ===== */
  const onImport = (records: CSVRecord[], mode: ImportMode) => {
    const rows: Material[] = records.map((r) => ({
      id: "",
      name: col(r, "Nama", "Name"),
      category: col(r, "Kategori", "Category"),
      unit: col(r, "Satuan", "Unit"),
      stock: num(col(r, "Stok", "Stock")),
      minStock: num(col(r, "Stok Minimum", "minStock", "Min Stock", "Minimum")),
      price: num(col(r, "Harga", "Price")),
      location: col(r, "Lokasi", "Location"),
    }));
    const res = importMaterials(rows, mode);
    if (res.error) toast("error", "Impor gagal", res.error);
    else setImportOpen(false);
  };

  return (
    <div className="space-y-4 p-4 sm:p-6">
      {/* ===== banner peringatan ===== */}
      {lowItems.length > 0 && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber/40 bg-amber-soft px-4 py-3 anim-fade-up">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber/25 text-[#9a6a10]"><AlertTriangle size={20} strokeWidth={2} /></span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#7a5208]">{lowItems.length} bahan di bawah stok minimum</p>
            <p className="truncate text-[9.5px] font-semibold text-[#9a6a10]">{lowItems.map((m) => m.name.split(" (")[0]).slice(0, 4).join(" · ")}{lowItems.length > 4 ? " …" : ""}</p>
          </div>
          <div className="text-right">
            <p className="text-[8.5px] font-black uppercase tracking-wider text-[#9a6a10]">Estimasi biaya restok</p>
            <p className="font-mono text-[13px] font-bold text-[#7a5208]">{fmtIDR(criticalValue)}</p>
          </div>
        </div>
      )}

      {/* ===== ringkasan ===== */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 anim-fade-up" style={{ animationDelay: "40ms" }}>
        {[
          { label: "Jenis Bahan", value: fmtNum(db.materials.length) },
          { label: "Aman (≥ min)", value: fmtNum(db.materials.length - lowItems.length) },
          { label: "Menipis", value: fmtNum(lowItems.length), warn: lowItems.length > 0 },
          { label: "Nilai Persediaan", value: fmtIDR(totalValue).replace(",00", "") },
        ].map((s, i) => (
          <div key={i} className="rounded-2xl border border-line bg-panel p-3.5 shadow-card">
            <p className="text-[9px] font-black uppercase tracking-[0.18em] text-ink-soft">{s.label}</p>
            <p className={`mt-1 truncate font-display text-[21px] font-black tracking-tight ${"warn" in s && s.warn ? "text-[#b3382a]" : "text-ink"}`} title={s.value}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* ===== toolbar ===== */}
      <div className="flex flex-wrap items-center gap-2 anim-fade-up" style={{ animationDelay: "80ms" }}>
        <div className="relative min-w-[200px] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-soft" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari bahan / lokasi rak…" aria-label="Cari bahan" className="h-10 w-full rounded-2xl border border-line bg-panel pl-10 pr-4 text-[12px] outline-none focus:border-flame focus:ring-2 focus:ring-flame/20" />
        </div>
        <div className="relative">
          <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Kategori bahan" className="h-10 cursor-pointer appearance-none rounded-2xl border border-line bg-panel pl-3 pr-8 text-[11px] font-semibold outline-none focus:border-flame">
            <option value="semua">Semua Kategori</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <ChevronDown size={13} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-soft" />
        </div>
        <button onClick={() => setOnlyLow((v) => !v)} aria-pressed={onlyLow} className={`h-10 rounded-2xl border px-4 text-[10px] font-extrabold uppercase tracking-wider transition ${onlyLow ? "border-amber bg-amber text-[#5c3a05]" : "border-line bg-panel text-ink-soft hover:text-ink"}`}>
          Hanya Menipis
        </button>
        <div className="ml-auto flex items-center gap-2">
          <button onClick={doExportCSV} title="Unduh CSV (Excel) — mengikuti filter aktif" className="flex h-10 items-center gap-1.5 rounded-2xl border border-line bg-panel px-3 text-[10.5px] font-extrabold text-ink transition hover:border-teal hover:text-teal">
            <Download size={14} /> CSV
          </button>
          <button onClick={doExportJSON} title="Unduh JSON — mengikuti filter aktif" className="flex h-10 items-center gap-1.5 rounded-2xl border border-line bg-panel px-3 text-[10.5px] font-extrabold text-ink transition hover:border-teal hover:text-teal">
            <Download size={14} /> JSON
          </button>
          {can("manageMaterials") && (
            <>
              <button onClick={() => setImportOpen(true)} title="Impor bahan dari CSV / JSON" className="flex h-10 items-center gap-1.5 rounded-2xl border border-line bg-panel px-3 text-[10.5px] font-extrabold text-ink transition hover:border-teal hover:text-teal">
                <Upload size={14} /> Impor
              </button>
              <button onClick={openAdd} className="flex h-10 items-center gap-1.5 rounded-2xl bg-flame px-4 text-[10.5px] font-extrabold uppercase tracking-wider text-white shadow-[0_8px_20px_-8px_rgb(228_87_46/0.8)] transition hover:brightness-105">
                <Plus size={15} strokeWidth={2.5} /> Bahan Baru
              </button>
            </>
          )}
        </div>
      </div>

      {/* ===== tabel ===== */}
      <div className="overflow-hidden rounded-2xl border border-line bg-panel shadow-card anim-fade-up" style={{ animationDelay: "120ms" }}>
        <div className="scrollbar-thin overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-[11px]">
            <thead>
              <tr className="border-b border-line bg-night text-cream">
                {["Bahan / Lokasi", "Kategori", "Harga", "Stok", "vs Min", "Status", "Aksi"].map((h) => (
                  <th key={h} scope="col" className="whitespace-nowrap px-4 py-3 text-[8.5px] font-black uppercase tracking-[0.2em] text-cream/75">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((m) => {
                const low = m.stock < m.minStock;
                const pct = Math.min(100, Math.round((m.stock / (m.minStock * 2)) * 100));
                return (
                  <tr key={m.id} className={`transition hover:bg-card ${low ? "bg-[#fdf6e9]" : ""}`}>
                    <td className="max-w-[280px] px-4 py-2.5">
                      <span className="block truncate font-bold text-ink" title={m.name}>{m.name}</span>
                      <span className="font-mono text-[8.5px] font-semibold text-ink-soft">{m.location}</span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-[9.5px] font-semibold text-ink-soft">{m.category}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[9px] text-ink-soft">{fmtIDR(m.price)}<span className="text-[7.5px]"> /{m.unit}</span></td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-16 overflow-hidden rounded-full bg-paper"><div className={`h-full rounded-full ${low ? "bg-[#b3382a]" : "bg-teal"}`} style={{ width: `${pct}%` }} /></div>
                        <span className="font-mono text-[10.5px] font-bold text-ink">{m.stock}<span className="text-[8px] font-semibold text-ink-soft"> {m.unit}</span></span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[9.5px] text-ink-soft">min {m.minStock} {m.unit}</td>
                    <td className="whitespace-nowrap px-4 py-2.5">{low ? <Badge tone="red" dot>Menipis</Badge> : <Badge tone="green">Aman</Badge>}</td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      {can("manageMaterials") ? (
                        <div className="flex items-center gap-1.5">
                          <button onClick={() => { setRestok(m); setRestokQty(Math.max(5, m.minStock * 2 - m.stock)); }} className="flex items-center gap-1 rounded-xl border border-teal/30 bg-teal-soft px-3 py-1.5 text-[9px] font-extrabold uppercase tracking-wider text-teal transition hover:brightness-95">
                            <PackagePlus size={12} /> Restok
                          </button>
                          <button onClick={() => openEdit(m)} title="Ubah" aria-label={`Ubah ${m.name}`} className="rounded-lg border border-line p-1.5 text-ink-soft transition hover:border-teal hover:text-teal">
                            <Pencil size={14} />
                          </button>
                          <button
                            onClick={() => { if (window.confirm(`Hapus bahan "${m.name}" dari stok?`)) deleteMaterial(m.id); }}
                            title="Hapus"
                            aria-label={`Hapus ${m.name}`}
                            className="rounded-lg border border-line p-1.5 text-ink-soft transition hover:border-[#b3382a] hover:text-[#b3382a]"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ) : <span className="text-[9px] font-bold uppercase tracking-wider text-ink-soft">Lihat saja</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && <div className="p-4"><EmptyState icon={<Warehouse size={22} />} title="Tidak ada bahan ditemukan" hint="Ubah pencarian atau matikan filter Hanya Menipis." /></div>}
      </div>

      {/* ===== modal restok ===== */}
      <Modal open={!!restok} onClose={() => setRestok(null)} title="Restok Bahan" subtitle={restok?.name} footer={
        <>
          <button onClick={() => setRestok(null)} className="rounded-xl border border-line px-4 py-2 text-[10.5px] font-extrabold uppercase tracking-wider text-ink-soft transition hover:text-ink">Batal</button>
          <button onClick={submitRestok} className="flex items-center gap-1.5 rounded-xl bg-teal px-5 py-2 text-[10.5px] font-extrabold uppercase tracking-wider text-white transition hover:brightness-105"><Check size={14} strokeWidth={3} /> Tambah {restokQty} {restok?.unit}</button>
        </>
      }>
        {restok && (
          <div>
            <div className="flex items-center justify-between rounded-2xl border border-line bg-card p-3 text-[10.5px]">
              <span className="font-semibold text-ink-soft">Stok saat ini</span>
              <span className="font-mono font-bold text-ink">{restok.stock} / min {restok.minStock} {restok.unit}</span>
            </div>
            <div className="mt-4">
              <Field label={`Jumlah restok (${restok.unit})`}>
                <input type="number" min={1} autoFocus className="h-14 w-full rounded-2xl border border-line bg-card text-center font-display text-2xl font-black outline-none focus:border-teal focus:ring-2 focus:ring-teal/25" value={restokQty} onChange={(e) => setRestokQty(Math.max(0, Number(e.target.value)))} />
              </Field>
              <div className="mt-2 flex gap-2">
                {[10, 25, 50, 100].map((n) => (
                  <button key={n} onClick={() => setRestokQty(n)} className="flex-1 rounded-xl border border-line bg-panel py-2 font-mono text-[12px] font-bold text-ink transition hover:border-teal hover:text-teal">+{n}</button>
                ))}
              </div>
            </div>
            <p className="mt-3 text-center text-[9.5px] font-semibold text-ink-soft">Estimasi biaya: <b className="font-mono text-ink">{fmtIDR(restokQty * restok.price)}</b></p>
          </div>
        )}
      </Modal>

      {/* ===== modal tambah / ubah bahan ===== */}
      <Modal open={addOpen} onClose={() => { setAddOpen(false); setEditId(null); }} title={editId ? "Ubah Data Bahan" : "Tambah Bahan Baku Baru"} subtitle={editId ? "Perubahan langsung tersimpan pada kartu stok" : undefined} footer={
        <>
          <button onClick={() => { setAddOpen(false); setEditId(null); }} className="rounded-xl border border-line px-4 py-2 text-[10.5px] font-extrabold uppercase tracking-wider text-ink-soft transition hover:text-ink">Batal</button>
          <button onClick={submitForm} className="rounded-xl bg-flame px-5 py-2 text-[10.5px] font-extrabold uppercase tracking-wider text-white transition hover:brightness-105">Simpan Bahan</button>
        </>
      }>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><Field label="Nama Bahan" required><input autoFocus className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="mis. Kertas Matte 200gsm A4" /></Field></div>
          <Field label="Kategori">
            <select className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Satuan"><input className={inputCls} value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="rim / pack / rol / botol" /></Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Stok Awal"><input type="number" min={0} className={inputCls} value={form.stock} onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })} /></Field>
            <Field label="Stok Min"><input type="number" min={0} className={inputCls} value={form.minStock} onChange={(e) => setForm({ ...form, minStock: Number(e.target.value) })} /></Field>
          </div>
          <Field label="Harga per Satuan (IDR)"><input type="number" min={0} step={1000} className={`${inputCls} font-mono`} value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} /></Field>
          <div className="sm:col-span-2"><Field label="Lokasi Rak (Gudang)"><input className={`${inputCls} font-mono`} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></Field></div>
        </div>
      </Modal>

      {/* ===== modal impor ===== */}
      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Impor Stok Bahan"
        subtitle="Format .csv atau .json · kolom wajib: Nama · nama bahan menjadi kunci penggabungan"
        template={{ filename: "template-stok-bahan-dkv.csv", headers: EXPORT_HEADERS, sample: TEMPLATE_SAMPLE }}
        onImport={onImport}
      />
    </div>
  );
}
