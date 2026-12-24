import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const SUPA_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPA_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/**
 * Mode Supabase (Jalur ringan) aktif hanya bila .env / repository secret
 * mengisi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY.
 * Tanpa keduanya, aplikasi tetap memakai localStorage seperti sebelumnya.
 */
export const supabaseConfigured = Boolean(
  SUPA_URL && SUPA_KEY && /^https?:\/\//.test(SUPA_URL),
);

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (!supabaseConfigured) return null;
  if (!client) client = createClient(SUPA_URL as string, SUPA_KEY as string);
  return client;
}

export interface RemoteRow {
  data: unknown;
  updated_at: string;
}

export interface AuthSettings {
  /** Daftar penyedia OAuth yang sedang aktif, mis. { google: true } */
  external?: Record<string, boolean>;
  /** false bila pendaftaran email dimatikan di dashboard Supabase */
  disable_signup?: boolean;
  /** true = email konfirmasi sudah dimatikan (autoconfirm) */
  mailer_autoconfirm?: boolean;
}

/**
 * Ambil pengaturan publik /auth/v1/settings (butuh anon key).
 * Dipakai untuk menyembunyikan tombol Google bila provider belum aktif,
 * sehingga pengguna tidak mendarat di halaman JSON error Supabase.
 * null = tidak bisa dicek (jaringan/ mode lokal) → aplikasi berperilaku seperti biasa.
 */
export async function fetchAuthSettings(): Promise<AuthSettings | null> {
  if (!supabaseConfigured || !SUPA_URL || !SUPA_KEY) return null;
  try {
    const res = await fetch(`${SUPA_URL}/auth/v1/settings`, {
      headers: { apikey: SUPA_KEY, Authorization: `Bearer ${SUPA_KEY}` },
    });
    if (!res.ok) return null;
    return (await res.json()) as AuthSettings;
  } catch {
    return null;
  }
}

/** Muat baris DB bersama (tabel app_state, id = 'main'). null = belum ada / gagal. */
export async function fetchRemoteState(): Promise<RemoteRow | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data, error } = await sb
    .from("app_state")
    .select("data, updated_at")
    .eq("id", "main")
    .maybeSingle();
  if (error) return null;
  return (data as RemoteRow | null) ?? null;
}

/** Simpan seluruh DB (strategi last-write-wins). true = berhasil. */
export async function pushRemoteState(data: unknown): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;
  const { error } = await sb.from("app_state").upsert({
    id: "main",
    data,
    updated_at: new Date().toISOString(),
  });
  return !error;
}

/** Dengarkan perubahan realtime pada baris 'main'. Mengembalikan fungsi berhenti. */
export function subscribeRemoteState(onChange: (row: RemoteRow) => void): () => void {
  const sb = getSupabase();
  if (!sb) return () => {};
  const channel = sb
    .channel("app_state_main")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "app_state", filter: "id=eq.main" },
      (payload) => {
        const row = payload.new as RemoteRow | undefined;
        if (row && row.data) onChange(row);
      },
    )
    .subscribe();
  return () => {
    void sb.removeChannel(channel);
  };
}
