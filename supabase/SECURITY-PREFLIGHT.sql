-- KRAX 3D — Salt okunur Supabase güvenlik ön kontrolü
-- YALNIZCA SELECT sorguları içerir. Veri/şema/policy/bucket değiştirmez.
-- Kullanıcı canlı Supabase'de çalıştırmayı ayrıca onaylamadan bu dosyayı çalıştırmayın.
-- Çıktıları güvenlik incelemesi için paylaşmadan önce e-posta ve özel değerleri maskeleyin.

-- 1) Beklenen tabloların varlığı, RLS durumu ve yaklaşık satır sayısı
WITH wanted(table_name) AS (
  VALUES
    ('krax_users'),
    ('krax_jobs'),
    ('krax_chat'),
    ('user_profiles'),
    ('operator_messages')
)
SELECT
  w.table_name,
  (c.oid IS NOT NULL) AS exists_in_public,
  COALESCE(c.relrowsecurity, false) AS rls_enabled,
  COALESCE(c.relforcerowsecurity, false) AS rls_forced,
  CASE WHEN c.oid IS NULL THEN NULL ELSE GREATEST(c.reltuples, 0)::bigint END AS estimated_rows
FROM wanted w
LEFT JOIN pg_namespace n ON n.nspname = 'public'
LEFT JOIN pg_class c ON c.relnamespace = n.oid AND c.relname = w.table_name
ORDER BY w.table_name;

-- 2) Mevcut sütunlar ve veri tipleri
SELECT table_name, ordinal_position, column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('krax_users','krax_jobs','krax_chat','user_profiles','operator_messages')
ORDER BY table_name, ordinal_position;

-- 3) Mevcut RLS politikaları (komut/koşullar dahil)
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies
WHERE (schemaname = 'public'
       AND tablename IN ('krax_users','krax_jobs','krax_chat','user_profiles','operator_messages'))
   OR (schemaname = 'storage' AND tablename = 'objects')
ORDER BY schemaname, tablename, policyname;

-- 4) Tablo izinleri (GRANT'ler)
SELECT table_name, grantee, privilege_type, is_grantable
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND table_name IN ('krax_users','krax_jobs','krax_chat','user_profiles','operator_messages')
ORDER BY table_name, grantee, privilege_type;

-- 5) Storage bucket erişim ayarları (dosya isimlerini listelemez)
SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets
WHERE id IN ('krax-chat-files','atolye-dosyalar')
ORDER BY id;

-- 6) İlgili tablolardaki indeksler ve trigger isimleri
SELECT schemaname, tablename, indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename IN ('krax_users','krax_jobs','krax_chat','user_profiles','operator_messages')
ORDER BY tablename, indexname;

SELECT event_object_schema, event_object_table, trigger_name, action_timing, event_manipulation
FROM information_schema.triggers
WHERE event_object_schema = 'public'
  AND event_object_table IN ('krax_users','krax_jobs','krax_chat','user_profiles','operator_messages')
ORDER BY event_object_table, trigger_name;
