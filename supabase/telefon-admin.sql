-- ============================================================================
-- KRAX 3D — ADIM 4: Yönetici hesabını profile bağla
-- Migration (ADIM 2) çalıştıktan SONRA kullanılır.
--
-- ÖNCE: aşağıdaki 2 satırda geçen  EPOSTA_BURAYA@ornek.com  yazısını
--       kendi giriş e-postanla değiştir. İki yerde geçiyor.
--
-- Neden gerekli: yeni e-posta hesabı açılınca trigger boş bir profil satırı
-- oluşturur ve rolü "Operatör" olur. Yönetici menüleri için rolü çevirmek gerekir.
-- ============================================================================

-- 0) Mevcut profiller (bilgi amaçlı, değişiklik yapmaz)
select user_id, full_name, role, email,
       (auth_id is not null) as auth_bagli
  from public.user_profiles
 order by user_id;

-- 1) Giriş yaptığın hesabın profilini Yönetici yap
begin;

update public.user_profiles p
   set role = 'Yönetici',
       full_name = coalesce(nullif(p.full_name, ''), 'Yönetici')
  from auth.users u
 where p.auth_id = u.id
   and lower(u.email) = lower('EPOSTA_BURAYA@ornek.com');

commit;

-- 2) Kontrol: bagli = 1, rol = Yönetici görünmeli
select p.user_id, p.full_name, p.role, p.email,
       (p.auth_id is not null) as bagli
  from public.user_profiles p
  join auth.users u on u.id = p.auth_id
 where lower(u.email) = lower('EPOSTA_BURAYA@ornek.com');

-- 3) İsteğe bağlı: eski 'admin' profilindeki PIN'i yeni profile taşı
--    (eski satır silinmez; yalnız PIN kopyalanır)
-- update public.user_profiles yeni
--    set settings = coalesce(yeni.settings, '{}'::jsonb) || jsonb_build_object('pin', eski.settings->>'pin')
--   from public.user_profiles eski, auth.users u
--  where eski.user_id = 'admin'
--    and eski.settings ? 'pin'
--    and yeni.auth_id = u.id
--    and lower(u.email) = lower('EPOSTA_BURAYA@ornek.com');
