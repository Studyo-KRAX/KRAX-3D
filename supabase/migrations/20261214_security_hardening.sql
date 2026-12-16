-- ============================================================================
-- KRAX 3D Studio — Güvenlik sıkılaştırma geçişi (RLS + Auth + Storage)
-- Tarih: 2026-12-14
--
-- ÖNEMLİ: Bu dosya CANLI veritabanına otomatik uygulanmaz.
-- Uygulamadan önce:
--   1) Supabase Dashboard → Database → Backups ile yedek alın (veya pg_dump).
--   2) Aşağıdaki "ÖN KONTROL" sorgularını çalıştırıp canlı şemayı doğrulayın.
--   3) Dosyayı SQL Editor'de inceleyin; sonra tek işlemde (transaction) çalıştırın.
--
-- Veri koruma kuralları:
--   • Hiçbir tablo DROP edilmez, hiçbir satır silinmez.
--   • Yalnızca kolon eklenir, indeks/politika/yetki düzenlenir.
--   • Mevcut kayıtlar korunur; e-posta eşleşmesiyle auth_id bağlanır.
--   • Geri alma (rollback) notları dosyanın sonundadır.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- ÖN KONTROL (tek başına çalıştırın, değişiklik yapmaz)
-- ---------------------------------------------------------------------------
-- select table_name, column_name, data_type
--   from information_schema.columns
--  where table_schema = 'public'
--    and table_name in ('krax_users','user_profiles','krax_chat','operator_messages','krax_jobs')
--  order by table_name, ordinal_position;
--
-- select id, public, file_size_limit, allowed_mime_types
--   from storage.buckets where id in ('atolye-dosyalar','krax-chat-files');
--
-- select count(*) from storage.objects
--  where bucket_id in ('atolye-dosyalar','krax-chat-files');

begin;

-- ---------------------------------------------------------------------------
-- 1) Auth bağlantı kolonları (veri kaybı yok; yalnızca ekleme)
-- ---------------------------------------------------------------------------
alter table public.user_profiles
  add column if not exists auth_id uuid;

-- Canlı şemada kolon yoksa eklenir; varsa dokunulmaz.
do $$
begin
  if exists (select 1 from information_schema.tables
              where table_schema = 'public' and table_name = 'krax_users') then
    execute 'alter table public.krax_users add column if not exists auth_id uuid';
  end if;
end $$;

create unique index if not exists user_profiles_auth_id_uidx
  on public.user_profiles (auth_id) where auth_id is not null;

do $$
begin
  if exists (select 1 from information_schema.tables
              where table_schema = 'public' and table_name = 'krax_users') then
    execute 'create unique index if not exists krax_users_auth_id_uidx
               on public.krax_users (auth_id) where auth_id is not null';
  end if;
end $$;

-- auth.users silinirse profil silinmez; yalnızca bağ kopar.
do $$
begin
  begin
    alter table public.user_profiles
      add constraint user_profiles_auth_id_fkey
      foreign key (auth_id) references auth.users(id) on delete set null;
  exception when duplicate_object then null;
            when others then
              raise notice 'auth_id FK eklenemedi: %', sqlerrm;
  end;
end $$;

-- ---------------------------------------------------------------------------
-- 2) Mevcut profilleri e-posta ile auth kullanıcısına bağla (silme yok)
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'user_profiles'
                and column_name = 'email') then
    execute $sql$
      update public.user_profiles p
         set auth_id = u.id
        from auth.users u
       where p.auth_id is null
         and p.email is not null
         and lower(p.email) = lower(u.email)
    $sql$;
  end if;
exception when others then
  raise notice 'Profil eşleştirme atlandı: %', sqlerrm;
end $$;

-- ---------------------------------------------------------------------------
-- 3) Yardımcı fonksiyonlar (SECURITY DEFINER; RLS'i güvenli okur)
-- ---------------------------------------------------------------------------
create or replace function public.krax_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce((
    select p.role in ('Yönetici', 'Yonetici', 'Admin', 'admin', 'Administrator')
      from public.user_profiles p
     where p.auth_id = auth.uid()
     limit 1
  ), false);
$$;

-- Oturum sahibinin profil kimlikleri: auth uid + eski metin kimliği
create or replace function public.krax_my_ids()
returns text[]
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select array_remove(array[
    auth.uid()::text,
    (select p.user_id from public.user_profiles p
      where p.auth_id = auth.uid() limit 1)
  ], null);
$$;

revoke all on function public.krax_is_admin() from public, anon;
revoke all on function public.krax_my_ids() from public, anon;
grant execute on function public.krax_is_admin() to authenticated;
grant execute on function public.krax_my_ids() to authenticated;

-- ---------------------------------------------------------------------------
-- 4) Yeni auth kullanıcısı → otomatik profil (rol: Operatör)
-- ---------------------------------------------------------------------------
create or replace function public.krax_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.user_profiles
    (user_id, auth_id, full_name, email, role, settings, updated_at)
  values
    (new.id::text, new.id,
     coalesce(new.raw_user_meta_data->>'full_name', ''),
     new.email, 'Operatör', '{}'::jsonb, now())
  on conflict (user_id) do update
    set auth_id = excluded.auth_id,
        email   = coalesce(public.user_profiles.email, excluded.email);
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.krax_handle_new_user();

