import { useEffect, useRef, useState } from "react";
import { Camera, ImageUp, RefreshCcw, Trash2, X } from "lucide-react";

/* Kompres gambar dari file → data-URL JPEG (maks sisi terpanjang 720px). */
export function compressImage(file: File, maxDim = 720, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca file"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("File bukan gambar yang valid"));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas tidak tersedia"));
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

interface Props {
  value: string | null;
  onChange: (v: string | null) => void;
  /** teks petunjuk tambahan di bawah kontrol */
  hint?: string;
}

/**
 * Kontrol foto/selfi peminjam:
 * — mode kamera langsung (selfie) dengan pratinjau cermin,
 * — atau unggah foto dari galeri (dikompres otomatis),
 * — tampilan pratinjau + ganti/hapus setelah tersimpan.
 */
export default function SelfieCapture({ value, onChange, hint }: Props) {
  const [mode, setMode] = useState<"idle" | "camera">("idle");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  };

  /* berhenti saat komponen dilepas (modal ditutup) */
  useEffect(() => stopCamera, []);

  /* lepas kembali ke idle tanpa menyimpan foto */
  const cancelCamera = () => {
    stopCamera();
    setMode("idle");
  };

  const startCamera = async () => {
    setError(null);
    setBusy(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("unsupported");
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setMode("camera");
    } catch {
      setError("Kamera tidak dapat diakses (ditolak atau tidak ada perangkat). Gunakan unggah foto sebagai gantinya.");
      setMode("idle");
    } finally {
      setBusy(false);
    }
  };

  /* pasang stream ke elemen video setelah mode kamera aktif */
  useEffect(() => {
    if (mode === "camera" && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => undefined);
    }
  }, [mode]);

  const capture = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) {
      setError("Pratinjau kamera belum siap — coba lagi sebentar.");
      return;
    }
    const scale = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(v.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(v.videoHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    /* cermin agar hasil sama dengan pratinjau */
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    onChange(canvas.toDataURL("image/jpeg", 0.72));
    stopCamera();
    setMode("idle");
    setError(null);
  };

  const onFile = async (file: File | undefined | null) => {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      onChange(await compressImage(file));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memproses gambar");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture="user"
        className="hidden"
        onChange={(e) => {
          void onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {/* ===== belum ada foto ===== */}
      {!value && mode === "idle" && (
        <div className={`flex flex-wrap items-center gap-2 rounded-2xl border border-dashed px-3 py-3 ${error ? "border-[#b3382a]/50 bg-[#fbe4e1]/50" : "border-line-strong bg-card"}`}>
          <button
            type="button"
            onClick={() => void startCamera()}
            disabled={busy}
            className="flex items-center gap-1.5 rounded-xl bg-night px-3.5 py-2 text-[10px] font-extrabold uppercase tracking-wider text-cream transition hover:bg-night-2 disabled:opacity-50"
          >
            <Camera size={14} /> {busy ? "Membuka…" : "Buka Kamera (Selfie)"}
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
            className="flex items-center gap-1.5 rounded-xl border border-line bg-panel px-3.5 py-2 text-[10px] font-extrabold uppercase tracking-wider text-ink transition hover:border-flame hover:text-flame-deep disabled:opacity-50"
          >
            <ImageUp size={14} /> Unggah Foto
          </button>
          <span className="text-[9.5px] font-semibold text-ink-soft">JPG/PNG · otomatis dikompres</span>
        </div>
      )}

      {/* ===== mode kamera ===== */}
      {mode === "camera" && (
        <div className="overflow-hidden rounded-2xl border border-night/30 bg-night p-3">
          <div className="relative mx-auto max-w-sm overflow-hidden rounded-xl bg-black">
            <video ref={videoRef} playsInline muted className="block aspect-[4/3] w-full -scale-x-100 object-cover" />
            <span className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-inset ring-white/20" />
          </div>
          <div className="mt-2.5 flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={capture}
              className="flex items-center gap-1.5 rounded-xl bg-flame px-4 py-2 text-[10.5px] font-extrabold uppercase tracking-wider text-white shadow-[0_8px_20px_-8px_rgb(228_87_46/0.8)] transition hover:brightness-105"
            >
              <Camera size={14} /> Ambil Foto
            </button>
            <button type="button" onClick={cancelCamera} className="flex items-center gap-1.5 rounded-xl border border-white/20 px-3.5 py-2 text-[10px] font-extrabold uppercase tracking-wider text-cream/80 transition hover:text-cream">
              <X size={13} /> Batal
            </button>
          </div>
        </div>
      )}

      {/* ===== foto tersimpan ===== */}
      {value && mode === "idle" && (
        <div className="flex items-center gap-3 rounded-2xl border border-teal/40 bg-teal-soft/50 p-3">
          <img src={value} alt="Pratinjau foto selfi peminjam" className="h-[76px] w-[76px] shrink-0 rounded-xl border border-line object-cover shadow-card" />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-[11px] font-extrabold text-ink">
              <span className="h-1.5 w-1.5 rounded-full bg-teal" /> Foto peminjam tersimpan
            </p>
            <p className="mt-0.5 text-[9.5px] font-semibold leading-snug text-ink-soft">Digunakan Toolman/Ketua untuk memverifikasi identitas saat serah-terima alat.</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <button type="button" onClick={() => void startCamera()} disabled={busy} className="flex items-center gap-1 rounded-lg border border-line bg-panel px-2.5 py-1.5 text-[9px] font-extrabold uppercase tracking-wider text-ink-soft transition hover:border-flame hover:text-flame-deep disabled:opacity-50">
                <RefreshCcw size={11} /> Ambil Ulang
              </button>
              <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className="flex items-center gap-1 rounded-lg border border-line bg-panel px-2.5 py-1.5 text-[9px] font-extrabold uppercase tracking-wider text-ink-soft transition hover:border-flame hover:text-flame-deep disabled:opacity-50">
                <ImageUp size={11} /> Ganti
              </button>
              <button type="button" onClick={() => onChange(null)} className="flex items-center gap-1 rounded-lg border border-line bg-panel px-2.5 py-1.5 text-[9px] font-extrabold uppercase tracking-wider text-ink-soft transition hover:border-[#b3382a] hover:text-[#b3382a]">
                <Trash2 size={11} /> Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {error && <p className="text-[10px] font-semibold leading-snug text-[#b3382a]">{error}</p>}
      {!error && hint && !value && <p className="text-[9.5px] font-semibold text-ink-soft">{hint}</p>}
    </div>
  );
}
