import { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  CalendarClock,
  Check,
  HandHelping,
  Inbox,
  Plus,
  Search,
  Undo2,
  X,
} from "lucide-react";
import { useStore } from "../lib/store";
import { Avatar, Badge, EmptyState, Field, Modal, inputCls } from "../components/ui";
import SelfieCapture from "../components/SelfieCapture";
import { LOAN_STATUS_LABEL, type LoanStatus } from "../types";
import { daysLate, fmtDate, fmtNum, isOverdue, todayStr } from "../lib/utils";

type Tab = "semua" | LoanStatus;
const TABS: { id: Tab; label: string }[] = [
  { id: "semua", label: "Semua" },
  { id: "menunggu", label: "Menunggu" },
  { id: "dipinjam", label: "Dipinjam" },
  { id: "terlambat", label: "Terlambat" },
  { id: "dikembalikan", label: "Dikembalikan" },
  { id: "ditolak", label: "Ditolak" },
];

export default function Peminjaman() {
  const store = useStore();
  const { db, user, can, createLoan, approveLoan, rejectLoan, returnLoan } = store;
  const [tab, setTab] = useState<Tab>("semua");
  const [query, setQuery] = useState("");
  const [mineOnly, setMineOnly] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  // form state
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState(1);
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date(); d.setDate(d.getDate() + 7); return d.toISOString().slice(0, 10);
  });
  const [purpose, setPurpose] = useState("");
  const [borrowerId, setBorrowerId] = useState(user?.id ?? "");
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoLoan, setPhotoLoan] = useState<(typeof db.loans)[number] | null>(null);

  const closeLoanModal = () => {
    setModalOpen(false);
    setPhoto(null);
  };

  const effStatus = (l: (typeof db.loans)[number]): LoanStatus =>
    l.status === "dipinjam" && isOverdue(l.dueDate) ? "terlambat" : l.status;

  const counts = useMemo(() => {
    const c: Record<string, number> = { semua: db.loans.length, menunggu: 0, dipinjam: 0, terlambat: 0, dikembalikan: 0, ditolak: 0 };
    db.loans.forEach((l) => { c[effStatus(l)] += 1; });
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db.loans]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return db.loans.filter((l) => {
      if (tab !== "semua" && effStatus(l) !== tab) return false;
      if (mineOnly && l.borrowerId !== user?.id) return false;
      if (!q) return true;
      return [l.itemName, l.itemCode, l.borrowerName, l.code, l.purpose].join(" ").toLowerCase().includes(q);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db.loans, tab, query, mineOnly, user?.id]);

  const activeLoans = db.loans.filter((l) => l.status === "dipinjam" || l.status === "terlambat");
  const overdueCount = activeLoans.filter((l) => isOverdue(l.dueDate)).length;
  const borrowedUnits = activeLoans.reduce((s, l) => s + l.qty, 0);
  const returnedThisMonth = db.loans.filter((l) => l.returnedAt?.startsWith("2026-12")).length;

  const selectableItems = useMemo(() => [...db.items].filter((i) => i.stock > 0).sort((a, b) => b.available - a.available), [db.items]);
  const selectedItem = db.items.find((i) => i.id === itemId);

  const submitLoan = () => {
    if (!itemId || !purpose.trim() || !photo) return;
    createLoan({
      itemId,
      qty,
      dueDate,
      purpose: purpose.trim(),
      borrowerId: can("approveLoans") ? borrowerId : undefined,
      photo,
    });
    closeLoanModal();
    setItemId(""); setQty(1); setPurpose("");
  };

  const statusTone = (s: LoanStatus) => s === "dikembalikan" ? "green" : s === "menunggu" ? "amber" : s === "dipinjam" ? "blue" : s === "terlambat" ? "red" : "slate";

  return (
    <div className="space-y-4 p-4 sm:p-6">
      {/* ===== ringkasan ===== */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 anim-fade-up">
        {[
          { label: "Menunggu Persetujuan", value: counts.menunggu, cls: "text-[#9a6a10]" },
          { label: "Unit Sedang Dipinjam", value: borrowedUnits, cls: "text-[#2a4d8f]" },
          { label: "Terlambat Kembali", value: overdueCount, cls: overdueCount > 0 ? "text-[#b3382a]" : "text-teal" },
          { label: "Kembali Bulan Ini", value: returnedThisMonth, cls: "text-teal" },
        ].map((s, i) => (
          <div key={i} className="rounded-2xl border border-line bg-panel p-3.5 shadow-card">
            <p className="text-[8.5px] font-black uppercase tracking-[0.18em] text-ink-soft">{s.label}</p>
            <p className={`mt-1 font-display text-2xl font-black ${s.cls}`}>{fmtNum(s.value as number)}</p>
          </div>
        ))}
      </div>

      {/* ===== toolbar ===== */}
      <div className="flex flex-wrap items-center gap-2 anim-fade-up" style={{ animationDelay: "60ms" }}>
        <div className="relative min-w-[200px] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-soft" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari peminjam, alat, atau kode PJM…" aria-label="Cari peminjaman" className="h-10 w-full rounded-2xl border border-line bg-panel pl-10 pr-4 text-[12px] outline-none focus:border-flame focus:ring-2 focus:ring-flame/20" />
        </div>
        <button onClick={() => setMineOnly((v) => !v)} aria-pressed={mineOnly} className={`h-10 rounded-2xl border px-4 text-[10px] font-extrabold uppercase tracking-wider transition ${mineOnly ? "border-night bg-night text-cream" : "border-line bg-panel text-ink-soft hover:text-ink"}`}>
          Pinjaman Saya
        </button>
        <button onClick={() => { setPhoto(null); setModalOpen(true); }} className="ml-auto flex h-10 items-center gap-1.5 rounded-2xl bg-flame px-4 text-[10.5px] font-extrabold uppercase tracking-wider text-white shadow-[0_8px_20px_-8px_rgb(228_87_46/0.8)] transition hover:brightness-105">
          <Plus size={15} strokeWidth={2.5} /> Ajukan Peminjaman
        </button>
      </div>

      {/* ===== tabs ===== */}
      <div className="scrollbar-thin flex gap-1.5 overflow-x-auto pb-1 anim-fade-up" style={{ animationDelay: "90ms" }} role="tablist" aria-label="Filter status peminjaman">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={`flex shrink-0 items-center gap-1.5 rounded-2xl border px-3.5 py-2 text-[10.5px] font-extrabold uppercase tracking-wider transition ${tab === t.id ? "border-night bg-night text-cream shadow" : "border-line bg-panel text-ink-soft hover:text-ink"}`}>
            {t.label}
            <span className={`rounded-md px-1.5 py-0.5 font-mono text-[9px] font-bold ${tab === t.id ? "bg-white/15 text-cream" : "bg-paper text-ink-soft"}`}>{counts[t.id]}</span>
          </button>
        ))}
      </div>

      {/* ===== daftar ===== */}
      {filtered.length === 0 ? (
        <EmptyState icon={<Inbox size={26} />} title="Tidak ada peminjaman" hint={tab === "menunggu" ? "Belum ada pengajuan yang perlu ditindaklanjuti." : "Ubah tab atau kata kunci pencarian."} />
      ) : (
        <ul className="grid grid-cols-1 gap-3 xl:grid-cols-2 anim-fade-up" style={{ animationDelay: "120ms" }}>
          {filtered.map((l) => {
            const st = effStatus(l);
            const facility = db.facilities.find((f) => f.id === l.facilityId);
            const late = st === "terlambat";
            const canAct = can("approveLoans");
            const isOwn = l.borrowerId === user?.id;
            return (
              <li key={l.id} className={`relative flex flex-col overflow-hidden rounded-2xl border bg-panel shadow-card transition hover:shadow-pop ${late ? "border-[#e5b4ad] border-l-4 border-l-[#b3382a]" : "border-line"}`}>
                <div className="flex items-start justify-between gap-3 p-4 pb-2.5">
                  <div className="flex min-w-0 items-start gap-3">
                    {l.borrowerPhoto ? (
                      <button
                        type="button"
                        onClick={() => setPhotoLoan(l)}
                        title="Lihat foto selfi peminjam"
                        aria-label={`Lihat foto peminjam ${l.borrowerName}`}
                        className="shrink-0"
                      >
                        <img
                          src={l.borrowerPhoto}
                          alt={`Foto selfi ${l.borrowerName}`}
                          className="h-10 w-10 rounded-full border-2 border-line object-cover transition hover:border-flame hover:shadow-card"
                        />
                      </button>
                    ) : (
                      <Avatar name={l.borrowerName} size={40} />
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-[12px] font-extrabold leading-tight text-ink">{l.itemName}</p>
                      <p className="mt-0.5 font-mono text-[8.5px] font-bold uppercase tracking-wider text-ink-soft">{l.code} · {l.itemCode}</p>
                      <p className="mt-1 line-clamp-1 text-[9.5px] font-medium text-ink-soft" title={l.purpose}>{l.purpose}</p>
                    </div>
                  </div>
                  <Badge tone={statusTone(st) as never} dot>{LOAN_STATUS_LABEL[st]}</Badge>
                </div>
                <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line bg-card px-4 py-2 text-[8.5px] font-semibold text-ink-soft">
                  <span>Peminjam: <b className="text-ink">{l.borrowerName.split(",")[0]}</b></span>
                  <span>Fasilitas: <b className="text-ink">{facility?.code}</b></span>
                  <span>Qty: <b className="text-ink">{l.qty} {l.qty > 1 ? "unit" : "unit"}</b></span>
                  <span className="flex items-center gap-1"><CalendarClock size={10} /> {fmtDate(l.borrowedAt)} → <b className={late ? "text-[#b3382a]" : "text-ink"}>{fmtDate(l.dueDate)}</b></span>
                  {late && <span className="font-black uppercase text-[#b3382a]">+{daysLate(l.dueDate)} hari terlambat</span>}
                  {l.returnedAt && <span className="text-teal">kembali {fmtDate(l.returnedAt)}</span>}
                </div>
                {/* aksi */}
                <div className="flex items-center justify-end gap-2 border-t border-line px-4 py-2">
                  {st === "menunggu" && canAct && (
                    <>
                      <button onClick={() => approveLoan(l.id)} className="flex items-center gap-1 rounded-xl bg-teal px-3 py-1.5 text-[9.5px] font-extrabold uppercase tracking-wider text-white transition hover:brightness-110"><Check size={12} strokeWidth={3} /> Setujui</button>
                      <button onClick={() => { if (window.confirm("Tolak pengajuan ini? Peminjam akan diberi tahu.")) rejectLoan(l.id); }} className="flex items-center gap-1 rounded-xl border border-[#e5b4ad] bg-[#fbe4e1] px-3 py-1.5 text-[9.5px] font-extrabold uppercase tracking-wider text-[#b3382a] transition hover:brightness-95"><X size={12} strokeWidth={3} /> Tolak</button>
                    </>
                  )}
                  {st === "menunggu" && !canAct && isOwn && (
                    <button onClick={() => rejectLoan(l.id)} className="flex items-center gap-1 rounded-xl border border-line px-3 py-1.5 text-[9.5px] font-extrabold uppercase tracking-wider text-ink-soft transition hover:text-ink"><X size={12} /> Batalkan Pengajuan</button>
                  )}
                  {(st === "dipinjam" || st === "terlambat") && canAct && (
                    <button onClick={() => returnLoan(l.id)} className="flex items-center gap-1 rounded-xl bg-night px-3 py-1.5 text-[9.5px] font-extrabold uppercase tracking-wider text-cream transition hover:bg-night-2"><Undo2 size={12} /> Tandai Kembali</button>
                  )}
                  {(st === "dipinjam" || st === "terlambat") && !canAct && isOwn && (
                    <span className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-ink-soft"><HandHelping size={12} /> Bawa ke Toolman untuk verifikasi</span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* ===== modal ajukan ===== */}
      <Modal open={modalOpen} onClose={closeLoanModal} wide title="Ajukan Peminjaman Alat" subtitle="Guru mengajukan — Toolman/Ketua Bengkel menyetujui & menyerahkan" footer={
        <>
          <span className={`mr-auto text-[9.5px] font-bold ${photo ? "text-teal" : "text-[#9a6a10]"}`}>
            {photo ? "✓ Foto peminjam siap" : "⚠ Foto wajib diisi sebelum mengirim"}
          </span>
          <button onClick={closeLoanModal} className="rounded-xl border border-line px-4 py-2 text-[10.5px] font-extrabold uppercase tracking-wider text-ink-soft transition hover:text-ink">Batal</button>
          <button onClick={submitLoan} disabled={!itemId || !purpose.trim() || !photo} className="flex items-center gap-1.5 rounded-xl bg-flame px-5 py-2 text-[10.5px] font-extrabold uppercase tracking-wider text-white transition enabled:hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40"><ArrowLeftRight size={13} /> Kirim Pengajuan</button>
        </>
      }>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label="Alat / Aset yang Dipinjam" required hint={selectedItem ? `Tersedia ${selectedItem.available} dari ${selectedItem.stock} ${selectedItem.unit} · ${selectedItem.condition === "baik" ? "kondisi baik" : "kondisi " + selectedItem.condition.replace("_", " ")}` : "Pilih dari daftar aset"}>
              <select autoFocus className={inputCls} value={itemId} onChange={(e) => setItemId(e.target.value)}>
                <option value="">— pilih aset —</option>
                {selectableItems.map((i) => (
                  <option key={i.id} value={i.id} disabled={i.available < 1}>{i.code} · {i.name} ({i.available} tersedia)</option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Jumlah (qty)" required>
            <input type="number" min={1} max={selectedItem?.available ?? 99} className={inputCls} value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value)))} />
          </Field>
          <Field label="Tenggat Pengembalian" required>
            <input type="date" min={todayStr()} className={`${inputCls} font-mono`} value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </Field>
          {can("approveLoans") && (
            <div className="sm:col-span-2">
              <Field label="Peminjam" hint="Toolman/Ketua dapat mencatat peminjaman atas nama guru lain">
                <select className={inputCls} value={borrowerId} onChange={(e) => setBorrowerId(e.target.value)}>
                  {db.users.filter((u) => u.active).map((u) => <option key={u.id} value={u.id}>{u.name} — {u.role.toUpperCase()}</option>)}
                </select>
              </Field>
            </div>
          )}
          <div className="sm:col-span-2">
            <Field label="Keperluan / Tujuan" required>
              <textarea rows={2} className={inputCls} value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="mis. Praktik Fotografi Produk kelas XII DKV 1 — pertemuan 3" />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="Foto / Selfi Peminjam" required hint="Wajib — buka kamera untuk selfie atau unggah foto peminjam. Disimpan terkompres dan diverifikasi saat serah-terima alat.">
              <SelfieCapture value={photo} onChange={setPhoto} />
            </Field>
          </div>
        </div>
      </Modal>

      {/* ===== modal foto selfi peminjam (verifikasi) ===== */}
      <Modal
        open={!!photoLoan}
        onClose={() => setPhotoLoan(null)}
        title="Verifikasi Foto Selfi Peminjam"
        subtitle={photoLoan ? `${photoLoan.borrowerName} · ${photoLoan.code}` : undefined}
        footer={
          <button onClick={() => setPhotoLoan(null)} className="rounded-xl border border-line bg-panel px-4 py-2 text-[10.5px] font-extrabold uppercase tracking-wider text-ink transition hover:bg-paper">
            Tutup
          </button>
        }
      >
        {photoLoan?.borrowerPhoto && (
          <div className="space-y-3">
            <div className="flex justify-center">
              <img
                src={photoLoan.borrowerPhoto}
                alt={`Foto selfi ${photoLoan.borrowerName}`}
                className="max-h-[46vh] w-auto max-w-full rounded-2xl border border-line object-contain shadow-pop"
              />
            </div>
            <dl className="grid grid-cols-1 gap-1.5 text-[10.5px] sm:grid-cols-2">
              {[
                ["Alat dipinjam", `${photoLoan.itemName} ×${photoLoan.qty}`],
                ["Tenggat", fmtDate(photoLoan.dueDate)],
                ["Fasilitas", db.facilities.find((f) => f.id === photoLoan.facilityId)?.name ?? "—"],
                ["Status", LOAN_STATUS_LABEL[effStatus(photoLoan)]],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-2 rounded-xl border border-line bg-card px-3 py-2">
                  <dt className="text-[9px] font-black uppercase tracking-wider text-ink-soft">{k}</dt>
                  <dd className="min-w-0 truncate font-bold text-ink" title={String(v)}>{v}</dd>
                </div>
              ))}
            </dl>
            <p className="rounded-xl border border-[#2a4d8f]/20 bg-[#e3ecfa] px-3 py-2 text-[9.5px] font-semibold leading-snug text-[#2a4d8f]">
              Cocokkan wajah pada foto dengan peminjam yang hadir sebelum menyerahkan alat. Foto ini diambil saat pengajuan dan tidak dapat diedit.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
