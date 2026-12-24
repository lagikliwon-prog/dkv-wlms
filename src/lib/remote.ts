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
