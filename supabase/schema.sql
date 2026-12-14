-- !!! UYARI: ESKİ ŞEMA — CANLIYA UYGULAMAYIN !!!
-- Bu dosya geniş anon yetkileri ve USING(true) politikaları içerir.
-- Güvenli geçiş: supabase/migrations/20261214_security_hardening.sql
-- Yedek planı: supabase/BACKUP.md
--
-- KRAX 3D Studio — Supabase şeması (yalnız yeni/boş proje kurulumu)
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

-- 3) Atölye sohbeti
create table if not exists public.krax_chat (
  id         text primary key,
  from_user  text not null,
  to_user    text not null,
  at         timestamptz not null default now(),
  text       text not null default '',
  file_name  text,
  file_type  text,
  file_url   text,
  created_at timestamptz not null default now()
);

-- 4) Erişim kuralları (anon anahtarı kullanılıyor)
alter table public.krax_users enable row level security;
alter table public.krax_jobs  enable row level security;
alter table public.krax_chat  enable row level security;

drop policy if exists krax_users_all on public.krax_users;
create policy krax_users_all on public.krax_users
  for all to anon, authenticated using (true) with check (true);

drop policy if exists krax_jobs_all on public.krax_jobs;
create policy krax_jobs_all on public.krax_jobs
  for all to anon, authenticated using (true) with check (true);

drop policy if exists krax_chat_all on public.krax_chat;
create policy krax_chat_all on public.krax_chat
  for all to anon, authenticated using (true) with check (true);

grant select, insert, update, delete on public.krax_users to anon, authenticated;
grant select, insert, update, delete on public.krax_jobs  to anon, authenticated;
grant select, insert, update, delete on public.krax_chat  to anon, authenticated;

-- 5) İndeksler
create index if not exists krax_jobs_updated_idx on public.krax_jobs (updated_at desc);
create index if not exists krax_chat_to_idx on public.krax_chat (to_user, at desc);
create index if not exists krax_chat_pair_idx on public.krax_chat (from_user, to_user, at);

-- 6) Sohbet dosyaları için Storage bucket (public)
insert into storage.buckets (id, name, public)
values ('krax-chat-files', 'krax-chat-files', true)
on conflict (id) do nothing;

drop policy if exists krax_chat_files_all on storage.objects;
create policy krax_chat_files_all on storage.objects
  for all to anon, authenticated
  using (bucket_id = 'krax-chat-files')
  with check (bucket_id = 'krax-chat-files');
