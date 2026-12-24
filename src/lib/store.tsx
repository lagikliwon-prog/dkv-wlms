import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { seedDB } from "../data/seed";
import {
  fetchRemoteState,
  getSupabase,
  pushRemoteState,
  subscribeRemoteState,
  supabaseConfigured,
} from "./remote";
import {
  can,
  type DB,
  type ImportMode,
  type ImportResult,
  type InventoryItem,
  type Loan,
  type Material,
  type Permission,
  type Role,
  type User,
} from "../types";
import { effectiveLoanStatus, todayStr } from "./utils";

/* id unik untuk record baru (aman dipakai bulk saat impor) */
let uidSeq = 0;
function uid(prefix: string): string {
  uidSeq = (uidSeq + 1) % 1_000_000;
  return `${prefix}-${Date.now().toString(36)}${uidSeq.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/* ---------- Toast ---------- */
export interface Toast {
  id: number;
  kind: "success" | "error" | "info";
  title: string;
  detail?: string;
}
let toastId = 0;

export type Route =
  | "dashboard"
  | "fasilitas"
  | "inventaris"
  | "peminjaman"
  | "kegiatan"
  | "bahan"
  | "pemeliharaan"
  | "laporan"
  | "pengguna"
  | "dokumen"
  | "panduan"
  | "home"
  | "login";

export interface Store {
  db: DB;
  user: User | null;
  route: Route;
  navigate: (r: Route) => void;
  globalQuery: string;
  setGlobalQuery: (q: string) => void;
  toasts: Toast[];
  toast: (kind: Toast["kind"], title: string, detail?: string) => void;
  dismissToast: (id: number) => void;
  can: (p: Permission) => boolean;
  login: (email: string, password: string) => Promise<{ ok: boolean; message: string }>;
  /** pendaftaran mandiri — baris pengguna dibuat "menunggu" sampai disetujui Super Admin */
  register: (name: string, email: string, password: string) => Promise<{ ok: boolean; message: string }>;
  logout: () => void;
  /* inventaris */
  addItem: (item: Omit<DB["items"][number], "id">) => void;
  updateItem: (id: string, patch: Partial<DB["items"][number]>) => void;
  deleteItem: (id: string) => void;
  /* peminjaman */
  createLoan: (input: { itemId: string; qty: number; dueDate: string; purpose: string; borrowerId?: string; photo?: string }) => void;
  approveLoan: (id: string) => void;
  rejectLoan: (id: string) => void;
  returnLoan: (id: string) => void;
  /* bahan */
  addMaterial: (m: Omit<DB["materials"][number], "id">) => void;
  updateMaterial: (id: string, patch: Partial<DB["materials"][number]>) => void;
  deleteMaterial: (id: string) => void;
  restockMaterial: (id: string, qty: number) => void;
  /* pemeliharaan */
  addMaintenance: (m: Omit<DB["maintenance"][number], "id" | "code">) => void;
  advanceMaintenance: (id: string) => void;
  /* kegiatan */
  addActivity: (a: Omit<DB["activities"][number], "id">) => void;
  /* pengguna */
  addUser: (u: Omit<User, "id" | "lastLogin">) => void;
  updateUser: (id: string, patch: Partial<User>) => void;
  deleteUser: (id: string) => void;
  setUserRole: (id: string, role: Role) => void;
  toggleUserActive: (id: string) => void;
  /* fasilitas */
  setFacilityStatus: (id: string, status: DB["facilities"][number]["status"]) => void;
  /* impor data (CRUD massal) */
  importItems: (rows: InventoryItem[], mode: ImportMode) => ImportResult;
  importUsers: (rows: User[], mode: ImportMode) => ImportResult;
  importMaterials: (rows: Material[], mode: ImportMode) => ImportResult;
  /* notifikasi & sistem */
  markAllRead: () => void;
  resetData: () => void;
  /** Kosongkan data demo & mulai aplikasi baru — pertahankan Super Admin, ruangan, dan pengaturan dokumen. */
  startFresh: () => void;
  restoreBackup: (data: unknown) => boolean;
  /* pengaturan dokumen */
  updateDocSettings: (patch: Partial<DB["docSettings"]>) => void;
}

const StoreContext = createContext<Store | null>(null);

const DB_KEY = "dkvwlms.db.v1";
const SESSION_KEY = "dkvwlms.session.v1";
/** keamanan: sesi berakhir otomatis setelah 60 menit tanpa aktivitas */
const IDLE_MS = 60 * 60 * 1000;

function loadDB(): DB {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DB;
      if (Array.isArray(parsed.items) && parsed.items.length > 0 && parsed.facilities?.length) {
        parsed.docSettings = { ...structuredClone(seedDB.docSettings), ...parsed.docSettings }; // backfill DB lama (termasuk identitas sekolah)
        return parsed;
      }
    }
  } catch {
    /* abaikan, pakai seed */
  }
  return structuredClone(seedDB);
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<DB>(loadDB);
  const [sessionId, setSessionId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(SESSION_KEY);
    } catch {
      return null;
    }
  });
  const [route, setRoute] = useState<Route>("dashboard");
  const [globalQuery, setGlobalQuery] = useState("");
  const [toasts, setToasts] = useState<Toast[]>([]);

  const pushToast = useCallback((kind: Toast["kind"], title: string, detail?: string) => {
    const id = ++toastId;
    setToasts((t) => [...t.slice(-2), { id, kind, title, detail }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);
  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const dbRef = useRef(db);
  const lastRemoteRef = useRef("");
  const bootedRef = useRef(false);
  useEffect(() => {
    dbRef.current = db;
  }, [db]);

  /* simpan ke localStorage (selalu) + sinkron ke Supabase (bila dikonfigurasi) */
  useEffect(() => {
    const serialized = JSON.stringify(db);
    try {
      localStorage.setItem(DB_KEY, serialized);
    } catch {
      /* quota penuh — abaikan */
    }
    if (!supabaseConfigured || serialized === lastRemoteRef.current) return;
    const timer = window.setTimeout(() => {
      pushRemoteState(db)
        .then((ok) => {
          if (ok) lastRemoteRef.current = serialized;
        })
        .catch(() => {
          /* offline / sesi habis — akan dicoba lagi pada perubahan berikutnya */
        });
    }, 800);
    return () => window.clearTimeout(timer);
  }, [db]);

  /* boot Supabase: wajib sesi Auth, ambil DB bersama, dengarkan realtime */
  useEffect(() => {
    if (!supabaseConfigured) return;
    const sb = getSupabase();
    if (!sb) return;
    let cancelled = false;
    let unsub: (() => void) | undefined;
    void (async () => {
      const { data } = await sb.auth.getSession();
      if (cancelled) return;
      if (!data.session) {
        /* mode Supabase: sesi Auth wajib — paksa kembali ke layar login */
        try {
          localStorage.removeItem(SESSION_KEY);
        } catch {
          /* abaikan */
        }
        setSessionId((s) => (s ? null : s));
        return;
      }
      if (!bootedRef.current) {
        bootedRef.current = true;
        const row = await fetchRemoteState();
        if (cancelled) return;
        const remoteDB = row?.data as DB | undefined;
        if (remoteDB && Array.isArray(remoteDB.items) && Array.isArray(remoteDB.users)) {
          lastRemoteRef.current = JSON.stringify(remoteDB);
          setDb(remoteDB);
        } else if (!row) {
          /* perangkat pertama: unggah data lokal sebagai data awal bersama */
          const ok = await pushRemoteState(dbRef.current);
          if (ok) lastRemoteRef.current = JSON.stringify(dbRef.current);
        }
      }
      /* sesi Supabase tanpa sesi aplikasi (hasil redirect login Google) — cocokkan emailnya */
      if (!sessionId && !cancelled) {
        const email = data.session.user.email?.trim().toLowerCase() ?? "";
        const matched = email
          ? dbRef.current.users.find((u) => u.email.trim().toLowerCase() === email)
          : undefined;
        if (matched && matched.active) {
          try {
            localStorage.setItem(SESSION_KEY, matched.id);
          } catch {
            /* abaikan */
          }
          setSessionId(matched.id);
          const stamp = new Date().toISOString();
          setDb((d) => ({
            ...d,
            users: d.users.map((u) => (u.id === matched.id ? { ...u, lastLogin: stamp } : u)),
            log: [
              { id: `lg-${Date.now()}`, time: stamp, actor: matched.name, action: "masuk ke DKV-WLMS (Google)" },
              ...d.log,
            ].slice(0, 40),
          }));
        } else if (matched && !matched.active) {
          await sb.auth.signOut();
          pushToast(
            "error",
            matched.pending ? "Menunggu persetujuan Super Admin" : "Akun nonaktif",
            matched.pending
              ? "Pendaftaran Anda belum disetujui. Tunggu persetujuan Super Admin, lalu coba masuk lagi."
              : "Akun dinonaktifkan. Hubungi Super Admin DKV.",
          );
          setRoute("login");
        } else if (email) {
          /* email belum ada di data aplikasi → buat otomatis sebagai menunggu persetujuan */
          const meta = data.session.user.user_metadata as Record<string, unknown> | undefined;
          const gName =
            typeof meta?.full_name === "string" && meta.full_name.trim()
              ? meta.full_name.trim()
              : email.split("@")[0];
          const autoUser: User = {
            id: uid("u"),
            name: gName,
            email,
            password: "",
            role: "guru",
            nip: "",
            subject: "",
            active: false,
            pending: true,
            lastLogin: new Date(0).toISOString(),
          };
          await sb.auth.signOut();
          let base: DB = dbRef.current;
          try {
            const remote = await fetchRemoteState();
            if (remote?.data && Array.isArray((remote.data as DB).users)) base = remote.data as DB;
          } catch {
            /* fallback ke data lokal */
          }
          if (!base.users.some((u) => u.email.toLowerCase() === email)) {
            const next: DB = { ...base, users: [autoUser, ...base.users] };
            await pushRemoteState(next);
            setDb(next);
          }
          pushToast(
            "info",
            "Akun terdaftar otomatis",
            "Email Anda dibuatkan akun baru — menunggu persetujuan Super Admin sebelum bisa masuk.",
          );
          setRoute("login");
        } else {
          await sb.auth.signOut();
          pushToast("error", "Gagal masuk", "Sesi login tidak memiliki email.");
          setRoute("login");
        }
      }
      if (cancelled) return;
      unsub = subscribeRemoteState((incoming) => {
        if (!incoming.data) return;
        const s = JSON.stringify(incoming.data);
        if (s === lastRemoteRef.current) return;
        if (s === JSON.stringify(dbRef.current)) {
          lastRemoteRef.current = s;
          return;
        }
        lastRemoteRef.current = s;
        setDb(incoming.data as DB);
        pushToast("info", "Data diperbarui", "Perubahan terbaru dari pengguna lain diterapkan.");
      });
    })();
    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [sessionId, pushToast]);

  const user = useMemo(() => db.users.find((u) => u.id === sessionId) ?? null, [db.users, sessionId]);

  const navigate = useCallback((r: Route) => {
    setRoute(r);
    window.scrollTo({ top: 0 });
  }, []);

  const log = useCallback((actor: string, action: string) => {
    setDb((d) => ({
      ...d,
      log: [
        { id: `lg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, time: new Date().toISOString(), actor, action },
        ...d.log,
      ].slice(0, 40),
    }));
  }, []);

  const cap = useCallback((p: Permission) => (user ? can(user.role, p) : false), [user]);

  const login = useCallback(
    async (email: string, password: string): Promise<{ ok: boolean; message: string }> => {
      const sb = supabaseConfigured ? getSupabase() : null;
      /** gagal login tercatat di log sistem agar admin bisa mendeteksi penyusup */
      const failWithLog = (message: string, detail: string): { ok: false; message: string } => {
        const stamp = new Date().toISOString();
        setDb((d) => ({
          ...d,
          log: [
            { id: `lg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, time: stamp, actor: "SISTEM", action: detail },
            ...d.log,
          ].slice(0, 40),
        }));
        return { ok: false, message };
      };
      if (sb) {
        /* mode Supabase: autentikasi lewat Supabase Auth */
        const { error } = await sb.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          const errMsg = /not confirmed/i.test(error.message)
            ? "Email belum dikonfirmasi. Periksa kotak masuk email Anda untuk tautan konfirmasi."
            : /invalid login credentials/i.test(error.message)
              ? "Email atau kata sandi salah."
              : "Login Supabase gagal. Pastikan akun sudah terdaftar.";
          return failWithLog(errMsg, `Percobaan login gagal (Supabase Auth): ${email.trim()}`);
        }
        const found = db.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
        if (!found) {
          await sb.auth.signOut();
          return failWithLog(
            "Akun Supabase valid, tetapi belum terdaftar di data aplikasi. Minta Super Admin menambahkannya di Pengguna & Peran.",
            `Login Supabase tanpa data aplikasi: ${email.trim()}`,
          );
        }
        if (!found.active) {
          await sb.auth.signOut();
          return failWithLog(
            found.pending
              ? "Pendaftaran Anda menunggu persetujuan Super Admin. Tunggu dulu, lalu coba masuk lagi."
              : "Akun nonaktif. Hubungi Super Admin DKV.",
            `Percobaan login akun nonaktif: ${email.trim()}`,
          );
        }
        try {
          localStorage.setItem(SESSION_KEY, found.id);
        } catch {
          /* abaikan */
        }
        setSessionId(found.id);
        setRoute("dashboard");
        const stamp = new Date().toISOString();
        setDb((d) => ({
          ...d,
          users: d.users.map((u) => (u.id === found.id ? { ...u, lastLogin: stamp } : u)),
          log: [
            { id: `lg-${Date.now()}`, time: stamp, actor: found.name, action: "masuk ke DKV-WLMS" },
            ...d.log,
          ],
        }));
        return { ok: true, message: `Selamat datang, ${found.name.split(",")[0]}!` };
      }

      /* mode lokal (tanpa Supabase) */
      const found = db.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
      if (!found) return failWithLog("Email tidak terdaftar. Hubungi Super Admin.", `Percobaan login gagal — email tidak dikenal: ${email.trim()}`);
      if (!found.active)
        return failWithLog(
          found.pending
            ? "Pendaftaran Anda menunggu persetujuan Super Admin. Tunggu dulu, lalu coba masuk lagi."
            : "Akun nonaktif. Hubungi Super Admin DKV.",
          `Percobaan login akun nonaktif: ${email.trim()}`,
        );
      if (found.password !== password) return failWithLog("Kata sandi salah. Coba lagi.", `Percobaan login gagal — sandi salah: ${email.trim()}`);
      try {
        localStorage.setItem(SESSION_KEY, found.id);
      } catch {
        /* abaikan */
      }
      setSessionId(found.id);
      setRoute("dashboard");
      const stamp = new Date().toISOString();
      setDb((d) => ({
        ...d,
        users: d.users.map((u) => (u.id === found.id ? { ...u, lastLogin: stamp } : u)),
        log: [
          { id: `lg-${Date.now()}`, time: stamp, actor: found.name, action: "masuk ke DKV-WLMS" },
          ...d.log,
        ],
      }));
      return { ok: true, message: `Selamat datang, ${found.name.split(",")[0]}!` };
    },
    [db.users],
  );

  const register: Store["register"] = async (name, email, password) => {
    const nm = name.trim();
    const em = email.trim().toLowerCase();
    if (nm.length < 2) return { ok: false, message: "Nama lengkap wajib diisi." };
    if (!em.includes("@")) return { ok: false, message: "Format email tidak valid." };
    if (password.length < 6) return { ok: false, message: "Kata sandi minimal 6 karakter." };
    if (db.users.some((u) => u.email.toLowerCase() === em)) {
      return { ok: false, message: "Email sudah terdaftar. Silakan masuk dengan akun tersebut." };
    }
    const sb = supabaseConfigured ? getSupabase() : null;
    const pendingUser: User = {
      id: uid("u"),
      name: nm,
      email: em,
      password,
      role: "guru",
      nip: "",
      subject: "",
      active: false,
      pending: true,
      lastLogin: new Date(0).toISOString(),
    };

    if (sb) {
      const { data, error } = await sb.auth.signUp({ email: em, password });
      if (error) {
        const msg = /signups? (is )?not allowed|signup.*disabled/i.test(error.message)
          ? "Pendaftaran belum diaktifkan. Hubungi Super Admin untuk mendaftarkan Anda."
          : `Pendaftaran gagal: ${error.message}`;
        return { ok: false, message: msg };
      }
      /* tulis baris "menunggu" ke data bersama (baca–ubah–tulis) */
      let base: DB | null = null;
      for (let i = 0; i < 2 && !base; i++) {
        try {
          const remote = await fetchRemoteState();
          if (remote?.data && Array.isArray((remote.data as DB).users)) base = remote.data as DB;
        } catch {
          /* coba lagi sekali */
        }
      }
      if (base) {
        if (!base.users.some((u) => u.email.toLowerCase() === em)) {
          const next: DB = { ...base, users: [pendingUser, ...base.users] };
          await pushRemoteState(next);
          setDb(next);
        }
      } else {
        /* baris bersama belum ada (proyek baru) — publikasikan data lokal + pengguna baru */
        const next: DB = { ...dbRef.current, users: [pendingUser, ...dbRef.current.users] };
        await pushRemoteState(next);
        setDb(next);
      }
      try {
        await sb.auth.signOut();
      } catch {
        /* abaikan sesi signUp */
      }
      const needConfirm = Boolean(data.user && !data.session);
      return {
        ok: true,
        message: needConfirm
          ? "Pendaftaran berhasil! Cek email untuk konfirmasi, lalu tunggu persetujuan Super Admin."
          : "Pendaftaran berhasil — menunggu persetujuan Super Admin sebelum bisa masuk.",
      };
    }

    /* mode lokal (tanpa Supabase) */
    setDb((d) => ({ ...d, users: [pendingUser, ...d.users] }));
    return { ok: true, message: "Pendaftaran berhasil — menunggu persetujuan Super Admin." };
  };

  const logout = useCallback(() => {
    if (supabaseConfigured) {
      void getSupabase()?.auth.signOut();
    }
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      /* abaikan */
    }
    setSessionId(null);
    setRoute("home");
  }, []);

  /* keamanan: keluar otomatis setelah 60 menit tanpa aktivitas */
  useEffect(() => {
    if (!sessionId) return;
    let timer = 0;
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        try {
          localStorage.removeItem(SESSION_KEY);
        } catch {
          /* abaikan */
        }
        if (supabaseConfigured) void getSupabase()?.auth.signOut();
        setSessionId(null);
        setRoute("home");
        pushToast("info", "Sesi berakhir", "Anda keluar otomatis setelah 60 menit tanpa aktivitas.");
      }, IDLE_MS);
    };
    const events: (keyof WindowEventMap)[] = ["pointerdown", "keydown", "wheel"];
    events.forEach((ev) => window.addEventListener(ev, reset, { passive: true }));
    reset();
    return () => {
      window.clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, reset));
    };
  }, [sessionId, pushToast]);

  /* ---------- inventaris ---------- */
  const addItem: Store["addItem"] = (item) => {
    const id = `it-${Date.now().toString(36)}`;
    setDb((d) => ({ ...d, items: [{ ...item, id }, ...d.items] }));
    if (user) log(user.name, `menambahkan aset ${item.name} (${item.code})`);
    pushToast("success", "Aset tersimpan", `${item.name} masuk inventaris.`);
  };
  const updateItem: Store["updateItem"] = (id, patch) => {
    setDb((d) => ({ ...d, items: d.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }));
    if (user) log(user.name, `memperbarui aset ${patch.name ?? id}`);
    pushToast("success", "Perubahan tersimpan");
  };
  const deleteItem: Store["deleteItem"] = (id) => {
    setDb((d) => ({ ...d, items: d.items.filter((i) => i.id !== id) }));
    if (user) log(user.name, `menghapus aset ${id} dari inventaris`);
    pushToast("info", "Aset dihapus dari inventaris");
  };

  /* ---------- peminjaman ---------- */
  const createLoan: Store["createLoan"] = ({ itemId, qty, dueDate, purpose, borrowerId, photo }) => {
    const item = db.items.find((i) => i.id === itemId);
    if (!item) return;
    if (qty < 1 || qty > item.available) {
      pushToast("error", "Stok tidak cukup", `Tersedia ${item.available} ${item.unit}.`);
      return;
    }
    const borrower = db.users.find((u) => u.id === (borrowerId ?? user?.id)) ?? user;
    if (!borrower) return;
    const autoApprove = user ? can(user.role, "approveLoans") : false;
    const now = new Date().toISOString();
    const loan: Loan = {
      id: `ln-${Date.now().toString(36)}`,
      code: `PJM-${new Date().getFullYear()}-${String(db.loans.length + 1).padStart(4, "0")}`,
      itemId,
      itemName: item.name,
      itemCode: item.code,
      facilityId: item.facilityId,
      qty,
      borrowerId: borrower.id,
      borrowerName: borrower.name,
      borrowerRole: borrower.role,
      purpose,
      borrowedAt: todayStr(),
      dueDate,
      returnedAt: null,
      status: autoApprove ? "dipinjam" : "menunggu",
      borrowerPhoto: photo || undefined,
    };
    setDb((d) => ({
      ...d,
      loans: [loan, ...d.loans],
      items: autoApprove
        ? d.items.map((i) => (i.id === itemId ? { ...i, available: i.available - qty } : i))
        : d.items,
      notifications: autoApprove
        ? d.notifications
        : [
            {
              id: `nt-${Date.now()}`,
              kind: "info" as const,
              title: "Pengajuan peminjaman baru",
              detail: `${borrower.name.split(",")[0]} mengajukan ${item.name} (×${qty}).`,
              time: now,
              read: false,
            },
            ...d.notifications,
          ],
    }));
    if (user) log(user.name, autoApprove ? `meminjamkan ${item.name} ×${qty}` : `mengajukan peminjaman ${item.name} ×${qty}`);
    pushToast(
      "success",
      autoApprove ? "Alat langsung dipinjamkan" : "Pengajuan terkirim",
      autoApprove ? "Stok otomatis dikurangi." : "Menunggu persetujuan Toolman / Ketua Bengkel."
    );
  };

  const approveLoan: Store["approveLoan"] = (id) => {
    const loan = db.loans.find((l) => l.id === id);
    if (!loan) return;
    const item = db.items.find((i) => i.id === loan.itemId);
    if (!item || item.available < loan.qty) {
      pushToast("error", "Stok tidak cukup", "Alat sudah habis dipinjam / tersedia kurang dari qty.");
      return;
    }
    setDb((d) => ({
      ...d,
      loans: d.loans.map((l) => (l.id === id ? { ...l, status: "dipinjam" as const, borrowedAt: todayStr() } : l)),
      items: d.items.map((i) => (i.id === loan.itemId ? { ...i, available: i.available - loan.qty } : i)),
    }));
    if (user) log(user.name, `menyetujui ${loan.code} — ${loan.itemName}`);
    pushToast("success", "Peminjaman disetujui", `${loan.itemName} ×${loan.qty} diserahkan.`);
  };

  const rejectLoan: Store["rejectLoan"] = (id) => {
    setDb((d) => ({ ...d, loans: d.loans.map((l) => (l.id === id ? { ...l, status: "ditolak" as const } : l)) }));
    if (user) log(user.name, `menolak ${id}`);
    pushToast("info", "Pengajuan ditolak");
  };

  const returnLoan: Store["returnLoan"] = (id) => {
    const loan = db.loans.find((l) => l.id === id);
    if (!loan) return;
    setDb((d) => ({
      ...d,
      loans: d.loans.map((l) => (l.id === id ? { ...l, status: "dikembalikan" as const, returnedAt: todayStr() } : l)),
      items: d.items.map((i) => (i.id === loan.itemId ? { ...i, available: Math.min(i.stock, i.available + loan.qty) } : i)),
    }));
    if (user) log(user.name, `menerima kembali ${loan.itemName} (${loan.code})`);
    pushToast("success", "Alat kembali", `${loan.itemName} ×${loan.qty} masuk stok.`);
  };

  /* ---------- bahan ---------- */
  const addMaterial: Store["addMaterial"] = (m) => {
    setDb((d) => ({ ...d, materials: [{ ...m, id: uid("mt") }, ...d.materials] }));
    if (user) log(user.name, `menambahkan bahan ${m.name}`);
    pushToast("success", "Bahan tersimpan", m.name);
  };
  const updateMaterial: Store["updateMaterial"] = (id, patch) => {
    const target = db.materials.find((m) => m.id === id);
    if (!target) return;
    setDb((d) => ({ ...d, materials: d.materials.map((m) => (m.id === id ? { ...m, ...patch } : m)) }));
    if (user) log(user.name, `memperbarui bahan ${patch.name ?? target.name}`);
    pushToast("success", "Bahan diperbarui", patch.name ?? target.name);
  };
  const deleteMaterial: Store["deleteMaterial"] = (id) => {
    const target = db.materials.find((m) => m.id === id);
    if (!target) return;
    setDb((d) => ({ ...d, materials: d.materials.filter((m) => m.id !== id) }));
    if (user) log(user.name, `menghapus bahan ${target.name}`);
    pushToast("info", "Bahan dihapus", target.name);
  };
  const restockMaterial: Store["restockMaterial"] = (id, qty) => {
    setDb((d) => ({ ...d, materials: d.materials.map((m) => (m.id === id ? { ...m, stock: m.stock + qty } : m)) }));
    const m = db.materials.find((x) => x.id === id);
    if (user) log(user.name, `restok ${m?.name ?? id} +${qty}`);
    pushToast("success", "Stok bertambah", `+${qty} untuk ${m?.name.split("—")[0] ?? "bahan"}`);
  };

  /* ---------- pemeliharaan ---------- */
  const addMaintenance: Store["addMaintenance"] = (m) => {
    const code = `MTN-${new Date().getFullYear()}-${String(db.maintenance.length + 19).padStart(3, "0")}`;
    setDb((d) => ({ ...d, maintenance: [{ ...m, id: `mtn-${Date.now().toString(36)}`, code }, ...d.maintenance] }));
    if (user) log(user.name, `menjadwalkan pemeliharaan: ${m.title}`);
    pushToast("success", "Pemeliharaan terjadwal", m.title);
  };
  const advanceMaintenance: Store["advanceMaintenance"] = (id) => {
    const rec = db.maintenance.find((m) => m.id === id);
    if (!rec) return;
    const next = rec.status === "terjadwal" ? "dikerjakan" : rec.status === "dikerjakan" ? "selesai" : "selesai";
    setDb((d) => ({ ...d, maintenance: d.maintenance.map((m) => (m.id === id ? { ...m, status: next } : m)) }));
    if (user) log(user.name, `${rec.status === "terjadwal" ? "memulai" : "menyelesaikan"} ${rec.code} — ${rec.title}`);
    pushToast("success", next === "dikerjakan" ? "Dikerjakan / in-progress" : "Pemeliharaan selesai", rec.title);
  };

  /* ---------- kegiatan ---------- */
  const addActivity: Store["addActivity"] = (a) => {
    setDb((d) => ({ ...d, activities: [{ ...a, id: `ak-${Date.now().toString(36)}` }, ...d.activities] }));
    if (user) log(user.name, `menjadwalkan kegiatan: ${a.title}`);
    pushToast("success", "Kegiatan terjadwal", a.title);
  };

  /* ---------- pengguna ---------- */
  const addUser: Store["addUser"] = (u) => {
    setDb((d) => ({
      ...d,
      users: [{ ...u, id: uid("u"), lastLogin: new Date().toISOString() }, ...d.users],
    }));
    if (user) log(user.name, `menambahkan pengguna ${u.name} (${u.role})`);
    pushToast("success", "Pengguna ditambahkan", `${u.name} — peran akan mengikuti yang dipilih.`);
  };
  const updateUser: Store["updateUser"] = (id, patch) => {
    const target = db.users.find((u) => u.id === id);
    if (!target) return;
    if (patch.email) {
      const email = patch.email.trim().toLowerCase();
      const dup = db.users.find((u) => u.id !== id && u.email.toLowerCase() === email);
      if (dup) {
        pushToast("error", "Email sudah dipakai", `${email} milik ${dup.name}.`);
        return;
      }
      patch = { ...patch, email };
    }
    if (target.role === "superadmin" && patch.role && patch.role !== "superadmin") {
      const otherSA = db.users.filter((u) => u.id !== id && u.role === "superadmin" && u.active).length;
      if (otherSA === 0) {
        pushToast("error", "Peran tidak bisa diturunkan", "Harus tetap ada minimal 1 Super Admin aktif.");
        return;
      }
    }
    const approved = patch.active === true && target.pending;
    if (approved) patch = { ...patch, pending: false };
    setDb((d) => ({ ...d, users: d.users.map((u) => (u.id === id ? { ...u, ...patch } : u)) }));
    if (user) log(user.name, approved ? `menyetujui pendaftaran ${target.name}` : `memperbarui data pengguna ${target.name}`);
    pushToast("success", approved ? "Pendaftaran disetujui" : "Data pengguna diperbarui", approved ? `${target.name} kini akun aktif.` : patch.name ?? target.name);
  };
  const deleteUser: Store["deleteUser"] = (id) => {
    const target = db.users.find((u) => u.id === id);
    if (!target) return;
    if (user && target.id === user.id) {
      pushToast("error", "Tidak bisa menghapus akun sendiri");
      return;
    }
    if (target.role === "superadmin" && target.active) {
      const otherSA = db.users.filter((u) => u.id !== id && u.role === "superadmin" && u.active).length;
      if (otherSA === 0) {
        pushToast("error", "Tidak bisa menghapus", "Harus tetap ada minimal 1 Super Admin aktif.");
        return;
      }
    }
    setDb((d) => ({ ...d, users: d.users.filter((u) => u.id !== id) }));
    if (user) log(user.name, `menghapus pengguna ${target.name} (${target.email})`);
    pushToast("info", "Pengguna dihapus", target.name);
  };
  const setUserRole: Store["setUserRole"] = (id, role) => {
    setDb((d) => ({ ...d, users: d.users.map((u) => (u.id === id ? { ...u, role } : u)) }));
    if (user) log(user.name, `mengubah peran pengguna ${id} → ${role}`);
    pushToast("success", "Peran diperbarui");
  };
  const toggleUserActive: Store["toggleUserActive"] = (id) => {
    const target = db.users.find((u) => u.id === id);
    const turningOn = target ? !target.active : false;
    const approving = turningOn && Boolean(target?.pending);
    setDb((d) => ({
      ...d,
      users: d.users.map((u) => (u.id === id ? { ...u, active: !u.active, ...(approving ? { pending: false } : {}) } : u)),
    }));
    pushToast("info", approving ? "Pendaftaran disetujui — akun aktif" : "Status akun diubah");
  };

  /* ---------- fasilitas ---------- */
  const setFacilityStatus: Store["setFacilityStatus"] = (id, status) => {
    setDb((d) => ({ ...d, facilities: d.facilities.map((f) => (f.id === id ? { ...f, status } : f)) }));
    const f = db.facilities.find((x) => x.id === id);
    if (user) log(user.name, `mengubah status ${f?.name ?? id} → ${status}`);
    pushToast("success", "Status fasilitas diperbarui");
  };

  /* ---------- notifikasi & reset ---------- */
  const markAllRead = useCallback(() => setDb((d) => ({ ...d, notifications: d.notifications.map((n) => ({ ...n, read: true })) })), []);
  const resetData = useCallback(() => {
    setDb(structuredClone(seedDB));
    pushToast("info", "Data demo dipulihkan", "Seluruh perubahan lokal direset ke kondisi awal.");
  }, [pushToast]);

  /* ---------- mulai aplikasi baru: kosongkan data demo (pertahankan inti) ---------- */
  const startFresh = () => {
    setDb((d) => ({
      users: d.users.filter((u) => u.role === "superadmin"),
      facilities: d.facilities,
      items: [],
      materials: [],
      loans: [],
      activities: [],
      maintenance: [],
      notifications: [],
      log: [],
      docSettings: d.docSettings,
    }));
    if (user) log(user.name, "mengosongkan data demo — memulai aplikasi baru");
    pushToast(
      "success",
      "Aplikasi baru siap",
      "Data demo dikosongkan — Super Admin, ruangan/fasilitas, dan pengaturan dokumen tetap dipertahankan."
    );
  };

  /* ---------- impor data massal ---------- */
  const normKey = (s: string) => s.trim().toLowerCase();
  const clampItem = (r: InventoryItem): InventoryItem => {
    const stock = Math.max(0, r.stock);
    return { ...r, stock, available: Math.max(0, Math.min(r.available, stock)) };
  };

  const importItems: Store["importItems"] = (rows, mode) => {
    const valid = rows.filter((r) => r.code?.trim() && r.name?.trim()).map(clampItem);
    const skipped = rows.length - valid.length;
    if (valid.length === 0) {
      return { added: 0, updated: 0, skipped, error: "Tidak ada baris valid — kolom Kode & Nama wajib terisi." };
    }
    let added = 0;
    let updated = 0;
    if (mode === "replace") {
      const next = valid.map((r) => ({ ...r, id: uid("it") }));
      setDb((d) => ({ ...d, items: next }));
      added = next.length;
      if (user) log(user.name, `mengimpor ${added} aset (mode: ganti semua data)`);
    } else {
      const next = [...db.items];
      for (const r of valid) {
        const idx = next.findIndex((i) => normKey(i.code) === normKey(r.code));
        if (idx >= 0) {
          next[idx] = { ...next[idx], ...r, id: next[idx].id };
          updated++;
        } else {
          next.unshift({ ...r, id: uid("it") });
          added++;
        }
      }
      setDb((d) => ({ ...d, items: next }));
      if (user) log(user.name, `mengimpor aset (tambah ${added} · perbarui ${updated})`);
    }
    pushToast("success", "Impor inventaris selesai", `${added} baru · ${updated} diperbarui${skipped ? ` · ${skipped} dilewati` : ""}`);
    return { added, updated, skipped };
  };

  const importUsers: Store["importUsers"] = (rows, mode) => {
    let skipped = rows.length;
    const valid = rows.filter((r) => r.name?.trim() && r.email?.includes("@")).map((r) => ({
      name: r.name.trim(),
      email: r.email.trim().toLowerCase(),
      password: r.password ?? "",
      role: r.role,
      nip: r.nip,
      subject: r.subject,
      active: r.active,
      lastLogin: r.lastLogin ?? "",
    }));
    skipped -= valid.length;
    if (valid.length === 0) {
      return { added: 0, updated: 0, skipped, error: "Tidak ada baris valid — kolom Nama & Email wajib terisi." };
    }
    /* buang duplikat email di dalam file */
    const seen = new Set<string>();
    const unique = valid.filter((r) => {
      if (seen.has(r.email)) {
        skipped++;
        return false;
      }
      seen.add(r.email);
      return true;
    });

    let added = 0;
    let updated = 0;
    if (mode === "replace") {
      const next = unique.map((r) => ({
        ...r,
        id: uid("u"),
        password: r.password || "guru123",
        lastLogin: r.lastLogin || new Date(0).toISOString(),
      }));
      if (!next.some((u) => u.id === sessionId)) {
        return { added: 0, updated: 0, skipped, error: "Impor dibatalkan: file tidak berisi akun yang sedang masuk." };
      }
      if (!next.some((u) => u.role === "superadmin" && u.active)) {
        return { added: 0, updated: 0, skipped, error: "Impor dibatalkan: harus ada minimal 1 Super Admin aktif." };
      }
      setDb((d) => ({ ...d, users: next }));
      added = next.length;
      if (user) log(user.name, `mengimpor ${added} pengguna (mode: ganti semua data)`);
    } else {
      const next = [...db.users];
      for (const r of unique) {
        const idx = next.findIndex((u) => u.email.toLowerCase() === r.email);
        if (idx >= 0) {
          const target = next[idx];
          if (
            target.role === "superadmin" &&
            target.active &&
            r.role !== "superadmin" &&
            next.filter((u) => u.id !== target.id && u.role === "superadmin" && u.active).length === 0
          ) {
            skipped++; // jangan sampai Super Admin terakhir terhapus lewat impor
            continue;
          }
          next[idx] = {
            ...target,
            name: r.name,
            role: r.role,
            nip: r.nip,
            subject: r.subject,
            active: r.active,
            ...(r.password ? { password: r.password } : {}),
          };
          updated++;
        } else {
          next.unshift({ ...r, id: uid("u"), password: r.password || "guru123", lastLogin: r.lastLogin || new Date(0).toISOString() });
          added++;
        }
      }
      setDb((d) => ({ ...d, users: next }));
      if (user) log(user.name, `mengimpor pengguna (tambah ${added} · perbarui ${updated})`);
    }
    pushToast("success", "Impor pengguna selesai", `${added} baru · ${updated} diperbarui${skipped ? ` · ${skipped} dilewati` : ""}`);
    return { added, updated, skipped };
  };

  const importMaterials: Store["importMaterials"] = (rows, mode) => {
    const valid = rows
      .filter((r) => r.name?.trim())
      .map((r) => ({
        ...r,
        name: r.name.trim(),
        stock: Math.max(0, r.stock),
        minStock: Math.max(0, r.minStock),
        price: Math.max(0, r.price),
        category: r.category?.trim() || "Lainnya",
        unit: r.unit?.trim() || "pcs",
        location: r.location?.trim() || "Gudang",
      }));
    const skipped = rows.length - valid.length;
    if (valid.length === 0) {
      return { added: 0, updated: 0, skipped, error: "Tidak ada baris valid — kolom Nama bahan wajib terisi." };
    }
    let added = 0;
    let updated = 0;
    if (mode === "replace") {
      const next = valid.map((r) => ({ ...r, id: uid("mt") }));
      setDb((d) => ({ ...d, materials: next }));
      added = next.length;
      if (user) log(user.name, `mengimpor ${added} bahan (mode: ganti semua data)`);
    } else {
      const next = [...db.materials];
      for (const r of valid) {
        const idx = next.findIndex((m) => normKey(m.name) === normKey(r.name));
        if (idx >= 0) {
          next[idx] = { ...next[idx], ...r, id: next[idx].id };
          updated++;
        } else {
          next.unshift({ ...r, id: uid("mt") });
          added++;
        }
      }
      setDb((d) => ({ ...d, materials: next }));
      if (user) log(user.name, `mengimpor bahan (tambah ${added} · perbarui ${updated})`);
    }
    pushToast("success", "Impor bahan selesai", `${added} baru · ${updated} diperbarui${skipped ? ` · ${skipped} dilewati` : ""}`);
    return { added, updated, skipped };
  };

  /* ---------- pulihkan backup JSON ---------- */
  const restoreBackup: Store["restoreBackup"] = (data) => {
    const d = data as Partial<DB> | null;
    const keys: (keyof DB)[] = ["users", "facilities", "items", "materials", "loans", "activities", "maintenance", "notifications", "log"];
    if (!d || typeof d !== "object") {
      pushToast("error", "Backup tidak valid", "Format file bukan objek data DKV-WLMS.");
      return false;
    }
    const missing = keys.filter((k) => !Array.isArray(d[k]));
    if (missing.length > 0) {
      pushToast("error", "Backup tidak lengkap", `Kurang bagian: ${missing.join(", ")}.`);
      return false;
    }
    const restored = d as DB;
    if (sessionId && !restored.users.some((u) => u.id === sessionId)) {
      pushToast("error", "Backup ditolak", "File tidak berisi akun yang sedang masuk.");
      return false;
    }
    if (!restored.users.some((u) => u.role === "superadmin" && u.active)) {
      pushToast("error", "Backup ditolak", "Harus ada minimal 1 Super Admin aktif.");
      return false;
    }
    restored.docSettings = { ...structuredClone(seedDB.docSettings), ...restored.docSettings };
    setDb(restored);
    if (user) log(user.name, "memulihkan data dari file backup JSON");
    pushToast("success", "Backup dipulihkan", `${restored.items.length} aset · ${restored.users.length} pengguna · ${restored.materials.length} bahan.`);
    return true;
  };

  /* ---------- pengaturan dokumen ---------- */
  const updateDocSettings: Store["updateDocSettings"] = (patch) => {
    setDb((d) => ({ ...d, docSettings: { ...d.docSettings, ...patch } }));
  };

  const value: Store = {
    db,
    user,
    route,
    navigate,
    globalQuery,
    setGlobalQuery,
    toasts,
    toast: pushToast,
    dismissToast,
    can: cap,
    login,
    register,
    logout,
    addItem,
    updateItem,
    deleteItem,
    createLoan,
    approveLoan,
    rejectLoan,
    returnLoan,
    addMaterial,
    updateMaterial,
    deleteMaterial,
    restockMaterial,
    addMaintenance,
    advanceMaintenance,
    addActivity,
    addUser,
    updateUser,
    deleteUser,
    setUserRole,
    toggleUserActive,
    setFacilityStatus,
    importItems,
    importUsers,
    importMaterials,
    markAllRead,
    resetData,
    startFresh,
    restoreBackup,
    updateDocSettings,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore harus dipakai di dalam StoreProvider");
  return ctx;
}

/* status loan yang ditampilkan UI */
export function loanDisplay(l: Loan) {
  return effectiveLoanStatus(l);
}
