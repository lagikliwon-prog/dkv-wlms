-- ============================================================
-- DKV-WLMS · Skema Supabase (Jalur ringan — satu baris JSON)
-- Jalankan sekali di: Supabase Dashboard → SQL Editor → New query
-- ============================================================

create table if not exists public.app_state (
  id          text primary key default 'main',
  data        jsonb not null,
  updated_at  timestamptz not null default now(),
  updated_by  uuid default auth.uid()
);

alter table public.app_state enable row level security;

create policy "baca_bagian_pengguna_login"
  on public.app_state for select
  to authenticated
  using (true);

create policy "tulis_bagian_pengguna_login"
  on public.app_state for insert
  to authenticated
  with check (true);

create policy "perbarui_bagian_pengguna_login"
  on public.app_state for update
  to authenticated
  using (true)
  with check (true);

-- Aktifkan realtime (diabaikan bila sudah pernah ditambahkan)
do $$
begin
  alter publication supabase_realtime add table public.app_state;
exception
  when duplicate_object then null;
end $$;
