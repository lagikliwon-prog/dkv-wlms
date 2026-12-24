/* ---------- Tipe data inti DKV-WLMS ---------- */

export type Role = "superadmin" | "kepsek" | "kaprog" | "ketua" | "toolman" | "guru";

export const ROLE_LABEL: Record<Role, string> = {
  superadmin: "Super Admin",
  kepsek: "Kepala Sekolah",
  kaprog: "Kepala Program DKV",
  ketua: "Ketua Bengkel",
  toolman: "Toolman",
  guru: "Guru",
};

export const ROLE_SHORT: Record<Role, string> = {
  superadmin: "SA",
  kepsek: "KS",
  kaprog: "KP",
  ketua: "KB",
  toolman: "TM",
  guru: "GR",
};

export type Condition = "baik" | "rusak_ringan" | "rusak_berat";
export const CONDITION_LABEL: Record<Condition, string> = {
  baik: "Baik",
  rusak_ringan: "Rusak Ringan",
  rusak_berat: "Rusak Berat",
};

export type FacilityStatus = "operasional" | "pemeliharaan" | "nonaktif";

export interface Facility {
  id: string;
  code: string;
  name: string;
  kind: string;
  floor: string;
  capacity: number;
  pic: string;
  status: FacilityStatus;
  condition: number; // 0–100 skor kondisi fisik
  utilization: number; // % utilisasi per minggu
  hours: string;
  description: string;
  accent: string; // warna aksen kartu
}

export interface InventoryItem {
  id: string;
  code: string;
  name: string;
  category: string;
  facilityId: string;
  condition: Condition;
  stock: number;
  available: number;
  unit: string;
  price: number;
  acquired: number;
  /** foto barang (opsional) — dataURL JPEG terkompresi */
  image?: string;
}

export type LoanStatus = "menunggu" | "dipinjam" | "terlambat" | "dikembalikan" | "ditolak";
export const LOAN_STATUS_LABEL: Record<LoanStatus, string> = {
  menunggu: "Menunggu Persetujuan",
  dipinjam: "Sedang Dipinjam",
  terlambat: "Terlambat",
  dikembalikan: "Dikembalikan",
  ditolak: "Ditolak",
};

export interface Loan {
  id: string;
  code: string;
  itemId: string;
  itemName: string;
  itemCode: string;
  facilityId: string;
  qty: number;
  borrowerId: string;
  borrowerName: string;
  borrowerRole: Role;
  purpose: string;
  borrowedAt: string; // ISO date
  dueDate: string; // ISO date
  returnedAt: string | null;
  status: LoanStatus;
  /** data-URL JPEG hasil selfie/unggahan peminjam (dikompres ≤720px) */
  borrowerPhoto?: string;
}

export interface Material {
  id: string;
  name: string;
  category: string;
  unit: string;
  stock: number;
  minStock: number;
  price: number;
  location: string;
}

export interface Activity {
  id: string;
  title: string;
  facilityId: string;
  className: string;
  teacher: string;
  date: string; // ISO date
  time: string;
  topic: string;
  status: "terjadwal" | "berjalan" | "selesai";
}

export type MaintenanceStatus = "terjadwal" | "dikerjakan" | "selesai";

export interface MaintenanceRecord {
  id: string;
  code: string;
  facilityId: string;
  title: string;
  technician: string;
  scheduledAt: string; // ISO date
  status: MaintenanceStatus;
  priority: "rendah" | "sedang" | "tinggi";
  cost: number;
  note: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  password: string;
  role: Role;
  nip: string;
  subject: string;
  active: boolean;
  /** pendaftaran mandiri — true sampai disetujui Super Admin */
  pending?: boolean;
  lastLogin: string;
}

export interface AppNotification {
  id: string;
  kind: "warning" | "info" | "danger" | "success";
  title: string;
  detail: string;
  time: string;
  read: boolean;
}

export interface LogEntry {
  id: string;
  time: string;
  actor: string;
  action: string;
}

/* ---------- Pengaturan dokumen administrasi ---------- */
export interface DocSettings {
  tahunAjaran: string; // "2026/2027"
  semester: "Ganjil" | "Genap";
  tanggalDokumen: string; // ISO date
  filterRuangan: string; // facility id | "semua"
  kepsek: string;
  kabeng: string;
  toolman: string;
  /* identitas sekolah (opsional — data lama tanpa field ini tetap aman) */
  schoolName?: string;
  schoolAddress?: string;
  schoolPhone?: string;
  schoolWebsite?: string;
  schoolMajor?: string;
  schoolLogo?: string; // dataURL hasil kompresi
}

export interface DB {
  users: User[];
  facilities: Facility[];
  items: InventoryItem[];
  materials: Material[];
  loans: Loan[];
  activities: Activity[];
  maintenance: MaintenanceRecord[];
  notifications: AppNotification[];
  log: LogEntry[];
  docSettings: DocSettings;
}

/* ---------- Impor / Ekspor ---------- */
export type ImportMode = "merge" | "replace";

export interface ImportResult {
  added: number;
  updated: number;
  skipped: number;
  error?: string;
}

/* ---------- RBAC ---------- */
export type Permission =
  | "manageUsers"
  | "manageInventory"
  | "approveLoans"
  | "manageMaterials"
  | "manageMaintenance"
  | "manageFacilities"
  | "createActivity"
  | "viewReports"
  | "viewAll";

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  superadmin: ["manageUsers", "manageInventory", "approveLoans", "manageMaterials", "manageMaintenance", "manageFacilities", "createActivity", "viewReports", "viewAll"],
  kepsek: ["viewReports", "viewAll"],
  kaprog: ["viewReports", "viewAll", "createActivity"],
  ketua: ["manageInventory", "approveLoans", "manageMaterials", "manageMaintenance", "manageFacilities", "createActivity", "viewReports", "viewAll"],
  toolman: ["manageInventory", "approveLoans", "manageMaterials", "manageMaintenance", "viewReports", "viewAll"],
  guru: ["viewAll", "createActivity", "viewReports"],
};

export function can(role: Role, perm: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(perm);
}
