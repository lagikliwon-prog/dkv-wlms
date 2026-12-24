import { useMemo, useState, type ChangeEvent } from "react";
import { BookOpen, Bot, ChevronDown, Download, FileText, Image, Printer, Search, Users } from "lucide-react";
import { useStore } from "../lib/store";
import { compressImageToDataURL } from "../lib/utils";
import AssistantChat from "../components/AssistantChat";
import DocPreview from "../components/DocPreview";
import { SOPS, type SOP } from "../data/sops";
import {
  DOC_CATEGORIES,
  DOC_DEFS,
  docFileName,
  docPeriod,
  downloadDocCSV,
  type BuiltDoc,
  type DocDef,
} from "../lib/documents";
import { ROLE_LABEL, type DocSettings } from "../types";

type Tab = "ai" | "sop" | "admin";

const TABS: { id: Tab; label: string; icon: typeof Bot }[] = [
  { id: "ai", label: "Asisten AI DKV", icon: Bot },
  { id: "sop", label: "SOP Bengkel DKV", icon: BookOpen },
  { id: "admin", label: "Dokumen Administrasi", icon: FileText },
];

function sopToDoc(sop: SOP): BuiltDoc {
  return {
    title: `${sop.code} — ${sop.title.toUpperCase()}`,
    blocks: [
      { heading: "Tujuan", lines: [sop.goal] },
      { heading: "Ruang Lingkup", lines: [sop.scope] },
      { heading: "Penanggung Jawab", lines: [sop.roles] },
      { heading: "Langkah-Langkah", lines: sop.steps.map((s, i) => `${i + 1}. ${s}`) },
      { heading: "Referensi", lines: [sop.refs] },
    ],
  };
}

