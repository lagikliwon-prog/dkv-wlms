import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Download, Printer, X } from "lucide-react";
import type { DocSettings } from "../types";
import { docPeriod, downloadDocCSV, type BuiltDoc } from "../lib/documents";

/* Kop surat standar — konsisten dengan halaman Laporan */
export function KopSurat({ compact, settings }: { compact?: boolean; settings?: DocSettings }) {
  const logo = settings?.schoolLogo;
  const name = settings?.schoolName || "SMK NEGERI 2 MAJALENGKA";
  const contact = [
    settings?.schoolAddress || "Jl. K.H. Abdul Halim No. 89, Majalengka 45418",
    settings?.schoolPhone ? `Telp ${settings.schoolPhone}` : "",
    settings?.schoolMajor || "Kompetensi Keahlian Desain Komunikasi Visual",
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <div className={`flex items-center gap-4 border-b-4 border-double border-night/70 ${compact ? "px-4 py-3" : "px-6 py-4"}`}>
      {logo ? (
        <img
          src={logo}
          alt="Logo sekolah"
          className={`${compact ? "h-[52px] w-[52px]" : "h-16 w-16"} shrink-0 rounded-[14px] border border-line bg-white object-contain`}
        />
      ) : (
        <svg width={compact ? 52 : 64} height={compact ? 52 : 64} viewBox="0 0 64 64" aria-hidden className="shrink-0">
          <rect width="64" height="64" rx="14" fill="#201c18" />
          <circle cx="32" cy="32" r="14.5" stroke="#e4572e" strokeWidth="4.6" />
          <circle cx="32" cy="32" r="5.2" fill="#e9a03b" />
        </svg>
      )}
      <div className="min-w-0">
        <p className="text-[9px] font-bold uppercase tracking-[0.3em] text-ink-soft">Pemerintah Daerah Provinsi Jawa Barat · Dinas Pendidikan</p>
        <h1 className="font-display text-[17px] font-black leading-tight tracking-tight text-night">{name}</h1>
        <p className="text-[8px] font-semibold leading-snug text-ink-soft">{contact}</p>
      </div>
    </div>
  );
}

interface Props {
  doc: BuiltDoc;
  settings: DocSettings;
  fileName: string; // tanpa ekstensi
  onClose: () => void;
  /** langsung buka dialog cetak (untuk tombol PDF) */
  autoPrint?: boolean;
  footerNote?: ReactNode;
}

