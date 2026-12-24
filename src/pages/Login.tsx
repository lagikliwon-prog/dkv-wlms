import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { useStore } from "../lib/store";
import LogoMark from "../components/Logo";
import { inputCls } from "../components/ui";
import { fetchAuthSettings, getSupabase, supabaseConfigured } from "../lib/remote";

const LOCK_KEY = "dkvwlms.loginlock.v1";
const MAX_FAILS = 5;
const LOCK_MS = 60_000;

function readLock(): { fails: number; until: number } {
  try {
    return JSON.parse(localStorage.getItem(LOCK_KEY) || '{"fails":0,"until":0}');
  } catch {
    return { fails: 0, until: 0 };
  }
}

export default function Login() {
  const { login, navigate, register } = useStore();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nama, setNama] = useState("");
  const [pw2, setPw2] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [lock, setLock] = useState(readLock);
  const [remain, setRemain] = useState(() =>
    Math.max(0, Math.ceil((readLock().until - Date.now()) / 1000)),
  );
  const [googleOn, setGoogleOn] = useState<boolean | null>(null);

  /* Cek apakah provider Google aktif + tangkap pesan error balik dari OAuth */
  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search);
      const hashRaw = window.location.hash.startsWith("#") ? window.location.hash.slice(1) : "";
      const h = new URLSearchParams(hashRaw);
      const oauthErr =
        q.get("error_description") || q.get("error") || h.get("error_description") || h.get("error");
      if (oauthErr) {
        setError(
          (q.get("error") || h.get("error")) === "access_denied"
            ? "Login Google dibatalkan."
            : "Login Google belum dapat digunakan. Silakan masuk atau daftar dengan email & kata sandi.",
        );
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    } catch {
      /* abaikan parameter yang tidak valid */
    }
    let alive = true;
    if (supabaseConfigured) {
      void fetchAuthSettings().then((s) => {
        if (alive && s?.external && typeof s.external.google === "boolean") {
          setGoogleOn(s.external.google);
        }
      });
    }
    return () => {
      alive = false;
    };
  }, []);

  /* penguncian percobaan gagal — lapisan keamanan login */
  useEffect(() => {
    if (lock.until === 0) {
      /* belum terkunci — hitungan gagal menumpuk, jangan direset */
      setRemain(0);
      return;
    }
    if (lock.until <= Date.now()) {
      /* masa kunci habis — bersihkan */
      const cleared = { fails: 0, until: 0 };
      try {
        localStorage.setItem(LOCK_KEY, JSON.stringify(cleared));
      } catch {
        /* abaikan */
      }
      setLock(cleared);
      setRemain(0);
      return;
    }
    setRemain(Math.max(1, Math.ceil((lock.until - Date.now()) / 1000)));
    const t = window.setInterval(() => {
      const left = lock.until - Date.now();
      if (left <= 0) {
        window.clearInterval(t);
        const cleared = { fails: 0, until: 0 };
        try {
          localStorage.setItem(LOCK_KEY, JSON.stringify(cleared));
        } catch {
          /* abaikan */
        }
        setLock(cleared);
        setRemain(0);
      } else {
        setRemain(Math.ceil(left / 1000));
      }
    }, 500);
    return () => window.clearInterval(t);
  }, [lock]);

  const locked = remain > 0;

  const registerFailure = (msg: string) => {
    const prev = readLock();
    const fails = prev.fails + 1;
    const next = fails >= MAX_FAILS ? { fails: 0, until: Date.now() + LOCK_MS } : { fails, until: 0 };
    try {
      localStorage.setItem(LOCK_KEY, JSON.stringify(next));
    } catch {
      /* abaikan */
    }
    setLock(next);
    setError(
      next.until
        ? `Terlalu banyak percobaan gagal. Login dikunci ${LOCK_MS / 1000} detik — coba lagi nanti.`
        : msg,
    );
    setShaking(true);
    window.setTimeout(() => setShaking(false), 500);
  };

  const doRegister = () => {
    setError(null);
    setNotice(null);
    if (nama.trim().length < 2) {
      setError("Nama lengkap wajib diisi.");
      return;
    }
    if (password.length < 6) {
      setError("Kata sandi minimal 6 karakter.");
      return;
    }
    if (password !== pw2) {
      setError("Ulangi kata sandi tidak sama.");
      return;
    }
    setLoading(true);
    void register(nama, email, password).then((res) => {
      setLoading(false);
      if (res.ok) {
        setNotice(res.message);
        setMode("login");
        setNama("");
        setPassword("");
        setPw2("");
        setEmail("");
      } else {
        setError(res.message);
      }
    });
  };

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (locked) {
      setError(`Login dikunci. Tunggu ${remain} detik lagi.`);
      return;
    }
    if (mode === "register") {
      doRegister();
      return;
    }
    setError(null);
    setNotice(null);
    setLoading(true);
    // sedikit delay agar terasa seperti autentikasi nyata
    window.setTimeout(() => {
      void (async () => {
        const res = await login(email, password);
        setLoading(false);
        if (res.ok) {
          try {
            localStorage.setItem(LOCK_KEY, '{"fails":0,"until":0}');
          } catch {
            /* abaikan */
          }
          setLock({ fails: 0, until: 0 });
        } else {
          registerFailure(res.message);
        }
      })();
    }, 550);
  };

  const googleLogin = () => {
    const sb = getSupabase();
    if (!sb) return;
    if (googleOn === false) {
      setError(
        "Login Google belum aktif di server. Silakan daftar/masuk dengan email & kata sandi (tombol Buat Akun).",
      );
      return;
    }
    setLoading(true);
    /* BASE_URL = '/' di preview, '/dkv-wlms/' di GitHub Pages project site */
    const redirectTo = window.location.origin + import.meta.env.BASE_URL;
    void sb.auth
      .signInWithOAuth({ provider: "google", options: { redirectTo } })
      .then(({ error }) => {
        if (error) {
          setLoading(false);
          setError("Login Google gagal dimulai. Pastikan provider Google sudah aktif di Supabase.");
        }
        // bila berhasil, browser akan diarahkan kembali ke aplikasi
      });
  };

  return (
    <div className="flex min-h-screen bg-night">
      {/* ============ PANEL KIRI — HERO ============ */}
      <section className="relative hidden min-h-screen w-[54%] overflow-hidden lg:flex lg:flex-col" aria-hidden>
        <img
          src="images/dkv-hero.jpg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          onError={(e) => ((e.target as HTMLImageElement).style.opacity = "0")}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-night/95 via-night/55 to-night/10" />
        <div className="absolute inset-0 bg-gradient-to-t from-night via-night/30 to-transparent" />
        <div className="dot-grid absolute inset-0" />

        {/* logo pojok kiri atas */}
        <div className="relative flex items-center gap-3 px-10 pt-8">
          <LogoMark size={44} dark />
          <div>
            <p className="font-display text-xl font-black leading-none tracking-tight text-cream">
              DKV<span className="text-flame">-</span>WLMS
            </p>
            <p className="mt-1 text-[8px] font-bold uppercase tracking-[0.3em] text-cream/55">SMK Negeri 2 Majalengka</p>
          </div>
        </div>

        {/* headline bawah */}
        <div className="relative mt-auto max-w-xl px-10 pb-10">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-amber/30 bg-amber/10 px-3.5 py-1.5 backdrop-blur-sm">
            <Sparkles size={12} className="text-amber" />
            <span className="text-[9px] font-extrabold uppercase tracking-[0.22em] text-amber">
              Kompetensi Keahlian Desain Komunikasi Visual
            </span>
          </div>

          <h1 className="font-display text-[44px] font-black leading-[1.04] tracking-tight text-cream xl:text-[54px]">
            Satu sistem untuk seluruh{" "}
            <span className="relative inline-block text-flame">
              bengkel
              <svg className="absolute -bottom-1.5 left-0 w-full" viewBox="0 0 200 12" fill="none" aria-hidden>
                <path d="M2 8c60-5 130-5 196 0" stroke="#e9a03b" strokeWidth="4" strokeLinecap="round" opacity="0.9" />
              </svg>
            </span>{" "}
            &amp; laboratorium DKV.
          </h1>
          <p className="mt-4 max-w-md text-[12.5px] font-medium leading-relaxed text-cream/80">
            Kelola fasilitas B1–B5, studio foto, podcast, percetakan, dan gudang — inventaris ber-QR Code,
            peminjaman alat, kegiatan praktik, dan laporan operasional Ketua Bengkel — dalam satu tempat.
          </p>

          {/* fasilitas chips */}
          <div className="mt-5 flex flex-wrap gap-1.5">
            {["B1", "B2", "B3", "B4", "B5", "Studio Foto", "Podcast", "Percetakan", "Gudang", "Ruang Guru"].map((f) => (
              <span key={f} className="rounded-lg border border-white/12 bg-white/6 px-2.5 py-1 text-[9.5px] font-bold text-cream/85 backdrop-blur-sm">
                {f}
              </span>
            ))}
          </div>

          {/* statistik */}
          <div className="mt-6 flex items-center divide-x divide-white/12 border-t border-white/10 pt-5">
            {[
              { n: "10", l: "Fasilitas & Studio" },
              { n: "142+", l: "Aset Terdata & Ber-QR" },
              { n: "6", l: "Peran Akses (RBAC)" },
            ].map((s) => (
              <div key={s.l} className="pr-6 pl-6 first:pl-0 last:pr-0">
                <p className="font-display text-2xl font-black text-cream">{s.n}</p>
                <p className="mt-0.5 max-w-[90px] text-[8.5px] font-bold uppercase leading-tight tracking-[0.12em] text-cream/50">{s.l}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ PANEL KANAN — FORM ============ */}
      <section className="paper-dots relative flex min-h-screen w-full flex-col items-center justify-center overflow-y-auto bg-paper px-5 py-8 lg:w-[46%] lg:px-10">
        {/* logo mobile */}
        <div className="mb-6 flex items-center gap-2.5 lg:hidden">
          <LogoMark size={38} dark={false} />
          <p className="font-display text-lg font-black tracking-tight text-ink">
            DKV<span className="text-flame">-</span>WLMS
          </p>
        </div>

        <div className={`w-full max-w-md ${shaking ? "animate-[shake_0.45s_ease]" : ""}`}>
          {/* kartu judul */}
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-night text-amber shadow-card">
              <GraduationCap size={24} strokeWidth={1.8} />
            </span>
            <div>
              <p className="text-[9px] font-black uppercase tracking-[0.28em] text-flame-deep">Sistem Manajemen</p>
              <h2 className="font-display text-[22px] font-black leading-tight tracking-tight text-ink">Bengkel &amp; Laboratorium DKV</h2>
            </div>
          </div>
          <p className="mt-3 text-[11px] font-medium leading-relaxed text-ink-soft">
            {mode === "login" ? (
              <>
                Masuk dengan akun dinas <span className="font-bold text-ink">@smkn2mjl.sch.id</span> untuk mengakses inventaris, peminjaman, dan laporan.
              </>
            ) : (
              <>
                Buat akun baru dengan email Anda — akun akan <span className="font-bold text-ink">aktif setelah disetujui Super Admin</span>.
              </>
            )}
          </p>

          {/* ===== form ===== */}
          <form onSubmit={submit} className="mt-5 rounded-3xl border border-line bg-panel p-5 shadow-card sm:p-6">
            {mode === "register" && (
              <div className="relative">
                <User size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-soft" />
                <input
                  type="text"
                  required
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  placeholder="Nama lengkap"
                  aria-label="Nama lengkap"
                  autoComplete="name"
                  className={`${inputCls} h-12 rounded-2xl pl-11 text-[13px]`}
                />
              </div>
            )}
            <div className="relative">
              <Mail size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-soft" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@smkn2mjl.sch.id"
                aria-label="Email dinas"
                autoComplete="username"
                className={`${inputCls} h-12 rounded-2xl pl-11 text-[13px]`}
              />
            </div>
            <div className="relative mt-3">
              <Lock size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-soft" />
              <input
                type={showPw ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                aria-label="Kata sandi"
                  autoComplete={mode === "register" ? "new-password" : "current-password"}
                className={`${inputCls} h-12 rounded-2xl pl-11 pr-12 text-[13px]`}
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-ink-soft transition hover:bg-paper hover:text-ink"
              >
                {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>

            {mode === "register" && (
              <div className="relative mt-3">
                <Lock size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-soft" />
                <input
                  type={showPw ? "text" : "password"}
                  required
                  value={pw2}
                  onChange={(e) => setPw2(e.target.value)}
                  placeholder="Ulangi kata sandi"
                  aria-label="Ulangi kata sandi"
                  autoComplete="new-password"
                  className={`${inputCls} h-12 rounded-2xl pl-11 pr-12 text-[13px]`}
                />
              </div>
            )}

            {notice && (
              <p role="status" className="mt-3 flex items-center gap-2 rounded-xl border border-teal/35 bg-teal-soft px-3 py-2 text-[11px] font-bold text-teal">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-teal" /> {notice}
              </p>
            )}

            {error && (
              <p role="alert" className="mt-3 flex items-center gap-2 rounded-xl border border-[#e5b4ad] bg-[#fbe4e1] px-3 py-2 text-[11px] font-bold text-[#b3382a]">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#b3382a]" /> {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || locked}
              className="group mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-flame to-flame-deep text-[13px] font-extrabold uppercase tracking-[0.14em] text-white shadow-[0_12px_28px_-10px_rgb(228_87_46/0.75)] transition hover:brightness-105 active:scale-[0.99] disabled:opacity-70"
            >
              {loading ? (
                <>
                  <Loader2 size={17} className="animate-spin" /> Memverifikasi…
                </>
              ) : locked ? (
                <>
                  <Lock size={16} /> Terkunci · {remain}s
                </>
              ) : mode === "register" ? (
                <>
                  Daftar Sekarang
                  <ArrowRight size={17} className="transition-transform duration-200 group-hover:translate-x-1" />
                </>
              ) : (
                <>
                  Masuk ke Sistem
                  <ArrowRight size={17} className="transition-transform duration-200 group-hover:translate-x-1" />
                </>
              )}
            </button>

            {supabaseConfigured && googleOn !== false && (
              <>
                <div className="my-3 flex items-center gap-3 text-[9px] font-black uppercase tracking-[0.2em] text-ink-soft">
                  <span className="h-px flex-1 bg-line" /> atau <span className="h-px flex-1 bg-line" />
                </div>
                <button
                  type="button"
                  onClick={googleLogin}
                  disabled={loading || locked}
                  className="flex h-12 w-full items-center justify-center gap-2.5 rounded-2xl border border-line bg-white text-[12.5px] font-extrabold text-ink transition hover:bg-paper disabled:opacity-60"
                >
                  <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden>
                    <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.2 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z" />
                    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.2 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
                    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
                    <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4 5.5l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
                  </svg>
                  Lanjutkan dengan Google
                </button>
              </>
            )}

            <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-ink-soft">
              {mode === "login" ? (
                <>
                  Belum punya akun?
                  <button
                    type="button"
                    onClick={() => {
                      setMode("register");
                      setError(null);
                      setNotice(null);
                    }}
                    className="font-extrabold text-flame-deep underline-offset-2 hover:underline"
                  >
                    Buat Akun
                  </button>
                </>
              ) : (
                <>
                  Sudah punya akun?
                  <button
                    type="button"
                    onClick={() => {
                      setMode("login");
                      setError(null);
                      setNotice(null);
                    }}
                    className="font-extrabold text-flame-deep underline-offset-2 hover:underline"
                  >
                    Masuk di sini
                  </button>
                </>
              )}
            </div>

            <div className="mt-3 flex items-center justify-center gap-2 text-[9px] font-semibold text-ink-soft">
              <ShieldCheck size={12} className="text-teal" /> RBAC 6 peran · akun baru aktif setelah <b>disetujui Super Admin</b>
            </div>
          </form>

          {/* kembali ke halaman depan */}
          <button
            type="button"
            onClick={() => navigate("home")}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl border border-line bg-panel px-4 py-3 text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-ink-soft transition hover:text-ink"
          >
            <ArrowLeft size={14} /> Kembali ke Halaman Depan
          </button>

          <p className="mt-5 flex items-center justify-center gap-1.5 text-center text-[8.5px] font-semibold text-ink-soft/75">
            <Building2 size={11} /> © 2026 SMK Negeri 2 Majalengka — DKV-WLMS v2.4 · Dikembangkan untuk operasional bengkel DKV
          </p>
        </div>
      </section>

      {/* keyframes shake (sekali, lokal) */}
      <style>{`@keyframes shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-10px)}40%{transform:translateX(9px)}60%{transform:translateX(-6px)}80%{transform:translateX(4px)}}`}</style>
    </div>
  );
}
