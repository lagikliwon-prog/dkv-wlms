/* ---------- Utilitas ekspor / impor data (CSV · JSON) ----------
   - CSV selalu memakai BOM UTF-8 + pemisah ";" agar Excel (locale ID) membuka dengan benar.
   - Parser CSV menangani kutip ganda, baris baru di dalam sel, dan deteksi pemisah otomatis. */

export type CSVTable = { headers: string[]; rows: string[][] };
export type CSVRecord = Record<string, string>;

/* ============ deteksi pemisah kolom ============ */
function detectDelim(text: string): string {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  let inQuote = false;
  let semi = 0;
  let comma = 0;
  let tab = 0;
  for (let i = 0; i < firstLine.length; i++) {
    const c = firstLine[i];
    if (c === '"') {
      inQuote = !inQuote;
      continue;
    }
    if (inQuote) continue;
    if (c === ";") semi++;
    else if (c === ",") comma++;
    else if (c === "\t") tab++;
  }
  if (tab > semi && tab > comma) return "\t";
  return semi >= comma ? ";" : ",";
}

/* ============ parser CSV/TSV ============ */
export function parseCSV(raw: string, delim?: string): CSVTable {
  let text = raw;
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const d = delim ?? detectDelim(text);

  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuote = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuote) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuote = false;
      } else field += c;
    } else if (c === '"') {
      inQuote = true;
    } else if (c === d) {
      row.push(field);
      field = "";
    } else if (c === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (c !== "\r") {
      field += c;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  const headers = (rows.shift() ?? []).map((h) => h.trim());
  const body = rows.filter((r) => r.some((cell) => cell.trim() !== ""));
  return { headers, rows: body };
}

/* ============ serialisasi CSV ============ */
export function toCSV(headers: string[], rows: (string | number)[][]): string {
  const esc = (v: string | number) => {
    const s = String(v ?? "");
    return /[;"\n\r]/.test(s) ? `"${s.split('"').join('""')}"` : s;
  };
  const lines = [headers, ...rows].map((r) => r.map(esc).join(";"));
  return "\uFEFF" + lines.join("\r\n");
}

/* ============ unduh file ============ */
export function downloadFile(filename: string, content: string, mime: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function exportCSV(filename: string, headers: string[], rows: (string | number)[][]): void {
  downloadFile(filename, toCSV(headers, rows), "text/csv;charset=utf-8");
}

export function exportJSON(filename: string, data: unknown): void {
  downloadFile(filename, JSON.stringify(data, null, 2), "application/json;charset=utf-8");
}

/* ============ baca file dari pengguna ============ */
export function readFileText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error ?? new Error("Gagal membaca file"));
    reader.readAsText(file);
  });
}

/* ============ JSON → tabel ============ */
export function jsonToTable(text: string): CSVTable {
  const data: unknown = JSON.parse(text);
  let arr: unknown[] | null = null;
  if (Array.isArray(data)) arr = data;
  else if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    if (Array.isArray(obj.rows)) arr = obj.rows;
    else if (Array.isArray(obj.data)) arr = obj.data;
    else if (Array.isArray(obj.items)) arr = obj.items;
    else if (Array.isArray(obj.users)) arr = obj.users;
    else if (Array.isArray(obj.materials)) arr = obj.materials;
  }
  if (!arr) throw new Error("JSON harus berupa array objek atau berisi properti rows/data.");
  if (arr.length === 0) throw new Error("File JSON tidak berisi baris data.");

  const headers: string[] = [];
  for (const entry of arr.slice(0, 100)) {
    if (entry && typeof entry === "object" && !Array.isArray(entry)) {
      for (const k of Object.keys(entry)) if (!headers.includes(k)) headers.push(k);
    }
  }
  if (headers.length === 0) throw new Error("Tidak ditemukan kolom pada file JSON.");

  const rows = arr.map((entry) => {
    const o = (entry ?? {}) as Record<string, unknown>;
    return headers.map((k) => {
      const v = o[k];
      if (v === null || v === undefined) return "";
      if (typeof v === "object") return JSON.stringify(v);
      return String(v);
    });
  });
  return { headers, rows };
}

/* ============ tabel → rekord ============ */
export function tableToRecords(t: CSVTable): CSVRecord[] {
  return t.rows.map((r) => {
    const rec: CSVRecord = {};
    t.headers.forEach((h, i) => {
      rec[h] = (r[i] ?? "").trim();
    });
    return rec;
  });
}

/** Ambil nilai kolom fleksibel: cocokkan nama header tanpa memedulikan huruf besar/kecil. */
export function col(rec: CSVRecord, ...names: string[]): string {
  const keys = Object.keys(rec);
  for (const n of names) {
    const hit = keys.find((k) => k.trim().toLowerCase() === n.trim().toLowerCase());
    if (hit !== undefined) return (rec[hit] ?? "").trim();
  }
  for (const n of names) {
    const hit = keys.find((k) => k.toLowerCase().includes(n.toLowerCase()));
    if (hit !== undefined) return (rec[hit] ?? "").trim();
  }
  return "";
}

/** Angka dari teks: "Rp 14.500.000" / "14.500.000" → 14500000. */
export function num(value: string, fallback = 0): number {
  const cleaned = String(value ?? "").replace(/[^\d-]/g, "");
  if (cleaned === "" || cleaned === "-") return fallback;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : fallback;
}

/** Nama file berstempel tanggal. */
export function stampedFilename(base: string, ext: string): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${base}-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}.${ext}`;
}
