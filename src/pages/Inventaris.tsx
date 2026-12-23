import { useMemo, useRef, useState, type ChangeEvent } from "react";
import { ChevronDown, Download, Image, Package, Pencil, Plus, Printer, QrCode, Search, Trash2, Upload, Wrench } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useStore } from "../lib/store";
import { Badge, EmptyState, Field, Modal, Pager, inputCls } from "../components/ui";
import ImportModal from "../components/ImportModal";
import { col, exportCSV, exportJSON, num, type CSVRecord } from "../lib/io";
import { CONDITION_LABEL, type Condition, type ImportMode, type InventoryItem } from "../types";
import { compressImageToDataURL, fmtIDR, fmtIDRShort, fmtNum } from "../lib/utils";

const PAGE_SIZE = 9;

const EXPORT_HEADERS = ["Kode", "Nama Aset", "Kategori", "Fasilitas", "Kondisi", "Stok", "Tersedia", "Satuan", "Harga (IDR)", "Tahun"];
const TEMPLATE_SAMPLE = ["DKV-KMR-099", "Kamera Kosong Uji Impor", "Kamera & Lensa", "Studio Foto", "Baik", "1", "1", "unit", "15000000", "2026"];

export default function Inventaris() {
  const { db, can, addItem, updateItem, deleteItem, importItems, toast, globalQuery, setGlobalQuery } = useStore();
  const [cat, setCat] = useState("semua");
  const [fac, setFac] = useState("semua");
  const [cond, setCond] = useState("semua");
  const [page, setPage] = useState(1);
  const [qrItem, setQrItem] = useState<InventoryItem | null>(null);
  const [zoomItem, setZoomItem] = useState<InventoryItem | null>(null);
  const [editItem, setEditItem] = useState<InventoryItem | "new" | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const qrRef = useRef<HTMLDivElement>(null);

  const categories = useMemo(() => Array.from(new Set(db.items.map((i) => i.category))).sort(), [db.items]);

  const filtered = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    return db.items.filter((i) => {
      if (cat !== "semua" && i.category !== cat) return false;
      if (fac !== "semua" && i.facilityId !== fac) return false;
      if (cond !== "semua" && i.condition !== cond) return false;
      if (!q) return true;
      return [i.name, i.code, i.category, db.facilities.find((f) => f.id === i.facilityId)?.name ?? ""].join(" ").toLowerCase().includes(q);
    });
  }, [db.items, db.facilities, globalQuery, cat, fac, cond]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageClamped = Math.min(page, totalPages);
  const pageItems = filtered.slice((pageClamped - 1) * PAGE_SIZE, pageClamped * PAGE_SIZE);

  const totals = useMemo(
    () => ({
      jenis: db.items.length,
      unit: db.items.reduce((s, i) => s + i.stock, 0),
      tersedia: db.items.reduce((s, i) => s + i.available, 0),
      rusak: db.items.filter((i) => i.condition !== "baik").length,
      nilai: db.items.reduce((s, i) => s + i.stock * i.price, 0),
    }),
    [db.items]
  );

  const resetFilters = () => { setCat("semua"); setFac("semua"); setCond("semua"); setGlobalQuery(""); };

  /* ===== ekspor (ikut filter aktif) ===== */
  const exportRows = filtered.map((i) => [
    i.code, i.name, i.category,
    db.facilities.find((f) => f.id === i.facilityId)?.name ?? i.facilityId,
    CONDITION_LABEL[i.condition], String(i.stock), String(i.available), i.unit, String(i.price), String(i.acquired),
  ]);
  const doExportCSV = () => exportCSV("inventaris-dkv.csv", EXPORT_HEADERS, exportRows);
  const doExportJSON = () => exportJSON("inventaris-dkv.json", filtered);

  /* ===== impor ===== */
  const mapCondition = (v: string): Condition => {
    const s = v.trim().toLowerCase();
    const keys = ["baik", "rusak_ringan", "rusak_berat"] as Condition[];
    return keys.find((c) => c === s) ?? (Object.keys(CONDITION_LABEL) as Condition[]).find((c) => CONDITION_LABEL[c].toLowerCase() === s) ?? "baik";
  };
  const mapFacility = (v: string): string => {
    const s = v.trim().toLowerCase();
    if (!s) return db.facilities[0]?.id ?? "";
    const hit =
      db.facilities.find((f) => f.id === s) ?? // dukung JSON hasil ekspor (berisi id)
      db.facilities.find((f) => f.name.toLowerCase() === s || f.code.toLowerCase() === s) ??
      db.facilities.find((f) => s.length > 3 && f.name.toLowerCase().includes(s));
    return hit?.id ?? db.facilities[0]?.id ?? "";
  };
  const onImport = (records: CSVRecord[], mode: ImportMode) => {
    const rows: InventoryItem[] = records.map((r) => {
      const stock = Math.max(0, num(col(r, "Stok", "Stock")));
      const availRaw = col(r, "Tersedia", "Available");
      return {
        id: "",
        code: col(r, "Kode", "Code"),
        name: col(r, "Nama Aset", "Nama", "Name"),
        category: col(r, "Kategori", "Category") || "Lainnya",
        facilityId: mapFacility(col(r, "Fasilitas", "Facility")),
        condition: mapCondition(col(r, "Kondisi", "Condition")),
        stock,
        available: availRaw === "" ? stock : Math.max(0, num(availRaw)),
        unit: col(r, "Satuan", "Unit") || "unit",
        price: Math.max(0, num(col(r, "Harga (IDR)", "Harga", "Price"))),
        acquired: num(col(r, "Tahun", "Tahun Perolehan", "Acquired"), new Date().getFullYear()),
        ...(r.image ? { image: r.image } : {}),
      };
    });
    const res = importItems(rows, mode);
    if (res.error) toast("error", "Impor gagal", res.error);
    else setImportOpen(false);
  };

  const downloadQR = () => {
    const svg = qrRef.current?.querySelector("svg");
    if (!svg || !qrItem) return;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("width", "480"); clone.setAttribute("height", "480");
    const blob = new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `QR-${qrItem.code}.svg`; a.click(); URL.revokeObjectURL(url);
  };

  const onPickPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      toast("error", "Bukan file gambar", "Pilih file JPG/PNG/WebP.");
      return;
    }
    if (f.size > 8 * 1024 * 1024) {
      toast("error", "Gambar terlalu besar", "Maksimal 8 MB per foto.");
      return;
    }
    try {
      const dataUrl = await compressImageToDataURL(f);
      setForm((prev) => ({ ...prev, image: dataUrl }));
      toast("success", "Foto siap", "Otomatis dikompres agar hemat penyimpanan.");
    } catch {
      toast("error", "Gagal membaca gambar", "Coba file gambar lain.");
    }
  };

  const editState = editItem && editItem !== "new" ? editItem : null;
  const [form, setForm] = useState<Partial<InventoryItem>>({});
  const openEditor = (item: InventoryItem | "new") => {
    setEditItem(item);
    setForm(item === "new"
      ? { code: `DKV-AST-${String(db.items.length + 1).padStart(3, "0")}`, name: "", category: categories[0] ?? "Komputer & Tablet", facilityId: db.facilities[0]?.id, condition: "baik", stock: 1, available: 1, unit: "unit", price: 1000000, acquired: 2026 }
      : { ...item });
  };
  const saveForm = () => {
    if (!form.name || !form.code) return;
    const payload = { ...(form as InventoryItem), price: Number(form.price) || 0, stock: Number(form.stock) || 0, available: Number(form.available) || 0, acquired: Number(form.acquired) || 2026 };
    if (editItem === "new") addItem(payload);
    else if (editState) updateItem(editState.id, payload);
    setEditItem(null);
  };

  return (
    <div className="space-y-4 p-4 sm:p-6">
      {/* ===== ringkasan ===== */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 anim-fade-up">
        {[
          { label: "Jenis Aset", value: fmtNum(totals.jenis), icon: <Package size={18} /> },
          { label: "Total Unit", value: fmtNum(totals.unit), icon: <Package size={18} /> },
          { label: "Unit Tersedia", value: fmtNum(totals.tersedia), icon: <Package size={18} /> },
          { label: "Perlu Servis", value: fmtNum(totals.rusak), icon: <Wrench size={18} />, warn: totals.rusak > 0 },
        ].map((s, i) => (
          <div key={i} className="rounded-2xl border border-line bg-panel p-3.5 shadow-card">
            <p className="text-[9px] font-black uppercase tracking-[0.18em] text-ink-soft">{s.label}</p>
            <p className={`mt-1 font-display text-2xl font-black tracking-tight ${"warn" in s && s.warn ? "text-[#b3382a]" : "text-ink"}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* ===== toolbar ===== */}
      <div className="flex flex-wrap items-center gap-2 anim-fade-up" style={{ animationDelay: "60ms" }}>
        <div className="relative min-w-[210px] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-soft" />
          <input value={globalQuery} onChange={(e) => { setGlobalQuery(e.target.value); setPage(1); }} placeholder="Cari nama / kode aset / fasilitas…" aria-label="Cari aset" className="h-10 w-full rounded-2xl border border-line bg-panel pl-10 pr-4 text-[12px] outline-none focus:border-flame focus:ring-2 focus:ring-flame/20" />
        </div>
        {[
          { value: cat, set: setCat, options: [["semua", "Semua Kategori"], ...categories.map((c) => [c, c] as [string, string])], label: "Kategori" },
          { value: fac, set: setFac, options: [["semua", "Semua Fasilitas"], ...db.facilities.map((f) => [f.id, `${f.code} · ${f.name}`] as [string, string])], label: "Fasilitas" },
          { value: cond, set: setCond, options: [["semua", "Semua Kondisi"], ["baik", "Baik"], ["rusak_ringan", "Rusak Ringan"], ["rusak_berat", "Rusak Berat"]], label: "Kondisi" },
        ].map((f, i) => (
          <div key={i} className="relative">
            <select value={f.value} onChange={(e) => { f.set(e.target.value); setPage(1); }} aria-label={f.label} className="h-10 cursor-pointer appearance-none rounded-2xl border border-line bg-panel pl-3 pr-8 text-[11px] font-semibold text-ink outline-none focus:border-flame">
              {f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <ChevronDown size={13} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-soft" />
          </div>
        ))}
        <button onClick={resetFilters} className="h-10 rounded-2xl border border-line bg-card px-3 text-[10.5px] font-bold text-ink-soft transition hover:text-ink">Reset</button>
        <div className="ml-auto flex items-center gap-2">
          <button onClick={doExportCSV} title="Unduh CSV (Excel) — mengikuti filter aktif" className="flex h-10 items-center gap-1.5 rounded-2xl border border-line bg-panel px-3 text-[10.5px] font-extrabold text-ink transition hover:border-teal hover:text-teal">
            <Download size={14} /> CSV
          </button>
          <button onClick={doExportJSON} title="Unduh JSON — mengikuti filter aktif" className="flex h-10 items-center gap-1.5 rounded-2xl border border-line bg-panel px-3 text-[10.5px] font-extrabold text-ink transition hover:border-teal hover:text-teal">
            <Download size={14} /> JSON
          </button>
          {can("manageInventory") && (
            <button onClick={() => setImportOpen(true)} title="Impor aset dari CSV / JSON" className="flex h-10 items-center gap-1.5 rounded-2xl border border-line bg-panel px-3 text-[10.5px] font-extrabold text-ink transition hover:border-teal hover:text-teal">
              <Upload size={14} /> Impor
            </button>
          )}
          {can("manageInventory") && (
            <button onClick={() => openEditor("new")} className="flex h-10 items-center gap-1.5 rounded-2xl bg-flame px-4 text-[10.5px] font-extrabold uppercase tracking-wider text-white shadow-[0_8px_20px_-8px_rgb(228_87_46/0.8)] transition hover:brightness-105">
              <Plus size={15} strokeWidth={2.5} /> Aset Baru
            </button>
          )}
        </div>
      </div>
      <p className="font-mono text-[9.5px] font-semibold uppercase tracking-wider text-ink-soft">{filtered.length} aset ditemukan · nilai terfilter {fmtIDRShort(filtered.reduce((s, i) => s + i.stock * i.price, 0))}</p>

      {/* ===== tabel ===== */}
      <div className="overflow-hidden rounded-2xl border border-line bg-panel shadow-card anim-fade-up" style={{ animationDelay: "110ms" }}>
        <div className="scrollbar-thin overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-[11px]">
            <thead>
              <tr className="border-b border-line bg-night text-cream">
                {["Kode Aset", "Nama Aset", "Kategori", "Fasilitas", "Kondisi", "Stok", "Nilai", "Aksi"].map((h) => (
                  <th key={h} scope="col" className="whitespace-nowrap px-4 py-3 text-[8.5px] font-black uppercase tracking-[0.2em] text-cream/75">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {pageItems.map((i) => {
                const facility = db.facilities.find((f) => f.id === i.facilityId);
                return (
                  <tr key={i.id} className="transition hover:bg-card">
                    <td className="whitespace-nowrap px-4 py-2.5"><span className="rounded-md bg-night px-1.5 py-0.5 font-mono text-[8.5px] font-bold text-amber">{i.code}</span></td>
                    <td className="max-w-[240px] px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        {i.image && (
                          <button type="button" onClick={() => setZoomItem(i)} title="Perbesar foto" aria-label={`Foto ${i.code}`} className="shrink-0">
                            <img src={i.image} alt="" className="h-8 w-8 rounded-lg border border-line object-cover" />
                          </button>
                        )}
                        <div className="min-w-0">
                          <span className="block truncate font-bold text-ink" title={i.name}>{i.name}</span>
                          <span className="font-mono text-[8px] text-ink-soft">sejak {i.acquired}</span>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-[10px] font-semibold text-ink-soft">{i.category}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-[10px] font-semibold text-ink-soft">{facility?.code} · {facility?.name.slice(0, 24)}</td>
                    <td className="whitespace-nowrap px-4 py-2.5"><Badge tone={i.condition === "baik" ? "green" : i.condition === "rusak_ringan" ? "amber" : "red"}>{CONDITION_LABEL[i.condition]}</Badge></td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[10px] font-bold"><span className={i.available === 0 ? "text-[#b3382a]" : "text-ink"}>{i.available}</span><span className="text-ink-soft">/{i.stock}</span> <span className="text-[8.5px] text-ink-soft">{i.unit}</span></td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[9.5px] text-ink-soft">{fmtIDRShort(i.price)}</td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <div className="flex items-center gap-1">
                        <button onClick={() => setQrItem(i)} title="Label QR" aria-label={`QR ${i.code}`} className="rounded-lg border border-line p-1.5 text-ink-soft transition hover:border-flame hover:text-flame"><QrCode size={14} /></button>
                        {can("manageInventory") && <>
                          <button onClick={() => openEditor(i)} title="Ubah" aria-label={`Ubah ${i.code}`} className="rounded-lg border border-line p-1.5 text-ink-soft transition hover:border-teal hover:text-teal"><Pencil size={14} /></button>
                          <button onClick={() => { if (window.confirm(`Hapus "${i.name}" dari inventaris?`)) deleteItem(i.id); }} title="Hapus" aria-label={`Hapus ${i.code}`} className="rounded-lg border border-line p-1.5 text-ink-soft transition hover:border-[#b3382a] hover:text-[#b3382a]"><Trash2 size={14} /></button>
                        </>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {pageItems.length === 0 && <div className="p-4"><EmptyState icon={<Search size={22} />} title="Tidak ada aset ditemukan" hint="Coba kata kunci lain atau reset filter." /></div>}
        <Pager page={pageClamped} totalPages={totalPages} onChange={setPage} />
      </div>

      {/* ===== modal QR ===== */}
      <Modal open={!!qrItem} onClose={() => setQrItem(null)} title="Label Aset QR Code" subtitle="Tempel di unit / rak penyimpanan aset" footer={
        <>
          <button onClick={downloadQR} className="flex items-center gap-1.5 rounded-xl bg-night px-4 py-2 text-[10.5px] font-extrabold uppercase tracking-wider text-cream transition hover:bg-night-2"><Download size={13} /> Unduh SVG</button>
          <button onClick={() => window.print()} className="flex items-center gap-1.5 rounded-xl border border-line px-4 py-2 text-[10.5px] font-extrabold uppercase tracking-wider text-ink transition hover:bg-paper"><Printer size={13} /> Cetak</button>
        </>
      }>
        {qrItem && (
          <div ref={qrRef} className="mx-auto flex max-w-xs flex-col items-center rounded-3xl border-2 border-dashed border-night/25 bg-white p-6 text-center">
            <QRCodeSVG value={`DKV-WLMS|${qrItem.code}|${qrItem.name}|${qrItem.facilityId}`} size={168} level="M" fgColor="#201c18" bgColor="#ffffff" />
            <p className="mt-4 font-mono text-[15px] font-bold tracking-[0.18em] text-night">{qrItem.code}</p>
            <p className="mt-1 text-[11.5px] font-bold leading-snug text-night">{qrItem.name}</p>
            <p className="mt-2 border-t border-night/15 pt-2 text-[8.5px] font-bold uppercase tracking-[0.2em] text-night/60">SMK Negeri 2 Majalengka · DKV</p>
          </div>
        )}
      </Modal>

      {/* ===== modal foto besar ===== */}
      <Modal open={!!zoomItem} onClose={() => setZoomItem(null)} title={zoomItem?.name ?? "Foto Barang"} subtitle={zoomItem?.code} footer={
        <button onClick={() => setZoomItem(null)} className="rounded-xl border border-line px-4 py-2 text-[10.5px] font-extrabold uppercase tracking-wider text-ink transition hover:bg-paper">Tutup</button>
      }>
        {zoomItem?.image && (
          <img src={zoomItem.image} alt={`Foto ${zoomItem.name}`} className="mx-auto max-h-[58vh] w-auto rounded-xl border border-line" />
        )}
      </Modal>

      {/* ===== modal tambah/ubah ===== */}
      <Modal open={editItem !== null} onClose={() => setEditItem(null)} wide title={editItem === "new" ? "Tambah Aset Baru" : "Ubah Data Aset"} subtitle="Pastikan kode aset unik & sesuai standar DKV-WLMS" footer={
        <>
          <button onClick={() => setEditItem(null)} className="rounded-xl border border-line px-4 py-2 text-[10.5px] font-extrabold uppercase tracking-wider text-ink-soft transition hover:text-ink">Batal</button>
          <button onClick={saveForm} className="rounded-xl bg-flame px-5 py-2 text-[10.5px] font-extrabold uppercase tracking-wider text-white transition hover:brightness-105">Simpan Aset</button>
        </>
      }>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Kode Aset" required><input className={`${inputCls} font-mono`} value={form.code ?? ""} onChange={(e) => setForm({ ...form, code: e.target.value })} /></Field>
          <Field label="Nama Aset" required><input className={inputCls} value={form.name ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="mis. Kamera Canon EOS R50" /></Field>
          <Field label="Kategori">
            <select className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
              <option value="Lainnya">Lainnya…</option>
            </select>
          </Field>
          <Field label="Fasilitas">
            <select className={inputCls} value={form.facilityId} onChange={(e) => setForm({ ...form, facilityId: e.target.value })}>
              {db.facilities.map((f) => <option key={f.id} value={f.id}>{f.code} — {f.name}</option>)}
            </select>
          </Field>
          <Field label="Kondisi">
            <div className="grid grid-cols-3 gap-1.5">
              {(["baik", "rusak_ringan", "rusak_berat"] as Condition[]).map((c) => (
                <button key={c} type="button" onClick={() => setForm({ ...form, condition: c })} className={`rounded-xl border px-2 py-2 text-[10px] font-extrabold uppercase tracking-wide transition ${form.condition === c ? "border-flame bg-flame-soft text-flame-deep" : "border-line bg-card text-ink-soft hover:text-ink"}`}>{CONDITION_LABEL[c]}</button>
              ))}
            </div>
          </Field>
          <div className="grid grid-cols-3 gap-2">
            <Field label="Stok" required><input type="number" min={0} className={inputCls} value={form.stock ?? 0} onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })} /></Field>
            <Field label="Tersedia" required><input type="number" min={0} className={inputCls} value={form.available ?? 0} onChange={(e) => setForm({ ...form, available: Number(e.target.value) })} /></Field>
            <Field label="Satuan"><input className={inputCls} value={form.unit ?? "unit"} onChange={(e) => setForm({ ...form, unit: e.target.value })} /></Field>
          </div>
          <Field label="Harga Satuan (IDR)" hint={fmtIDR(Number(form.price) || 0)}><input type="number" min={0} step={50000} className={`${inputCls} font-mono`} value={form.price ?? 0} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} /></Field>
          <Field label="Tahun Perolehan"><input type="number" min={1990} max={2026} className={`${inputCls} font-mono`} value={form.acquired ?? 2026} onChange={(e) => setForm({ ...form, acquired: Number(e.target.value) })} /></Field>

          <div className="sm:col-span-2">
            <Field label="Foto Barang" hint="Opsional · otomatis dikompres (JPEG ±960 px) agar hemat penyimpanan">
              <div className="flex items-center gap-3">
                {form.image ? (
                  <img src={form.image} alt="Pratinjau foto aset" className="h-16 w-16 rounded-xl border border-line object-cover" />
                ) : (
                  <span className="flex h-16 w-16 items-center justify-center rounded-xl border border-dashed border-line bg-card text-ink-soft"><Image size={20} /></span>
                )}
                <label className="cursor-pointer rounded-xl border border-line bg-card px-3 py-2 text-[10.5px] font-extrabold uppercase tracking-wider text-ink transition hover:border-flame hover:text-flame">
                  Pilih Foto
                  <input type="file" accept="image/*" className="hidden" aria-label="Pilih foto barang" onChange={onPickPhoto} />
                </label>
                {form.image && (
                  <button type="button" onClick={() => setForm({ ...form, image: undefined })} className="rounded-xl border border-line px-3 py-2 text-[10.5px] font-extrabold uppercase tracking-wider text-ink-soft transition hover:border-[#b3382a] hover:text-[#b3382a]">Hapus Foto</button>
                )}
              </div>
            </Field>
          </div>
        </div>
      </Modal>

      {/* ===== modal impor ===== */}
      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Impor Inventaris / Barang"
        subtitle="Format .csv atau .json · kolom wajib: Kode & Nama · Fasilitas & Kondisi dicocokkan otomatis"
        template={{ filename: "template-inventaris-dkv.csv", headers: EXPORT_HEADERS, sample: TEMPLATE_SAMPLE }}
        onImport={onImport}
      />
    </div>
  );
}
