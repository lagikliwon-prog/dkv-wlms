import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, Download, Upload } from "lucide-react";
import { Badge, Field, Modal } from "./ui";
import { exportCSV, jsonToTable, parseCSV, readFileText, tableToRecords, type CSVRecord, type CSVTable } from "../lib/io";
import type { ImportMode } from "../types";

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  /** header + contoh baris untuk mengunduh template CSV */
  template: { filename: string; headers: string[]; sample: string[] };
  /** format file yang diterima, tampil sebagai petunjuk */
  hint?: string;
  onImport: (records: CSVRecord[], mode: ImportMode) => void;
}

const MODES: { id: ImportMode; label: string; desc: string; danger?: boolean }[] = [
  { id: "merge", label: "Gabung & perbarui", desc: "Baris baru ditambahkan; baris yang cocok (berdasarkan kunci) diperbarui." },
  { id: "replace", label: "Ganti semua data", desc: "Seluruh data lama dihapus lalu diganti isi file.", danger: true },
];

export default function ImportModal({ open, onClose, title, subtitle, template, hint, onImport }: Props) {
  const [table, setTable] = useState<CSVTable | null>(null);
  const [fileName, setFileName] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [mode, setMode] = useState<ImportMode>("merge");
  const [drag, setDrag] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTable(null);
      setFileName("");
      setErr(null);
      setMode("merge");
      setDrag(false);
    }
  }, [open]);

  const handleFile = async (file: File | undefined | null) => {
    if (!file) return;
    setErr(null);
    try {
      const text = await readFileText(file);
      const isJSON = /\.json$/i.test(file.name) || /^\s*[\[{]/.test(text);
      const t = isJSON ? jsonToTable(text) : parseCSV(text);
      if (t.headers.length === 0 || t.rows.length === 0) throw new Error("File tidak berisi baris data.");
      setTable(t);
      setFileName(file.name);
    } catch (e) {
      setTable(null);
      setFileName(file.name);
      setErr(e instanceof Error ? e.message : "Format file tidak dikenali. Pakai CSV atau JSON.");
    }
  };

  const records = table ? tableToRecords(table) : [];
  const previewHeaders = table ? table.headers.slice(0, 8) : [];
  const previewRows = table ? table.rows.slice(0, 4) : [];

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={title}
      subtitle={subtitle}
      footer={
        <>
          <button onClick={() => exportCSV(template.filename, template.headers, [template.sample])} className="mr-auto flex items-center gap-1.5 rounded-xl border border-line px-4 py-2 text-[10.5px] font-extrabold uppercase tracking-wider text-ink-soft transition hover:border-teal hover:text-teal">
            <Download size={13} /> Template CSV
          </button>
          <button onClick={onClose} className="rounded-xl border border-line px-4 py-2 text-[10.5px] font-extrabold uppercase tracking-wider text-ink-soft transition hover:text-ink">
            Batal
          </button>
          <button
            disabled={!table || records.length === 0}
            onClick={() => onImport(records, mode)}
            className="rounded-xl bg-flame px-5 py-2 text-[10.5px] font-extrabold uppercase tracking-wider text-white transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-45"
          >
            Impor {records.length > 0 ? `${records.length} Baris` : ""}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {/* dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            void handleFile(e.dataTransfer.files?.[0]);
          }}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === "Enter" && inputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-7 text-center transition ${
            drag ? "border-flame bg-flame-soft" : table ? "border-teal/50 bg-teal-soft/40" : "border-line-strong bg-card hover:border-flame/60 hover:bg-flame-soft/30"
          }`}
        >
          <span className={`rounded-2xl p-2.5 ${table ? "bg-teal-soft text-teal" : "bg-paper text-ink-soft"}`}>
            {table ? <Check size={20} strokeWidth={2.4} /> : <Upload size={20} strokeWidth={2.2} />}
          </span>
          <p className="text-[12px] font-extrabold text-ink">
            {fileName ? fileName : "Klik atau seret file ke sini"}
          </p>
          <p className="max-w-sm text-[10px] font-semibold leading-snug text-ink-soft">
            {table
              ? `${table.rows.length} baris terbaca · ${table.headers.length} kolom terdeteksi.`
              : (hint ?? "Format: .csv (Excel/Google Sheets) atau .json — ekspor dulu dari halaman ini sebagai acuan.")}
          </p>
          <input
            ref={inputRef}
            type="file"
            accept=".csv,.json,.txt,text/csv,application/json"
            className="hidden"
            onChange={(e) => {
              void handleFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>

        {err && (
          <div role="alert" className="flex items-start gap-2 rounded-2xl border border-[#b3382a]/25 bg-[#fbe4e1] px-4 py-3 text-[10.5px] font-semibold leading-snug text-[#b3382a]">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
            <span>{err}</span>
          </div>
        )}

        {/* mode impor */}
        <div>
          <span className="mb-1.5 block text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-ink-soft">Mode Impor</span>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`rounded-2xl border p-3 text-left transition ${
                  mode === m.id
                    ? m.danger
                      ? "border-[#b3382a] bg-[#fbe4e1]"
                      : "border-flame bg-flame-soft"
                    : "border-line bg-card hover:border-line-strong"
                }`}
              >
                <span className={`block text-[11px] font-extrabold ${mode === m.id && m.danger ? "text-[#b3382a]" : "text-ink"}`}>{m.label}</span>
                <span className="mt-0.5 block text-[9.5px] font-semibold leading-snug text-ink-soft">{m.desc}</span>
              </button>
            ))}
          </div>
        </div>

        {/* pratinjau */}
        {table && (
          <div className="overflow-hidden rounded-2xl border border-line bg-card">
            <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
              <p className="text-[10px] font-black uppercase tracking-[0.16em] text-ink-soft">Pratinjau Data</p>
              <Badge tone="green">{records.length} baris</Badge>
              <span className="ml-auto font-mono text-[8.5px] font-semibold text-ink-soft">{fileName}</span>
            </div>
            <div className="scrollbar-thin overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-[10px]">
                <thead>
                  <tr className="border-b border-line bg-paper">
                    {previewHeaders.map((h) => (
                      <th key={h} className="whitespace-nowrap px-3 py-2 text-[8.5px] font-black uppercase tracking-wider text-ink-soft">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/70">
                  {previewRows.map((r, i) => (
                    <tr key={i}>
                      {previewHeaders.map((_h, j) => (
                        <td key={j} className="max-w-[190px] truncate px-3 py-2 font-medium text-ink" title={r[j]}>
                          {r[j]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {table.rows.length > 4 && (
              <p className="border-t border-line px-4 py-2 text-[9.5px] font-semibold text-ink-soft">
                +{table.rows.length - 4} baris lainnya akan ikut diimpor.
              </p>
            )}
          </div>
        )}

        {/* petunjuk kolom */}
        <Field label="Kolom yang dibutuhkan (urutan bebas — nama kolom dicocokkan tanpa memedulikan huruf besar/kecil)">
          <div className="flex flex-wrap gap-1.5">
            {template.headers.map((h) => (
              <span key={h} className={`rounded-lg border px-2 py-1 font-mono text-[9px] font-bold ${h.includes("*") ? "border-flame/40 bg-flame-soft text-flame-deep" : "border-line bg-panel text-ink-soft"}`}>
                {h}
              </span>
            ))}
          </div>
        </Field>
      </div>
    </Modal>
  );
}
