-- ============================================================================
-- KRAX 3D — Geri alma (YALNIZCA sorun çıkarsa)
-- Geçişi eski hâline döndürür: anon yetkileri ve public bucket'lar geri gelir.
-- Veri silmez. ADIM 2'den sonra uygulama çalışmıyorsa bunu çalıştır.
-- ============================================================================

begin;

-- 1) Bucket'ları tekrar public yap.
update storage.buckets
   set public = true
 where id in ('atolye-dosyalar', 'krax-chat-files');

-- 2) Yeni depo politikalarını kaldır, eski geniş politikayı geri koy.
drop policy if exists krax_files_select on storage.objects;
drop policy if exists krax_files_insert on storage.objects;
drop policy if exists krax_files_update on storage.objects;
drop policy if exists krax_files_delete on storage.objects;

drop policy if exists krax_chat_files_all on storage.objects;
create policy krax_chat_files_all on storage.objects
  for all to anon, authenticated
  using (bucket_id = 'krax-chat-files')
  with check (bucket_id = 'krax-chat-files');

-- 2b) Operatör görünümünü kaldır (eski hâlde yoktu).
drop view if exists public.krax_operators;

-- 3) Tablolarda anon yetkisini geri ver.
grant select, insert, update, delete on public.krax_users        to anon;
grant select, insert, update, delete on public.user_profiles     to anon;
grant select, insert, update, delete on public.krax_chat         to anon;
grant select, insert, update, delete on public.operator_messages to anon;

-- 4) Eski geniş politikaları geri koy.
drop policy if exists krax_users_select on public.krax_users;
drop policy if exists krax_users_insert on public.krax_users;
drop policy if exists krax_users_update on public.krax_users;
drop policy if exists krax_users_delete on public.krax_users;
drop policy if exists krax_users_all    on public.krax_users;
create policy krax_users_all on public.krax_users
  for all to anon, authenticated using (true) with check (true);

drop policy if exists user_profiles_select on public.user_profiles;
drop policy if exists user_profiles_insert_self on public.user_profiles;
drop policy if exists user_profiles_update_self on public.user_profiles;
drop policy if exists user_profiles_delete_admin on public.user_profiles;
drop policy if exists user_profiles_all    on public.user_profiles;
create policy user_profiles_all on public.user_profiles
  for all to anon, authenticated using (true) with check (true);

drop policy if exists krax_chat_select on public.krax_chat;
drop policy if exists krax_chat_insert on public.krax_chat;
drop policy if exists krax_chat_update on public.krax_chat;
drop policy if exists krax_chat_delete on public.krax_chat;
drop policy if exists krax_chat_all    on public.krax_chat;
create policy krax_chat_all on public.krax_chat
  for all to anon, authenticated using (true) with check (true);

drop policy if exists operator_messages_select on public.operator_messages;
drop policy if exists operator_messages_insert on public.operator_messages;
drop policy if exists operator_messages_update on public.operator_messages;
drop policy if exists operator_messages_delete on public.operator_messages;
drop policy if exists operator_messages_all    on public.operator_messages;
create policy operator_messages_all on public.operator_messages
  for all to anon, authenticated using (true) with check (true);

commit;
