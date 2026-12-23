import { useMemo, useState } from "react";
import { Check, Download, Info, Minus, Pencil, ShieldCheck, Trash2, Upload, UserPlus, Users } from "lucide-react";
import { useStore } from "../lib/store";
import { Avatar, Badge, Field, Modal, inputCls } from "../components/ui";
import ImportModal from "../components/ImportModal";
import { exportCSV, exportJSON, col, type CSVRecord } from "../lib/io";
import { ROLE_LABEL, ROLE_PERMISSIONS, type Permission, type Role, type User } from "../types";
import { timeAgo } from "../lib/utils";

const ROLES: Role[] = ["superadmin", "kepsek", "kaprog", "ketua", "toolman", "guru"];
const PERMS: { id: Permission; label: string }[] = [
  { id: "viewAll", label: "Lihat semua data bengkel" },
  { id: "viewReports", label: "Akses laporan operasional" },
  { id: "createActivity", label: "Buat kegiatan praktik" },
  { id: "manageInventory", label: "Kelola inventaris & CRUD aset" },
  { id: "approveLoans", label: "Setujui / serahkan / terima alat" },
  { id: "manageMaterials", label: "Kelola stok bahan & restok" },
  { id: "manageMaintenance", label: "Kelola work order pemeliharaan" },
  { id: "manageFacilities", label: "Ubah status fasilitas" },
  { id: "manageUsers", label: "Kelola pengguna & peran" },
];

const TEMPLATE_HEADERS = ["Nama", "Email", "Peran", "NIP", "Mata Pelajaran", "Status", "Kata Sandi"];
const TEMPLATE_SAMPLE = [
  "Budi Santoso, S.Pd",
  "budi.santoso@smkn2mjl.sch.id",
  "Guru",
  "199001012015031001",
  "Guru Desain Grafis",
  "Aktif",
  "guru123",
];

const EMPTY_FORM = { name: "", email: "", password: "guru123", role: "guru" as Role, nip: "", subject: "Guru", active: true };

function mapRole(v: string): Role {
  const s = v.trim().toLowerCase();
  return ROLES.find((r) => r === s) ?? ROLES.find((r) => ROLE_LABEL[r].toLowerCase() === s) ?? "guru";
}
function mapActive(v: string): boolean {
  const s = v.trim().toLowerCase();
  if (["nonaktif", "inactive", "false", "0", "tidak", "no"].includes(s)) return false;
  return true;
}

