export default function LogoMark({ size = 40, dark = false }: { size?: number; dark?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden>
      <rect width="64" height="64" rx="15" fill={dark ? "#201c18" : "#f4f1e8"} />
      <circle cx="32" cy="32" r="14.5" stroke="#e4572e" strokeWidth="4.6" />
      <circle cx="32" cy="32" r="5.2" fill="#e9a03b" />
      <g stroke={dark ? "#f4f1e8" : "#201c18"} strokeWidth="3.6" strokeLinecap="round">
        <path d="M32 10.5v8.5M47.6 18.4 41.6 24M53.5 32H45M47.6 45.6 41.6 40M32 53.5V45" />
      </g>
    </svg>
  );
}

export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="leading-none">
      <p className="font-display text-[19px] font-black tracking-tight text-cream">
        DKV<span className="text-flame">-</span>WLMS
      </p>
      {!compact && (
        <p className="mt-1 text-[8.5px] font-bold uppercase tracking-[0.22em] text-cream/50">
          Workshop &amp; Lab<br />Management System
        </p>
      )}
    </div>
  );
}