export default function Dokumen() {
  const { db, user, can, updateDocSettings, toast } = useStore();
  const [tab, setTab] = useState<Tab>("ai");
  const [preview, setPreview] = useState<{ doc: BuiltDoc; fileName: string; autoPrint: boolean } | null>(null);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("Semua");
  // non-Super Admin: tampilan default langsung menyaring dokumen sesuai peran
  const [roleOnly, setRoleOnly] = useState(() => !!user && user.role !== "superadmin");
  const s = db.docSettings;

  const onPickLogo = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      toast("error", "Bukan file gambar", "Pilih file JPG/PNG.");
      return;
    }
    if (f.size > 8 * 1024 * 1024) {
      toast("error", "Logo terlalu besar", "Maksimal 8 MB.");
      return;
    }
    try {
      const dataUrl = await compressImageToDataURL(f, 640, 0.85);
      updateDocSettings({ schoolLogo: dataUrl });
      toast("success", "Logo diperbarui", "Berlaku untuk kop dokumen, laporan, sidebar, dan halaman depan.");
    } catch {
      toast("error", "Gagal membaca gambar", "Coba file logo lain.");
    }
  };

  const visibleDocs = useMemo(() => {
    const query = q.trim().toLowerCase();
    return DOC_DEFS.filter((d) => {
      if (cat !== "Semua" && d.category !== cat) return false;
      if (d.perm && !can(d.perm)) return false;
      if (roleOnly && user && !(!d.roles || user.role === "superadmin" || d.roles.includes(user.role))) return false;
      if (!query) return true;
      return [d.code, d.name, d.description, d.category].join(" ").toLowerCase().includes(query);
    });
  }, [q, cat, roleOnly, can, user]);

  const catCounts = useMemo(() => {
    const base = DOC_DEFS.filter((d) => !d.perm || can(d.perm));
    const map: Record<string, number> = { Semua: base.length };
    for (const d of base) map[d.category] = (map[d.category] ?? 0) + 1;
    return map;
  }, [can]);

  const openDoc = (def: DocDef, autoPrint = false) => {
    if (!user) return;
    if (def.perm && !can(def.perm)) {
      toast("error", "Akses terbatas", "Peran Anda tidak memiliki izin membuka dokumen ini.");
      return;
    }
    setPreview({ doc: def.build(db, s, user), fileName: docFileName(def, "csv"), autoPrint });
  };

  const openSOP = (sop: SOP) => setPreview({ doc: sopToDoc(sop), fileName: `${sop.code.toLowerCase()}-${sop.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}`, autoPrint: false });

  const excelDoc = (def: DocDef) => {
    if (!user) return;
    if (def.perm && !can(def.perm)) {
      toast("error", "Akses terbatas", "Peran Anda tidak memiliki izin membuka dokumen ini.");
      return;
    }
    downloadDocCSV(def.build(db, s, user), s, docFileName(def, "csv"));
    toast("success", "Excel diunduh", `${def.code} · format CSV siap dibuka di Excel/Sheets.`);
  };

  return (
    <div className="space-y-4 p-4 sm:p-6">
      {/* ===== header + tab ===== */}
      <div className="flex flex-wrap items-end justify-between gap-3 anim-fade-up">
        <div>
          <h2 className="font-display text-xl font-black tracking-tight text-ink">AI, SOP &amp; Dokumen</h2>
          <p className="text-[10.5px] font-semibold text-ink-soft">
            Asisten analitik, SOP resmi bengkel, dan {DOC_DEFS.length} dokumen administrasi siap cetak — untuk peran <b className="text-ink">{user ? ROLE_LABEL[user.role] : "—"}</b>
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-2xl border border-line bg-panel p-1" role="tablist" aria-label="Bagian halaman">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[10px] font-extrabold uppercase tracking-wider transition ${
                  active ? "bg-night text-cream shadow" : "text-ink-soft hover:text-ink"
                }`}
              >
                <Icon size={13} /> <span className="hidden sm:inline">{t.label}</span>
                <span className="sm:hidden">{t.label.split(" ")[0]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ===== TAB: ASISTEN AI ===== */}
      {tab === "ai" && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_300px] anim-fade-up">
          <AssistantChat />
          <aside className="space-y-3">
            <div className="rounded-2xl border border-line bg-panel p-4 shadow-card">
              <p className="text-[9px] font-black uppercase tracking-[0.2em] text-ink-soft">Cara kerja</p>
              <p className="mt-1.5 text-[10.5px] font-medium leading-relaxed text-ink-soft">
                Asisten menghitung jawaban langsung dari database bengkel (inventaris, peminjaman, stok, jadwal) sehingga angka yang diberikan
                selalu terkini dan dapat dipertanggungjawabkan — tanpa koneksi internet.
              </p>
            </div>
            <div className="rounded-2xl border border-line bg-panel p-4 shadow-card">
              <p className="text-[9px] font-black uppercase tracking-[0.2em] text-ink-soft">Contoh pertanyaan</p>
              <ul className="mt-1.5 space-y-1.5 text-[10.5px] font-semibold text-ink">
                {[
                  "“Ringkasan kondisi bengkel hari ini”",
                  "“Bahan apa yang menipis?”",
                  "“Siapa yang terlambat mengembalikan alat?”",
                  "“Berapa nilai aset bengkel?”",
                  "“Work order apa yang belum selesai?”",
                  "“Di mana dokumen KIR & RAB?”",
                ].map((x) => (
                  <li key={x} className="flex items-start gap-1.5">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-flame" />
                    {x}
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      )}

      {/* ===== TAB: SOP ===== */}
      {tab === "sop" && (
        <div className="space-y-3 anim-fade-up">
          <div role="note" className="flex items-start gap-2.5 rounded-2xl border border-[#2a4d8f]/20 bg-[#e3ecfa] px-4 py-3 text-[10px] font-semibold leading-snug text-[#2a4d8f]">
            <BookOpen size={15} className="mt-0.5 shrink-0" />
            Enam SOP resmi pengoperasian bengkel DKV — lengkap dengan tujuan, langkah-langkah, dan blok tanda tangan. Pratinjau lalu <b>Cetak / PDF</b> untuk mengunduh.
          </div>
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 2xl:grid-cols-3">
            {SOPS.map((sop) => (
              <article key={sop.id} className="flex flex-col rounded-2xl border border-line bg-panel p-4 shadow-card transition hover:-translate-y-0.5 hover:shadow-pop">
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded-md bg-night px-1.5 py-0.5 font-mono text-[8.5px] font-bold text-amber">{sop.code}</span>
                  <span className="rounded-full border border-teal/25 bg-teal-soft px-2 py-0.5 text-[8px] font-black uppercase tracking-wider text-teal">{sop.category}</span>
                </div>
                <h3 className="mt-2 font-display text-[14px] font-bold leading-tight tracking-tight text-ink">{sop.title}</h3>
                <p className="mt-1.5 line-clamp-3 flex-1 text-[10px] font-medium leading-snug text-ink-soft">{sop.goal}</p>
                <div className="mt-3 flex items-center gap-2 border-t border-line pt-3">
                  <span className="font-mono text-[8.5px] font-bold uppercase tracking-wider text-ink-soft">{sop.steps.length} langkah</span>
                  <button
                    onClick={() => openSOP(sop)}
                    className="ml-auto flex items-center gap-1.5 rounded-xl bg-night px-3.5 py-2 text-[9.5px] font-extrabold uppercase tracking-wider text-cream transition hover:bg-night-2"
                  >
                    <Printer size={13} /> Pratinjau &amp; Cetak
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* ===== TAB: DOKUMEN ADMINISTRASI ===== */}
      {tab === "admin" && (
        <div className="space-y-4">
          {/* pengaturan periode & kop */}
          <section className="rounded-2xl border border-line bg-panel p-4 shadow-card anim-fade-up">
            <header className="flex items-center gap-2">
              <FileText size={15} className="text-flame" />
              <h3 className="font-display text-[14px] font-bold tracking-tight text-ink">Pengaturan Periode, Tanggal &amp; Kop Dokumen</h3>
              <span className="ml-auto hidden font-mono text-[8.5px] font-bold uppercase tracking-widest text-ink-soft sm:block">berlaku untuk semua format</span>
            </header>
            <p className="mt-1 text-[10px] font-semibold text-ink-soft">
              Ubah tahun ajaran, tanggal, atau pejabat saja — seluruh {DOC_DEFS.length} format otomatis menyesuaikan saat dipratinjau, dicetak, atau diekspor.
            </p>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
              <label className="block">
                <span className="mb-1 block text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-ink-soft">Tahun Ajaran</span>
                <input value={s.tahunAjaran} onChange={(e) => updateDocSettings({ tahunAjaran: e.target.value })} className="h-10 w-full rounded-xl border border-line bg-card px-3 text-[12px] font-semibold outline-none focus:border-flame" />
              </label>
              <label className="block">
                <span className="mb-1 block text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-ink-soft">Semester</span>
                <div className="relative">
                  <select value={s.semester} onChange={(e) => updateDocSettings({ semester: e.target.value as "Ganjil" | "Genap" })} className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-line bg-card px-3 pr-8 text-[12px] font-semibold outline-none focus:border-flame">
                    <option value="Ganjil">Ganjil</option>
                    <option value="Genap">Genap</option>
                  </select>
                  <ChevronDown size={13} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-soft" />
                </div>
              </label>
              <label className="block">
                <span className="mb-1 block text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-ink-soft">Tanggal Dokumen</span>
                <input type="date" value={s.tanggalDokumen} onChange={(e) => updateDocSettings({ tanggalDokumen: e.target.value })} className="h-10 w-full rounded-xl border border-line bg-card px-3 font-mono text-[12px] font-semibold outline-none focus:border-flame" />
              </label>
              <label className="block">
                <span className="mb-1 block text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-ink-soft">Filter Ruangan</span>
                <div className="relative">
                  <select value={s.filterRuangan} onChange={(e) => updateDocSettings({ filterRuangan: e.target.value })} className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-line bg-card px-3 pr-8 text-[12px] font-semibold outline-none focus:border-flame">
                    <option value="semua">Semua Ruangan</option>
                    {db.facilities.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.code} — {f.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={13} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-soft" />
                </div>
              </label>
              <label className="block">
                <span className="mb-1 block text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-ink-soft">Sumber Format</span>
                <input value="Data Live DKV-WLMS" readOnly className="h-10 w-full rounded-xl border border-line bg-card px-3 text-[12px] font-semibold text-ink-soft outline-none" />
              </label>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {([
                ["kepsek", "Pejabat: Kepala Sekolah"],
                ["kabeng", "Pejabat: Ketua Bengkel"],
                ["toolman", "Pejabat: Toolman"],
              ] as const).map(([key, label]) => (
                <label key={key} className="block">
                  <span className="mb-1 block text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-ink-soft">{label}</span>
                  <input
                    value={s[key]}
                    onChange={(e) => updateDocSettings({ [key]: e.target.value } as Partial<DocSettings>)}
                    className="h-10 w-full rounded-xl border border-line bg-card px-3 text-[12px] font-semibold outline-none focus:border-flame"
                  />
                </label>
              ))}
            </div>

            <div className="mt-4 border-t border-dashed border-line pt-3">
              <p className="mb-2 text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-ink-soft">Identitas Sekolah — kop dokumen, laporan, sidebar &amp; halaman depan</p>
              <div className="flex flex-wrap items-start gap-5">
                <div className="flex items-center gap-3">
                  {s.schoolLogo ? (
                    <img src={s.schoolLogo} alt="Pratinjau logo sekolah" className="h-16 w-16 rounded-xl border border-line bg-white object-contain" />
                  ) : (
                    <span className="flex h-16 w-16 items-center justify-center rounded-xl border border-dashed border-line bg-card text-ink-soft"><Image size={20} /></span>
                  )}
                  <div className="flex flex-col gap-1.5">
                    <label className="cursor-pointer rounded-xl border border-line bg-card px-3 py-2 text-[10px] font-extrabold uppercase tracking-wider text-ink transition hover:border-flame hover:text-flame">
                      Pilih Logo
                      <input type="file" accept="image/*" className="hidden" aria-label="Pilih logo sekolah" onChange={onPickLogo} />
                    </label>
                    {s.schoolLogo && (
                      <button type="button" onClick={() => updateDocSettings({ schoolLogo: undefined })} className="rounded-xl border border-line px-3 py-2 text-[10px] font-extrabold uppercase tracking-wider text-ink-soft transition hover:border-[#b3382a] hover:text-[#b3382a]">Hapus Logo</button>
                    )}
                  </div>
                </div>
                <div className="grid min-w-[280px] flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-ink-soft">Nama Sekolah</span>
                    <input aria-label="Nama sekolah" value={s.schoolName ?? ""} onChange={(e) => updateDocSettings({ schoolName: e.target.value })} className="h-10 w-full rounded-xl border border-line bg-card px-3 text-[12px] font-semibold outline-none focus:border-flame" />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-ink-soft">Telepon</span>
                    <input aria-label="Telepon sekolah" value={s.schoolPhone ?? ""} onChange={(e) => updateDocSettings({ schoolPhone: e.target.value })} className="h-10 w-full rounded-xl border border-line bg-card px-3 font-mono text-[12px] font-semibold outline-none focus:border-flame" />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="mb-1 block text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-ink-soft">Alamat</span>
                    <input aria-label="Alamat sekolah" value={s.schoolAddress ?? ""} onChange={(e) => updateDocSettings({ schoolAddress: e.target.value })} className="h-10 w-full rounded-xl border border-line bg-card px-3 text-[12px] font-semibold outline-none focus:border-flame" />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-ink-soft">Website</span>
                    <input aria-label="Website sekolah" value={s.schoolWebsite ?? ""} onChange={(e) => updateDocSettings({ schoolWebsite: e.target.value })} className="h-10 w-full rounded-xl border border-line bg-card px-3 font-mono text-[12px] font-semibold outline-none focus:border-flame" />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-ink-soft">Kompetensi Keahlian</span>
                    <input aria-label="Kompetensi keahlian" value={s.schoolMajor ?? ""} onChange={(e) => updateDocSettings({ schoolMajor: e.target.value })} className="h-10 w-full rounded-xl border border-line bg-card px-3 text-[12px] font-semibold outline-none focus:border-flame" />
                  </label>
                </div>
              </div>
            </div>
            <p className="mt-2.5 font-mono text-[9px] font-bold uppercase tracking-wider text-ink-soft">{docPeriod(s)}</p>
          </section>

          {/* pencarian + kategori */}
          <div className="flex flex-wrap items-center gap-2 anim-fade-up" style={{ animationDelay: "60ms" }}>
            <div className="relative min-w-[220px] flex-1">
              <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-soft" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Cari nama dokumen (KIR, RAB, Logbook, BAST, Program Kerja…)"
                aria-label="Cari dokumen"
                className="h-11 w-full rounded-2xl border border-line bg-panel pl-10 pr-4 text-[12px] outline-none focus:border-flame focus:ring-2 focus:ring-flame/20"
              />
            </div>
            {user && user.role !== "superadmin" && (
              <button
                onClick={() => setRoleOnly((v) => !v)}
                title="Tampilkan hanya dokumen sesuai peran Anda — klik untuk membuka semua"
                className={`flex h-11 shrink-0 items-center gap-1.5 rounded-2xl border px-4 text-[10px] font-extrabold uppercase tracking-wider transition ${
                  roleOnly ? "border-night bg-night text-cream shadow" : "border-line bg-panel text-ink-soft hover:text-ink"
                }`}
              >
                <Users size={13} /> Peran Saya
              </button>
            )}
          </div>
          <div className="scrollbar-thin flex gap-1.5 overflow-x-auto pb-1 anim-fade-up" style={{ animationDelay: "90ms" }}>
            {DOC_CATEGORIES.filter((c) => c === "Semua" || (catCounts[c] ?? 0) > 0).map((c) => (
              <button
                key={c}
                onClick={() => setCat(c)}
                className={`shrink-0 rounded-2xl border px-3.5 py-2 text-[10px] font-extrabold uppercase tracking-wider transition ${
                  cat === c ? "border-night bg-night text-cream shadow" : "border-line bg-panel text-ink-soft hover:text-ink"
                }`}
              >
                {c} <span className={`ml-1 rounded-md px-1.5 py-0.5 font-mono text-[9px] ${cat === c ? "bg-white/15 text-cream" : "bg-paper text-ink-soft"}`}>{catCounts[c] ?? 0}</span>
              </button>
            ))}
          </div>

          {/* kartu dokumen */}
          {visibleDocs.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line-strong bg-card p-8 text-center text-[11px] font-semibold text-ink-soft">
              Tidak ada dokumen cocok dengan pencarian/filter.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">
              {visibleDocs.map((def, idx) => (
                <article
                  key={def.id}
                  className="flex flex-col rounded-2xl border border-line bg-panel p-4 shadow-card transition hover:-translate-y-0.5 hover:shadow-pop anim-fade-up"
                  style={{ animationDelay: `${Math.min(idx, 8) * 40}ms` }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-md bg-night px-1.5 py-0.5 font-mono text-[8.5px] font-bold text-amber">{def.code}</span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[8px] font-black uppercase tracking-wider ${
                        def.badge === "live" ? "border-teal/25 bg-teal-soft text-teal" : "border-amber/40 bg-amber-soft text-[#9a6a10]"
                      }`}
                    >
                      {def.badge === "live" ? "Siap Data Live" : "Template Siap Pakai"}
                    </span>
                  </div>
                  <p className="mt-2 text-[8px] font-black uppercase tracking-[0.18em] text-ink-soft">{def.category}</p>
                  <h3 className="mt-0.5 font-display text-[14.5px] font-bold leading-tight tracking-tight text-ink">{def.name}</h3>
                  <p className="mt-1.5 line-clamp-2 flex-1 text-[10px] font-medium leading-snug text-ink-soft">{def.description}</p>
                  {def.roles && (
                    <p className="mt-1.5 text-[8.5px] font-black uppercase tracking-[0.12em] text-flame-deep/85">
                      Untuk: {def.roles.map((r) => ROLE_LABEL[r]).join(" · ")}
                    </p>
                  )}
                  <div className="mt-3 flex items-center gap-1.5 border-t border-line pt-3">
                    <button
                      onClick={() => openDoc(def)}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-night px-3 py-2 text-[9.5px] font-extrabold uppercase tracking-wider text-cream transition hover:bg-night-2"
                    >
                      <FileText size={13} /> Pratinjau
                    </button>
                    <button
                      onClick={() => openDoc(def, true)}
                      title="Buka pratinjau lalu cetak / simpan PDF"
                      className="flex items-center gap-1 rounded-xl border border-[#b3382a]/40 bg-[#fbe4e1] px-2.5 py-2 text-[9.5px] font-extrabold uppercase tracking-wider text-[#b3382a] transition hover:brightness-95"
                    >
                      <Printer size={12} /> PDF
                    </button>
                    <button
                      onClick={() => excelDoc(def)}
                      title="Unduh Excel (CSV)"
                      className="flex items-center gap-1 rounded-xl border border-teal/40 bg-teal-soft px-2.5 py-2 text-[9.5px] font-extrabold uppercase tracking-wider text-teal transition hover:brightness-95"
                    >
                      <Download size={12} /> Excel
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ===== pratinjau dokumen ===== */}
      {preview && (
        <DocPreview
          doc={preview.doc}
          settings={s}
          fileName={preview.fileName}
          autoPrint={preview.autoPrint}
          onClose={() => setPreview(null)}
          footerNote={
            <>
              Dokumen dibangun otomatis dari data live DKV-WLMS · {docPeriod(s)} · pejabat: {s.kepsek} / {s.kabeng} / {s.toolman}
            </>
          }
        />
      )}
    </div>
  );
}