export default function DocPreview({ doc, settings, fileName, onClose, autoPrint, footerNote }: Props) {
  /* ESC menutup */
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  const doPrint = () => {
    document.body.classList.add("print-doc");
    try {
      window.print();
    } finally {
      document.body.classList.remove("print-doc");
    }
  };

  useEffect(() => {
    if (!autoPrint) return;
    const t = window.setTimeout(doPrint, 450);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPrint]);

  /* Excel/CSV — sudah termasuk kop + judul + tabel */
  const doExcel = () => downloadDocCSV(doc, settings, fileName);

  const cols = doc.columns ?? [];
  const bodyRows = doc.rows ?? [];
  const hasTable = cols.length > 0;

  return createPortal(
    <div className="doc-portal fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-night/60 p-3 backdrop-blur-[3px] sm:p-6" role="dialog" aria-modal="true" aria-label={doc.title}>
      {/* backdrop */}
      <div className="doc-no-print fixed inset-0" onClick={onClose} aria-hidden />

      <div className="doc-sheet anim-modal relative my-2 flex w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-pop">
        {/* toolbar aksi — hilang saat cetak */}
        <div className="doc-no-print flex items-center gap-2 border-b border-line bg-card px-4 py-2.5">
          <span className="rounded-md bg-night px-2 py-1 font-mono text-[9px] font-bold text-amber">{doc.number ?? "DKV-WLMS"}</span>
          <p className="min-w-0 flex-1 truncate text-[11px] font-extrabold text-ink" title={doc.title}>
            {doc.title}
          </p>
          <button onClick={doExcel} title="Unduh Excel (CSV)" className="flex items-center gap-1.5 rounded-xl border border-teal/40 bg-teal-soft px-3 py-1.5 text-[9.5px] font-extrabold uppercase tracking-wider text-teal transition hover:brightness-95">
            <Download size={13} /> Excel
          </button>
          <button onClick={doPrint} title="Cetak / simpan sebagai PDF" className="flex items-center gap-1.5 rounded-xl bg-night px-3 py-1.5 text-[9.5px] font-extrabold uppercase tracking-wider text-cream transition hover:bg-night-2">
            <Printer size={13} /> Cetak / PDF
          </button>
          <button onClick={onClose} aria-label="Tutup pratinjau" className="rounded-xl border border-line p-2 text-ink-soft transition hover:text-ink">
            <X size={14} />
          </button>
        </div>

        {/* isi lembar dokumen */}
        <div className="doc-body overflow-y-auto px-5 py-5 sm:px-8">
          <KopSurat settings={settings} />

          <div className="mt-4 text-center">
            <p className="font-display text-[15px] font-black uppercase leading-tight tracking-[0.06em] text-night">{doc.title}</p>
            {doc.number && <p className="mt-0.5 font-mono text-[9px] font-semibold text-ink-soft">Nomor: {doc.number}</p>}
            <p className="mt-1 font-mono text-[9px] font-semibold uppercase tracking-wider text-ink-soft">{docPeriod(settings)}</p>
          </div>

          {doc.intro && (
            <div className="mt-3 space-y-1 text-[10.5px] font-medium leading-relaxed text-ink">
              {doc.intro.map((line, i) => (
                <p key={i}>{line}</p>
              ))}
            </div>
          )}

          {hasTable && (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-[9.5px]">
                <thead>
                  <tr className="bg-night text-cream">
                    {cols.map((c) => (
                      <th
                        key={c.key}
                        scope="col"
                        className={`border border-night-3 px-2 py-1.5 text-[7.5px] font-black uppercase tracking-[0.12em] text-cream/85 ${
                          c.align === "center" ? "text-center" : c.align === "right" ? "text-right" : "text-left"
                        }`}
                      >
                        {c.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {bodyRows.map((r, i) => (
                    <tr key={i} className="odd:bg-card">
                      {r.map((cell, j) => {
                        const align = cols[j]?.align;
                        return (
                          <td
                            key={j}
                            className={`border border-line px-2 py-1.5 ${
                              align === "center" ? "text-center" : align === "right" ? "text-right font-mono" : "text-left"
                            } ${j === 0 ? "font-mono font-bold" : "font-medium"}`}
                          >
                            {cell}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                  {bodyRows.length === 0 && (
                    <tr>
                      <td colSpan={cols.length} className="border border-line px-3 py-4 text-center text-[10px] italic text-ink-soft">
                        Tidak ada data pada filter ini.
                      </td>
                    </tr>
                  )}
                  {doc.totalRow && (
                    <tr className="bg-amber-soft/70 font-black">
                      {doc.totalRow.map((cell, j) => (
                        <td key={j} className={`border border-line px-2 py-1.5 ${cols[j]?.align === "right" ? "text-right font-mono" : cols[j]?.align === "center" ? "text-center" : "text-left"}`}>
                          {cell}
                        </td>
                      ))}
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {doc.blocks && (
            <div className="mt-3 space-y-3">
              {doc.blocks.map((b, i) => (
                <div key={i}>
                  {b.heading && <p className="mb-1 text-[10px] font-black uppercase tracking-[0.14em] text-night">{b.heading}</p>}
                  <div className="space-y-1">
                    {b.lines.map((line, j) => (
                      <p key={j} className="text-[10.5px] font-medium leading-relaxed text-ink">
                        {line}
                      </p>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* galeri foto aset */}
          {doc.gallery && doc.gallery.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-[10px] font-black uppercase tracking-[0.14em] text-night">Foto Aset</p>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {doc.gallery.map((g, i) => (
                  <figure key={i} className="rounded-lg border border-line bg-white p-1.5">
                    <img src={g.src} alt={g.caption} className="h-24 w-full rounded object-cover" />
                    <figcaption className="mt-1 truncate text-center text-[7.5px] font-bold text-ink-soft" title={g.caption}>
                      {g.caption}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          )}

          {doc.notes && doc.notes.length > 0 && (
            <div className="mt-3 rounded-xl border border-amber/40 bg-amber-soft px-3 py-2">
              <p className="text-[8.5px] font-black uppercase tracking-[0.16em] text-[#7a5208]">Catatan</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[9.5px] font-semibold leading-snug text-[#7a5208]">
                {doc.notes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            </div>
          )}

          {/* blok tanda tangan */}
          <div className="mt-6 flex flex-wrap items-end justify-between gap-6 text-[10px] text-night">
            <div className="text-center">
              <p className="font-semibold">Mengetahui,</p>
              <p className="font-semibold">Kepala SMK Negeri 2 Majalengka</p>
              <div className="h-14" />
              <p className="font-black underline underline-offset-2">{settings.kepsek}</p>
              <p className="font-mono text-[8px] text-ink-soft">NIP. 196805051993031005</p>
            </div>
            <div className="text-center">
              <p className="font-semibold">Mengetahui,</p>
              <p className="font-semibold">Ketua Bengkel DKV</p>
              <div className="h-14" />
              <p className="font-black underline underline-offset-2">{settings.kabeng}</p>
              <p className="font-mono text-[8px] text-ink-soft">NIP. 198505172010012008</p>
            </div>
            <div className="text-center">
              <p className="font-semibold">Dibuat oleh,</p>
              <p className="font-semibold">Toolman Bengkel</p>
              <div className="h-14" />
              <p className="font-black underline underline-offset-2">{settings.toolman}</p>
              <p className="font-mono text-[8px] text-ink-soft">NIP. 198812302014021003</p>
            </div>
          </div>

          {footerNote && <div className="doc-no-print mt-4 border-t border-line pt-3 text-[9.5px] font-semibold text-ink-soft">{footerNote}</div>}
        </div>
      </div>
    </div>,
    document.body
  );
}
