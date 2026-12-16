-- ============================================================================
-- KRAX 3D — Telefondan doğrulama (ADIM 3)
-- Salt okuma. Değişiklik yapmaz.
-- ============================================================================

-- A) Politikalar: her tabloda yalnız "authenticated" görünmeli.
select tablename, policyname, cmd, roles::text as roller
  from pg_policies
 where schemaname = 'public'
   and tablename in ('krax_users','user_profiles','krax_chat','operator_messages')
 order by tablename, cmd, policyname;

-- B) Anon yetkisi: sonuç BOŞ olmalı. Satır varsa anon hâlâ yetkili.
select table_name, privilege_type
  from information_schema.role_table_grants
 where table_schema = 'public' and grantee = 'anon'
   and table_name in ('krax_users','user_profiles','krax_chat','operator_messages','krax_jobs','krax_operators')
 order by table_name, privilege_type;

-- C) Bucket'lar: public sütunu false olmalı.
select id, public
  from storage.buckets
 where id in ('atolye-dosyalar', 'krax-chat-files');

-- D) Profil eşleşmesi: eslesmeyen genelde 0'dır; 1-2 olabilir (e-postasız kayıt).
select count(*) filter (where auth_id is null) as eslesmeyen,
       count(*) as toplam
  from public.user_profiles;

-- E) Satır sayıları: ADIM 1'deki sayılarla aynı olmalı.
select 'krax_users' as tablo, count(*) as satir from public.krax_users
union all select 'user_profiles', count(*) from public.user_profiles
union all select 'krax_chat', count(*) from public.krax_chat
union all select 'operator_messages', count(*) from public.operator_messages;

-- F) Trigger'lar: iki satır görünmeli.
select tgname
  from pg_trigger
 where tgrelid = 'public.user_profiles'::regclass
   and not tgisinternal
 order by tgname;

-- G) Depo politikaları: 4 satır (select/insert/update/delete) görünmeli.
select policyname, cmd
  from pg_policies
 where schemaname = 'storage' and tablename = 'objects'
 order by policyname;

-- H) Operatör görünümü: sütunlarda settings ve auth_id OLMAMALI.
select column_name
  from information_schema.columns
 where table_schema = 'public' and table_name = 'krax_operators'
 order by ordinal_position;
