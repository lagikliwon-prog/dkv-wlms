/* ---------- Utilitas format & tanggal ---------- */

export function fmtIDR(n: number): string {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);
}
export function fmtIDRShort(n: number): string {
  if (n >= 1_000_000_000) return `Rp ${(n / 1_000_000_000).toFixed(2)} M`;
  if (n >= 1_000_000) return `Rp ${(n / 1_000_000).toFixed(1)} jt`;
  if (n >= 1_000) return `Rp ${(n / 1_000).toFixed(0)} rb`;
  return fmtIDR(n);
}
export function fmtNum(n: number): string {
  return new Intl.NumberFormat("id-ID").format(n);
}

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const BULAN_PENUH = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

export function parseD(iso: string): Date {
  // dukung "2026-12-23" maupun "2026-12-23T07:30:00"
  return new Date(iso.length === 10 ? iso + "T00:00:00" : iso);
}
export function todayStr(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function fmtDate(iso: string): string {
  const d = parseD(iso);
  return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
}
export function fmtDateFull(iso: string): string {
  const d = parseD(iso);
  return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN_PENUH[d.getMonth()]} ${d.getFullYear()}`;
}
export function fmtTime(iso: string): string {
  const d = parseD(iso);
  return `${String(d.getHours()).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")}`;
}
export function timeAgo(iso: string): string {
  const diff = Date.now() - parseD(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "baru saja";
  if (m < 60) return `${m} mnt lalu`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} jam lalu`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d} hari lalu`;
  return fmtDate(iso);
}
export function daysLate(iso: string): number {
  const diff = parseD(todayStr()).getTime() - parseD(iso).getTime();
  return Math.max(0, Math.floor(diff / 86400000));
}
export function isOverdue(dueDate: string): boolean {
  return dueDate < todayStr();
}

/* warna avatar deterministik dari nama */
export function avatarHue(name: string): number {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360;
  return h;
}
export function initials(name: string): string {
  const clean = name.split(",")[0].trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  const pick = parts.length >= 2 ? [parts[0][0], parts[1][0]] : [clean.slice(0, 2)];
  return pick.join("").toUpperCase();
}

/* status efektif peminjaman (otomatis terlambat bila lewat tenggat) */
export function effectiveLoanStatus(l: { status: string; dueDate: string }): "menunggu" | "dipinjam" | "terlambat" | "dikembalikan" | "ditolak" {
  if (l.status === "dipinjam" && isOverdue(l.dueDate)) return "terlambat";
  return l.status as never;
}

/** Kompres gambar menjadi dataURL JPEG (maks sisi terpanjang maxDim px) — untuk foto aset. */
export function compressImageToDataURL(file: File, maxDim = 960, quality = 0.75): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("canvas tidak tersedia"));
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("gambar tidak terbaca"));
    };
    img.src = url;
  });
}
