-- ============================================================================
-- KRAX 3D — Telefondan yedek (ADIM 1)
-- Veri silmez. Yalnızca sayar ve tablo kopyası çıkarır.
-- Supabase Dashboard → SQL Editor → bu dosyayı yapıştır → RUN.
-- ============================================================================

-- 1) Mevcut satır sayıları. Bu sayıları bir yere yaz (ekran görüntüsü al).
select 'krax_users' as tablo, count(*) as satir from public.krax_users
union all select 'user_profiles', count(*) from public.user_profiles
union all select 'krax_chat', count(*) from public.krax_chat
union all select 'operator_messages', count(*) from public.operator_messages;

-- 2) Var olan her tablonun kopyasını çıkar: bk_20261214_<tablo adı>
do $$
declare
  t text;
  n bigint;
begin
  foreach t in array array['krax_users','user_profiles','krax_chat','operator_messages','krax_jobs']
  loop
    if exists (select 1 from information_schema.tables
                where table_schema = 'public' and table_name = t) then
      execute format('create table if not exists public.bk_20261214_%s as select * from public.%I', t, t);
      execute format('select count(*) from public.bk_20261214_%s', t) into n;
      raise notice 'kopya hazır: % -> % satır', t, n;
    else
      raise notice 'tablo yok, atlandı: %', t;
    end if;
  end loop;
end $$;

-- 3) Kopyalar dışarıya kapalı olsun (API'den okunamasın).
do $$
declare
  t text;
begin
  foreach t in array array['krax_users','user_profiles','krax_chat','operator_messages','krax_jobs']
  loop
    if exists (select 1 from information_schema.tables
                where table_schema = 'public' and table_name = 'bk_20261214_' || t) then
      execute format('alter table public.bk_20261214_%s enable row level security', t);
      execute format('revoke all on public.bk_20261214_%s from anon, authenticated', t);
    end if;
  end loop;
end $$;

-- 4) Depodaki dosya sayısı (bir yere yaz).
select bucket_id, count(*) as dosya
  from storage.objects
 where bucket_id in ('atolye-dosyalar', 'krax-chat-files')
 group by bucket_id
 order by bucket_id;
