import { useEffect, type ReactNode } from "react";
import { CheckCircle2, Info, X, XCircle } from "lucide-react";
import { avatarHue, initials } from "../lib/utils";
import { useStore } from "../lib/store";

/* ============ Modal ============ */
export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-night/60 backdrop-blur-[3px]" onClick={onClose} />
      <div
        className={`anim-modal relative flex max-h-[94vh] w-full flex-col overflow-hidden rounded-t-3xl border border-line bg-panel shadow-pop sm:rounded-3xl ${
          wide ? "max-w-3xl" : "max-w-lg"
        }`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line bg-card px-6 py-4">
          <div>
            <h3 className="font-display text-lg font-semibold tracking-tight text-ink">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-ink-soft">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup"
            className="rounded-xl border border-line bg-panel p-2 text-ink-soft transition hover:border-line-strong hover:text-ink"
          >
            <X size={16} strokeWidth={2.2} />
          </button>
        </div>
        <div className="scrollbar-thin overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-card px-6 py-3.5">{footer}</div>}
      </div>
    </div>
  );
}

/* ============ Badge ============ */
const badgeTones: Record<string, string> = {
  green: "bg-teal-soft text-teal border-teal/20",
  red: "bg-[#fbe4e1] text-[#b3382a] border-[#b3382a]/20",
  amber: "bg-amber-soft text-[#9a6a10] border-amber/30",
  blue: "bg-[#e3ecfa] text-[#2a4d8f] border-[#2a4d8f]/20",
  slate: "bg-[#eceade] text-ink-soft border-line",
  flame: "bg-flame-soft text-flame-deep border-flame/25",
  purple: "bg-[#efe6fb] text-[#6b3fa0] border-[#6b3fa0]/20",
};
export function Badge({ tone = "slate", children, dot }: { tone?: keyof typeof badgeTones; children: ReactNode; dot?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold tracking-wide ${badgeTones[tone]}`}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

/* ============ Avatar inisial ============ */
export function Avatar({ name, size = 36, className = "" }: { name: string; size?: number; className?: string }) {
  const hue = avatarHue(name);
  return (
    <span
      className={`inline-flex shrink-0 select-none items-center justify-center rounded-full font-sans font-extrabold text-white shadow-inner ${className}`}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        background: `linear-gradient(140deg, hsl(${hue} 42% 44%), hsl(${hue} 44% 28%))`,
        letterSpacing: "0.04em",
      }}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

/* ============ Input primitives ============ */
export const inputCls =
  "w-full rounded-xl border border-line bg-card px-3 py-2 text-[13px] text-ink placeholder:text-ink-soft/60 outline-none transition focus:border-flame focus:bg-panel focus:ring-2 focus:ring-flame/20";

export function Field({ label, required, children, hint }: { label: string; required?: boolean; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-ink-soft">
        {label}
        {required && <span className="ml-0.5 text-flame">*</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-[10.5px] text-ink-soft">{hint}</span>}
    </label>
  );
}

/* ============ Stat card ============ */
export function StatCard({
  label,
  value,
  sub,
  icon,
  tone = "flame",
  onClick,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: ReactNode;
  tone?: "flame" | "teal" | "amber" | "night";
  onClick?: () => void;
}) {
  const tones = {
    flame: "from-flame/15 to-flame/5 text-flame-deep",
    teal: "from-teal/15 to-teal/5 text-teal",
    amber: "from-amber/20 to-amber/5 text-[#9a6a10]",
    night: "from-night/12 to-night/5 text-night",
  };
  const clickable = onClick ? "cursor-pointer hover:-translate-y-0.5 hover:shadow-pop" : "";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={`group relative overflow-hidden rounded-2xl border border-line bg-panel p-4 text-left shadow-card transition-all duration-200 ${clickable} ${!onClick ? "cursor-default" : ""}`}
    >
      <div className={`pointer-events-none absolute -right-5 -top-5 h-24 w-24 rounded-full bg-gradient-to-br ${tones[tone]} blur-[2px] opacity-80 transition-transform duration-300 group-hover:scale-110`} />
      <div className="relative flex items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-ink-soft">{label}</p>
          <p className="mt-1.5 font-display text-[26px] font-bold leading-none tracking-tight text-ink">{value}</p>
          {sub && <p className="mt-1.5 text-[10.5px] font-semibold text-ink-soft">{sub}</p>}
        </div>
        <div className={`rounded-2xl border border-line bg-gradient-to-br p-2.5 ${tones[tone]}`}>{icon}</div>
      </div>
    </button>
  );
}

/* ============ Empty state ============ */
export function EmptyState({ icon, title, hint }: { icon: ReactNode; title: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line-strong bg-card px-6 py-10 text-center">
      <div className="rounded-2xl bg-paper p-3 text-ink-soft">{icon}</div>
      <p className="text-sm font-bold text-ink">{title}</p>
      {hint && <p className="max-w-xs text-[11px] text-ink-soft">{hint}</p>}
    </div>
  );
}

/* ============ Toast viewport ============ */
const toastIcon = {
  success: <CheckCircle2 size={17} className="text-teal" strokeWidth={2.2} />,
  error: <XCircle size={17} className="text-[#b3382a]" strokeWidth={2.2} />,
  info: <Info size={17} className="text-[#2a4d8f]" strokeWidth={2.2} />,
};
export function ToastViewport() {
  const { toasts, dismissToast } = useStore();
  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-50 flex w-[min(92vw,360px)] flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="anim-toast pointer-events-auto flex items-start gap-2.5 rounded-2xl border border-line bg-panel/95 p-3 pr-2 shadow-pop backdrop-blur"
          role="status"
        >
          <span className="mt-0.5 shrink-0">{toastIcon[t.kind]}</span>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-bold leading-snug text-ink">{t.title}</p>
            {t.detail && <p className="mt-0.5 text-[10.5px] leading-snug text-ink-soft">{t.detail}</p>}
          </div>
          <button onClick={() => dismissToast(t.id)} className="rounded-lg p-1 text-ink-soft transition hover:bg-paper hover:text-ink" aria-label="Tutup notifikasi">
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}

/* ============ Pagination sederhana ============ */
export function Pager({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (p: number) => void }) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-2.5">
      <p className="text-[10.5px] font-semibold text-ink-soft">
        Halaman <span className="text-ink">{page}</span> dari {totalPages}
      </p>
      <div className="flex items-center gap-1.5">
        {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
          <button
            key={p}
            onClick={() => onChange(p)}
            className={`h-7 w-7 rounded-lg text-[11px] font-bold transition ${
              p === page ? "bg-night text-cream shadow" : "text-ink-soft hover:bg-paper hover:text-ink"
            }`}
          >
            {p}
          </button>
        ))}
      </div>
    </div>
  );
}