export default function Pengguna() {
  const { db, user, addUser, updateUser, deleteUser, setUserRole, toggleUserActive, importUsers, toast } = useStore();
  const [modal, setModal] = useState<{ mode: "add" } | { mode: "edit"; id: string } | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [form, setForm] = useState({ ...EMPTY_FORM });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return db.users;
    return db.users.filter((u) => [u.name, u.email, u.nip, u.subject, ROLE_LABEL[u.role]].join(" ").toLowerCase().includes(q));
  }, [db.users, query]);

  const activeCount = db.users.filter((u) => u.active).length;
  const editing = modal?.mode === "edit" ? db.users.find((u) => u.id === modal.id) ?? null : null;
  const editingSelf = editing?.id === user?.id;

  const openAdd = () => {
    setForm({ ...EMPTY_FORM });
    setModal({ mode: "add" });
  };
  const openEdit = (u: User) => {
    setForm({ name: u.name, email: u.email, password: "", role: u.role, nip: u.nip, subject: u.subject, active: u.active });
    setModal({ mode: "edit", id: u.id });
  };

  const submit = () => {
    if (!form.name.trim() || !form.email.trim()) {
      toast("error", "Data belum lengkap", "Nama dan email wajib diisi.");
      return;
    }
    const email = form.email.trim().toLowerCase();
    /* lapisan keamanan: kata sandi minimal 6 karakter */
    if (form.password && form.password.length < 6) {
      toast("error", "Kata sandi terlalu pendek", "Gunakan minimal 6 karakter.");
      return;
    }
    if (modal?.mode !== "edit" && form.password.length < 6) {
      toast("error", "Kata sandi terlalu pendek", "Kata sandi awal minimal 6 karakter.");
      return;
    }
    if (modal?.mode === "edit") {
      updateUser(modal.id, {
        name: form.name.trim(),
        email,
        role: form.role,
        nip: form.nip,
        subject: form.subject,
        active: form.active,
        ...(form.password ? { password: form.password } : {}),
      });
    } else {
      addUser({ ...form, name: form.name.trim(), email });
    }
    setModal(null);
  };

  /* ===== ekspor ===== */
  const exportRows = () =>
    filtered.map((u) => [u.name, u.email, ROLE_LABEL[u.role], u.nip, u.subject, u.active ? "Aktif" : "Nonaktif", u.lastLogin]);
  const doExportCSV = () => exportCSV("pengguna-dkv-wlms.csv", ["Nama", "Email", "Peran", "NIP", "Mata Pelajaran", "Status", "Login Terakhir"], exportRows());
  const doExportJSON = () =>
    exportJSON(
      "pengguna-dkv-wlms.json",
      filtered.map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, nip: u.nip, subject: u.subject, active: u.active, lastLogin: u.lastLogin }))
    );

  /* ===== impor ===== */
  const onImport = (records: CSVRecord[], mode: "merge" | "replace") => {
    const rows: User[] = records.map((r) => ({
      id: "",
      name: col(r, "Nama", "Name"),
      email: col(r, "Email"),
      password: col(r, "Kata Sandi", "Password", "Sandi"),
      role: mapRole(col(r, "Peran", "Role")),
      nip: col(r, "NIP"),
      subject: col(r, "Mata Pelajaran", "Subject", "Jabatan"),
      active: mapActive(col(r, "Status", "Active")),
      lastLogin: col(r, "Login Terakhir", "LastLogin", "Last Login") || new Date(0).toISOString(),
    }));
    const res = importUsers(rows, mode);
    if (!res.error) setImportOpen(false);
    else toast("error", "Impor gagal", res.error);
  };

  const canManage = true; // halaman ini sudah dibatasi izin manageUsers

  return (
    <div className="space-y-4 p-4 sm:p-6">
      {/* ===== ringkasan ===== */}
      <div className="flex flex-wrap items-end justify-between gap-3 anim-fade-up">
        <div>
          <h2 className="font-display text-xl font-black tracking-tight text-ink">Pengguna &amp; Hak Akses</h2>
          <p className="text-[10.5px] font-semibold text-ink-soft">{db.users.length} akun terdaftar · {activeCount} aktif · RBAC 6 peran</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => setImportOpen(true)} title="Impor pengguna dari CSV / JSON" className="flex h-10 items-center gap-1.5 rounded-2xl border border-line bg-panel px-3 text-[10.5px] font-extrabold text-ink transition hover:border-teal hover:text-teal">
            <Upload size={14} /> Impor
          </button>
          <button onClick={doExportCSV} title="Unduh CSV (Excel)" className="flex h-10 items-center gap-1.5 rounded-2xl border border-line bg-panel px-3 text-[10.5px] font-extrabold text-ink transition hover:border-teal hover:text-teal">
            <Download size={14} /> CSV
          </button>
          <button onClick={doExportJSON} title="Unduh JSON" className="flex h-10 items-center gap-1.5 rounded-2xl border border-line bg-panel px-3 text-[10.5px] font-extrabold text-ink transition hover:border-teal hover:text-teal">
            <Download size={14} /> JSON
          </button>
          <button onClick={openAdd} className="flex h-10 items-center gap-1.5 rounded-2xl bg-flame px-4 text-[10.5px] font-extrabold uppercase tracking-wider text-white shadow-[0_8px_20px_-8px_rgb(228_87_46/0.8)] transition hover:brightness-105">
            <UserPlus size={15} /> Tambah Pengguna
          </button>
        </div>
      </div>

      <div role="note" className="flex items-start gap-2.5 rounded-2xl border border-[#2a4d8f]/20 bg-[#e3ecfa] px-4 py-3 text-[10px] font-semibold leading-snug text-[#2a4d8f] anim-fade-up" style={{ animationDelay: "50ms" }}>
        <Info size={15} className="mt-0.5 shrink-0" />
        Pengguna baru yang mendaftar sendiri otomatis menerima peran <b>Guru</b>. Super Admin dapat menaikkan peran menjadi Toolman / Ketua Bengkel / Kepala Program setelah verifikasi SK. Ekspor tidak menyertakan kata sandi; impor mengisi sandi default <b>guru123</b> bila kolom kosong.
      </div>

      {/* ===== pencarian ===== */}
      <div className="relative anim-fade-up" style={{ animationDelay: "80ms" }}>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari nama / email / NIP…" aria-label="Cari pengguna" className="h-11 w-full rounded-2xl border border-line bg-panel px-4 text-[12px] outline-none focus:border-flame focus:ring-2 focus:ring-flame/20" />
      </div>

      {/* ===== tabel ===== */}
      <div className="overflow-hidden rounded-2xl border border-line bg-panel shadow-card anim-fade-up" style={{ animationDelay: "110ms" }}>
        <div className="scrollbar-thin overflow-x-auto">
          <table className="w-full min-w-[940px] text-left text-[11px]">
            <thead>
              <tr className="border-b border-line bg-night text-cream">
                {["Pengguna", "NIP / Mata Pelajaran", "Login Terakhir", "Peran", "Status", "Aksi"].map((h) => (
                  <th key={h} scope="col" className="whitespace-nowrap px-4 py-3 text-[8.5px] font-black uppercase tracking-[0.2em] text-cream/75">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((u) => {
                const isSelf = u.id === user?.id;
                return (
                  <tr key={u.id} className="transition hover:bg-card">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={u.name} size={36} />
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 text-[11px] font-extrabold leading-tight text-ink">{u.name}{isSelf && <Badge tone="blue">Anda</Badge>}{u.pending && <Badge tone="amber" dot>Menunggu</Badge>}</p>
                          <p className="font-mono text-[8.5px] font-semibold text-ink-soft">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="max-w-[190px] px-4 py-2.5">
                      <span className="block font-mono text-[9px] font-bold text-ink">{u.nip}</span>
                      <span className="block truncate text-[9px] font-medium text-ink-soft" title={u.subject}>{u.subject}</span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[9px] font-semibold text-ink-soft">{timeAgo(u.lastLogin)}</td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <select
                        value={u.role}
                        disabled={isSelf}
                        onChange={(e) => setUserRole(u.id, e.target.value as Role)}
                        aria-label={`Ubah peran ${u.name}`}
                        className="h-8 cursor-pointer rounded-lg border border-line bg-card px-2 text-[9.5px] font-bold text-ink outline-none transition enabled:hover:border-flame disabled:cursor-not-allowed disabled:opacity-55"
                      >
                        {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                      </select>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      {u.pending ? (
                        <button
                          onClick={() => !isSelf && updateUser(u.id, { active: true })}
                          disabled={isSelf}
                          aria-label={`Setujui ${u.name}`}
                          title="Setujui pendaftaran — akun langsung aktif"
                          className="rounded-xl border border-teal/40 bg-teal-soft px-3.5 py-1.5 text-[9.5px] font-black uppercase tracking-wider text-teal transition hover:bg-teal hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Setujui
                        </button>
                      ) : (
                        <button
                          onClick={() => !isSelf && toggleUserActive(u.id)}
                          disabled={isSelf}
                          role="switch"
                          aria-checked={u.active}
                          aria-label={u.active ? "Nonaktifkan akun" : "Aktifkan akun"}
                          className={`relative h-6 w-11 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${u.active ? "bg-teal" : "bg-line-strong"}`}
                        >
                          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${u.active ? "left-[22px]" : "left-0.5"}`} />
                        </button>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      {canManage && (
                        <div className="flex items-center gap-1">
                          <button onClick={() => openEdit(u)} title={isSelf ? "Ubah data (peran & status dikunci)" : "Ubah"} aria-label={`Ubah ${u.name}`} className="rounded-lg border border-line p-1.5 text-ink-soft transition hover:border-teal hover:text-teal">
                            <Pencil size={14} />
                          </button>
                          <button
                            onClick={() => {
                              if (isSelf) return;
                              if (window.confirm(`Hapus pengguna "${u.name}"? Riwayat peminjaman tetap tersimpan.`)) deleteUser(u.id);
                            }}
                            disabled={isSelf}
                            title={isSelf ? "Tidak bisa menghapus akun sendiri" : "Hapus"}
                            aria-label={`Hapus ${u.name}`}
                            className="rounded-lg border border-line p-1.5 text-ink-soft transition hover:border-[#b3382a] hover:text-[#b3382a] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line disabled:hover:text-ink-soft"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && <p className="p-6 text-center text-[10.5px] font-semibold text-ink-soft">Tidak ada pengguna cocok dengan pencarian.</p>}
      </div>

      {/* ===== matriks peran × izin ===== */}
      <section className="overflow-hidden rounded-2xl border border-line bg-panel shadow-card anim-fade-up" style={{ animationDelay: "140ms" }}>
        <header className="flex items-center gap-2 border-b border-line bg-card px-5 py-3">
          <ShieldCheck size={16} className="text-teal" />
          <h3 className="font-display text-[14px] font-bold tracking-tight text-ink">Matriks Hak Akses per Peran</h3>
          <span className="ml-auto hidden items-center gap-1 font-mono text-[8px] font-bold uppercase tracking-widest text-ink-soft sm:flex"><Users size={10} /> RBAC · berlaku langsung</span>
        </header>
        <div className="scrollbar-thin overflow-x-auto">
          <table className="w-full min-w-[760px] text-center text-[9px]">
            <thead>
              <tr className="border-b border-line">
                <th className="px-3 py-2 text-left text-[8px] font-black uppercase tracking-[0.18em] text-ink-soft">Peran</th>
                {PERMS.map((p) => (
                  <th key={p.id} className="px-2 py-2 align-bottom text-[7px] font-black uppercase leading-tight tracking-wide text-ink-soft" style={{ writingMode: "vertical-rl", maxWidth: 34 }}>{p.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROLES.map((role) => (
                <tr key={role} className="border-b border-line/60 last:border-0 even:bg-card">
                  <td className="px-3 py-2 text-left">
                    <span className="block text-[10px] font-extrabold text-ink">{ROLE_LABEL[role]}</span>
                    <span className="font-mono text-[7.5px] font-semibold uppercase text-ink-soft">{db.users.filter((u) => u.role === role && u.active).length} akun aktif</span>
                  </td>
                  {PERMS.map((p) => (
                    <td key={p.id} className="px-2 py-2">
                      {ROLE_PERMISSIONS[role].includes(p.id)
                        ? <span className="mx-auto flex h-5 w-5 items-center justify-center rounded-md bg-teal-soft text-teal"><Check size={12} strokeWidth={3.5} /></span>
                        : <span className="mx-auto flex h-5 w-5 items-center justify-center rounded-md text-line-strong"><Minus size={12} strokeWidth={3} /></span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ===== modal tambah / ubah ===== */}
      <Modal
        open={modal !== null}
        onClose={() => setModal(null)}
        title={modal?.mode === "edit" ? "Ubah Data Pengguna" : "Tambah Pengguna Baru"}
        subtitle={modal?.mode === "edit" ? (editingSelf ? "Akun Anda sendiri — peran & status dikunci" : "Perubahan langsung berlaku pada RBAC") : "Default: peran Guru sampai dipromosikan Super Admin"}
        footer={
          <>
            <button onClick={() => setModal(null)} className="rounded-xl border border-line px-4 py-2 text-[10.5px] font-extrabold uppercase tracking-wider text-ink-soft transition hover:text-ink">Batal</button>
            <button onClick={submit} className="rounded-xl bg-flame px-5 py-2 text-[10.5px] font-extrabold uppercase tracking-wider text-white transition hover:brightness-105">
              {modal?.mode === "edit" ? "Simpan Perubahan" : "Tambahkan"}
            </button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><Field label="Nama Lengkap & Gelar" required><input autoFocus className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="mis. Dewi Lestari, S.Pd" /></Field></div>
          <Field label="Email Dinas" required><input type="email" className={`${inputCls} font-mono`} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="nama@smkn2mjl.sch.id" /></Field>
          <Field label={modal?.mode === "edit" ? "Kata Sandi Baru" : "Kata Sandi Awal"} required={modal?.mode !== "edit"} hint={modal?.mode === "edit" ? "Kosongkan untuk mempertahankan sandi lama." : undefined}>
            <input className={`${inputCls} font-mono`} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder={modal?.mode === "edit" ? "••••••••" : undefined} />
          </Field>
          <Field label="NIP"><input className={`${inputCls} font-mono`} value={form.nip} onChange={(e) => setForm({ ...form, nip: e.target.value })} placeholder="18 digit" /></Field>
          <Field label="Mata Pelajaran / Jabatan"><input className={inputCls} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></Field>
          <div className="sm:col-span-2">
            <Field label="Peran (RBAC)">
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                {ROLES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    disabled={editingSelf}
                    onClick={() => setForm({ ...form, role: r })}
                    className={`rounded-xl border px-1.5 py-2 text-[8px] font-extrabold uppercase leading-tight tracking-wide transition disabled:cursor-not-allowed disabled:opacity-50 ${form.role === r ? "border-flame bg-flame-soft text-flame-deep" : "border-line bg-card text-ink-soft hover:text-ink"}`}
                  >
                    {ROLE_LABEL[r]}
                  </button>
                ))}
              </div>
            </Field>
          </div>
          <div className="sm:col-span-2 flex items-center justify-between rounded-2xl border border-line bg-card px-4 py-3">
            <div>
              <p className="text-[11px] font-extrabold text-ink">Status Akun</p>
              <p className="text-[9.5px] font-semibold text-ink-soft">{form.active ? "Aktif — dapat masuk ke aplikasi" : "Nonaktif — login ditolak"}</p>
            </div>
            <button
              type="button"
              disabled={editingSelf}
              role="switch"
              aria-checked={form.active}
              onClick={() => setForm({ ...form, active: !form.active })}
              className={`relative h-6 w-11 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${form.active ? "bg-teal" : "bg-line-strong"}`}
            >
              <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${form.active ? "left-[22px]" : "left-0.5"}`} />
            </button>
          </div>
        </div>
      </Modal>

      {/* ===== modal impor ===== */}
      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Impor Pengguna"
        subtitle="Format .csv atau .json · kolom wajib: Nama & Email · Peran menerima label (Guru) atau kode (guru)"
        template={{ filename: "template-pengguna-dkv.csv", headers: TEMPLATE_HEADERS, sample: TEMPLATE_SAMPLE }}
        onImport={onImport}
      />
    </div>
  );
}