-- Kullanıcı kendi rolünü yükseltemez.
-- SQL Editor (postgres) oturumunda auth.uid() boştur; ilk yöneticiyi atayabilmek için
-- bu durumda trigger rol değişikliğine izin verir.
create or replace function public.krax_protect_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.role is distinct from old.role
     and auth.uid() is not null
     and not public.krax_is_admin() then
    raise exception 'Rol değiştirme yetkisi yok';
  end if;
  return new;
end $$;

drop trigger if exists trg_krax_protect_profile_role on public.user_profiles;
create trigger trg_krax_protect_profile_role
  before update on public.user_profiles
  for each row execute function public.krax_protect_profile_role();

-- ---------------------------------------------------------------------------
-- 5) Eski geniş politikaları kaldır (yalnızca politika; veri silinmez)
-- ---------------------------------------------------------------------------
drop policy if exists krax_users_all        on public.krax_users;
drop policy if exists user_profiles_all     on public.user_profiles;
drop policy if exists krax_chat_all         on public.krax_chat;
drop policy if exists operator_messages_all on public.operator_messages;

alter table public.krax_users         enable row level security;
alter table public.user_profiles      enable row level security;
alter table public.krax_chat          enable row level security;
alter table public.operator_messages  enable row level security;

-- ---------------------------------------------------------------------------
-- 6) user_profiles politikaları
-- ---------------------------------------------------------------------------
drop policy if exists user_profiles_select on public.user_profiles;
create policy user_profiles_select on public.user_profiles
  for select to authenticated
  using (auth_id = auth.uid() or public.krax_is_admin());

drop policy if exists user_profiles_insert_self on public.user_profiles;
create policy user_profiles_insert_self on public.user_profiles
  for insert to authenticated
  with check (auth_id = auth.uid() or public.krax_is_admin());

drop policy if exists user_profiles_update_self on public.user_profiles;
create policy user_profiles_update_self on public.user_profiles
  for update to authenticated
  using (auth_id = auth.uid() or public.krax_is_admin())
  with check (auth_id = auth.uid() or public.krax_is_admin());

drop policy if exists user_profiles_delete_admin on public.user_profiles;
create policy user_profiles_delete_admin on public.user_profiles
  for delete to authenticated
  using (public.krax_is_admin());

-- ---------------------------------------------------------------------------
-- 7) krax_users (eski tablo) politikaları
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from information_schema.tables
              where table_schema = 'public' and table_name = 'krax_users') then
    execute $sql$
      drop policy if exists krax_users_select on public.krax_users;
      create policy krax_users_select on public.krax_users
        for select to authenticated
        using (auth_id = auth.uid() or public.krax_is_admin());

      drop policy if exists krax_users_insert on public.krax_users;
      create policy krax_users_insert on public.krax_users
        for insert to authenticated
        with check (auth_id = auth.uid() or public.krax_is_admin());

      drop policy if exists krax_users_update on public.krax_users;
      create policy krax_users_update on public.krax_users
        for update to authenticated
        using (auth_id = auth.uid() or public.krax_is_admin())
        with check (auth_id = auth.uid() or public.krax_is_admin());

      drop policy if exists krax_users_delete on public.krax_users;
      create policy krax_users_delete on public.krax_users
        for delete to authenticated
        using (public.krax_is_admin());
    $sql$;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 8) Sohbet: yalnızca katılımcılar ve yönetici
-- ---------------------------------------------------------------------------
drop policy if exists krax_chat_select on public.krax_chat;
create policy krax_chat_select on public.krax_chat
  for select to authenticated
  using (from_user = any(public.krax_my_ids())
         or to_user = any(public.krax_my_ids())
         or to_user = '__all__'
         or public.krax_is_admin());

drop policy if exists krax_chat_insert on public.krax_chat;
create policy krax_chat_insert on public.krax_chat
  for insert to authenticated
  with check (from_user = any(public.krax_my_ids()));

drop policy if exists krax_chat_update on public.krax_chat;
create policy krax_chat_update on public.krax_chat
  for update to authenticated
  using (from_user = any(public.krax_my_ids()) or public.krax_is_admin())
  with check (from_user = any(public.krax_my_ids()) or public.krax_is_admin());

drop policy if exists krax_chat_delete on public.krax_chat;
create policy krax_chat_delete on public.krax_chat
  for delete to authenticated
  using (from_user = any(public.krax_my_ids()) or public.krax_is_admin());

drop policy if exists operator_messages_select on public.operator_messages;
create policy operator_messages_select on public.operator_messages
  for select to authenticated
  using (from_user = any(public.krax_my_ids())
         or to_user = any(public.krax_my_ids())
         or public.krax_is_admin());

drop policy if exists operator_messages_insert on public.operator_messages;
create policy operator_messages_insert on public.operator_messages
  for insert to authenticated
  with check (from_user = any(public.krax_my_ids()));

