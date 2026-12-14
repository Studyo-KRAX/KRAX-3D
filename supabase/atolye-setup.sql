-- !!! UYARI: ESKİ ŞEMA — CANLIYA UYGULAMAYIN !!!
-- Bu dosya geniş anon yetkileri ve USING(true) politikaları içerir.
-- Güvenli geçiş: supabase/migrations/20261214_security_hardening.sql
--
-- KRAX Atölye — Supabase kurulum kodu (yalnız yeni/boş proje)
-- Supabase panelinde: SQL Editor → New query → bu dosyayı yapıştır → Run.
-- Betik tekrar çalıştırılabilir (IF NOT EXISTS).

-- 1) Kullanıcı profilleri
create table if not exists public.user_profiles (
  user_id     text primary key,
  full_name   text not null default '',
  role        text not null default 'Operatör',
  email       text,
  avatar_url  text,
  settings    jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);

-- 2) Operatör mesajlaşma tablosu
create table if not exists public.operator_messages (
  id          text primary key,
  from_user   text not null,
  to_user     text not null,
  at          timestamptz not null default now(),
  text        text not null default '',
  file_name   text,
  file_type   text,
  file_url    text,
  created_at  timestamptz not null default now()
);

-- 3) Erişim kuralları (anon anahtarı kullanılıyor)
alter table public.user_profiles     enable row level security;
alter table public.operator_messages  enable row level security;

drop policy if exists user_profiles_all on public.user_profiles;
create policy user_profiles_all on public.user_profiles
  for all to anon, authenticated using (true) with check (true);

drop policy if exists operator_messages_all on public.operator_messages;
create policy operator_messages_all on public.operator_messages
  for all to anon, authenticated using (true) with check (true);

grant select, insert, update, delete on public.user_profiles     to anon, authenticated;
grant select, insert, update, delete on public.operator_messages  to anon, authenticated;

-- 4) İndeksler
create index if not exists operator_messages_to_idx   on public.operator_messages (to_user, at desc);
create index if not exists operator_messages_pair_idx on public.operator_messages (from_user, to_user, at);
create index if not exists user_profiles_updated_idx  on public.user_profiles (updated_at desc);

-- 5) Atölye dosyaları için Storage bucket (public)
insert into storage.buckets (id, name, public)
values ('atolye-dosyalar', 'atolye-dosyalar', true)
on conflict (id) do nothing;

drop policy if exists atolye_dosyalar_all on storage.objects;
create policy atolye_dosyalar_all on storage.objects
  for all to anon, authenticated
  using (bucket_id = 'atolye-dosyalar')
  with check (bucket_id = 'atolye-dosyalar');
