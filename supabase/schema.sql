-- KRAX 3D Studio — Supabase şeması
-- Supabase panelinde: SQL Editor -> New query -> bu dosyayı yapıştır -> Run.
-- Betik tekrar çalıştırılabilir (IF NOT EXISTS).

-- 1) Atölye kullanıcıları ve kişisel ayarları
create table if not exists public.krax_users (
  user_id    text primary key,
  full_name  text not null default '',
  role       text not null default 'Operatör',
  settings   jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 2) İşler / teklifler
create table if not exists public.krax_jobs (
  job_id     text primary key,
  title      text not null default '',
  client     text not null default '',
  status     text not null default 'Taslak',
  payload    jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 3) Erişim kuralları (anon anahtarı kullanılıyor)
alter table public.krax_users enable row level security;
alter table public.krax_jobs  enable row level security;

drop policy if exists krax_users_all on public.krax_users;
create policy krax_users_all on public.krax_users
  for all to anon, authenticated using (true) with check (true);

drop policy if exists krax_jobs_all on public.krax_jobs;
create policy krax_jobs_all on public.krax_jobs
  for all to anon, authenticated using (true) with check (true);

grant select, insert, update, delete on public.krax_users to anon, authenticated;
grant select, insert, update, delete on public.krax_jobs  to anon, authenticated;

-- 4) İndeksler
create index if not exists krax_jobs_updated_idx on public.krax_jobs (updated_at desc);