drop policy if exists operator_messages_update on public.operator_messages;
create policy operator_messages_update on public.operator_messages
  for update to authenticated
  using (from_user = any(public.krax_my_ids()) or public.krax_is_admin())
  with check (from_user = any(public.krax_my_ids()) or public.krax_is_admin());

drop policy if exists operator_messages_delete on public.operator_messages;
create policy operator_messages_delete on public.operator_messages
  for delete to authenticated
  using (from_user = any(public.krax_my_ids()) or public.krax_is_admin());

-- ---------------------------------------------------------------------------
-- 9) Tablo yetkileri: anon tamamen kapalı, truncate kaldırılır
-- ---------------------------------------------------------------------------
revoke all on public.user_profiles     from anon;
revoke all on public.krax_chat          from anon;
revoke all on public.operator_messages  from anon;
revoke truncate on public.user_profiles, public.krax_chat, public.operator_messages
  from anon, authenticated;

do $$
begin
  if exists (select 1 from information_schema.tables
              where table_schema = 'public' and table_name = 'krax_users') then
    execute 'revoke all on public.krax_users from anon';
    execute 'revoke truncate on public.krax_users from anon, authenticated';
    execute 'grant select, insert, update, delete on public.krax_users to authenticated';
  end if;
end $$;

grant select, insert, update, delete on public.user_profiles    to authenticated;
grant select, insert, update, delete on public.krax_chat        to authenticated;
grant select, insert, update, delete on public.operator_messages to authenticated;

-- ---------------------------------------------------------------------------
-- 9b) Operatör görünümü: oturum açan herkes ad/rol listesini okur.
--     settings (PIN) ve auth_id sütunları DIŞARIDA kalır.
--     Görünüm postgres sahibinde olduğu için RLS'i atlar; bu bilinçlidir.
--     anon yetkisi yoktur; authenticated yalnız SELECT yapabilir.
-- ---------------------------------------------------------------------------
create or replace view public.krax_operators
with (security_barrier = true) as
  select user_id, full_name, role, email, avatar_url, updated_at
    from public.user_profiles;

revoke all on public.krax_operators from public, anon, authenticated;
grant select on public.krax_operators to authenticated;

-- ---------------------------------------------------------------------------
-- 10) Storage: bucket'ları private yap ve nesne politikalarını sıkılaştır
--     (Nesneler silinmez; yalnızca erişim kuralı değişir.)
-- ---------------------------------------------------------------------------
update storage.buckets
   set public = false
 where id in ('atolye-dosyalar', 'krax-chat-files');

drop policy if exists krax_chat_files_all on storage.objects;
drop policy if exists atolye_dosyalar_all on storage.objects;
drop policy if exists krax_files_public_read on storage.objects;

drop policy if exists krax_files_select on storage.objects;
create policy krax_files_select on storage.objects
  for select to authenticated
  using (
    bucket_id in ('atolye-dosyalar', 'krax-chat-files')
    and (owner = auth.uid()
         or public.krax_is_admin()
         or (storage.foldername(name))[1] = any(public.krax_my_ids()))
  );

-- Klasörsüz (kök) yüklemeler de kabul edilir: uploadAtolyeFile yol vermezse
-- dosya kökte kalabilir. Kökteki dosyayı yalnız sahibi ve yönetici okur.
drop policy if exists krax_files_insert on storage.objects;
create policy krax_files_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('atolye-dosyalar', 'krax-chat-files')
    and (
      (storage.foldername(name))[1] is null
      or (storage.foldername(name))[1] = any(public.krax_my_ids())
      or public.krax_is_admin()
    )
  );

drop policy if exists krax_files_update on storage.objects;
create policy krax_files_update on storage.objects
  for update to authenticated
  using (owner = auth.uid() or public.krax_is_admin())
  with check (owner = auth.uid() or public.krax_is_admin());

drop policy if exists krax_files_delete on storage.objects;
create policy krax_files_delete on storage.objects
  for delete to authenticated
  using (owner = auth.uid() or public.krax_is_admin());

commit;

-- ===========================================================================
-- UYGULAMA SONRASI DOĞRULAMA (salt okuma)
-- ===========================================================================
-- select tablename, policyname, roles, cmd from pg_policies
--  where schemaname = 'public'
--    and tablename in ('krax_users','user_profiles','krax_chat','operator_messages');
--
-- select id, public from storage.buckets where id in ('atolye-dosyalar','krax-chat-files');
--
-- select count(*) from public.user_profiles where auth_id is null;  -- eşleşmeyenler
--
-- ===========================================================================
-- GERİ ALMA (yalnızca gerekirse; veri silmez)
-- ===========================================================================
-- drop policy krax_chat_select on public.krax_chat;  (vb.)
-- update storage.buckets set public = true where id in (...);
-- Not: auth_id kolonu ve trigger'lar kalabilir; zarar vermez.
-- Yedekten tam geri dönüş: Dashboard → Backups / pg_restore.
