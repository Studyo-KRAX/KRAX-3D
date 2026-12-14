# Telefondan uygulama rehberi

Bu rehber yalnızca Supabase panelini kullanır. Bilgisayar gerekmez.
Toplam süre: yaklaşık 10 dakika.

## Önce oku: sıra önemli

Migration, uygulamanın **v108 veya üstü** sürümüyle birlikte çalışır.
Canlı site hâlâ **v107** ise önce siteyi güncelle, sonra bu SQL'i çalıştır.
Yoksa sohbet, ayar ve dosya senkronu herkes için durur.

SQL'den sonra kullanıcılar Ayarlar → **Güvenli Giriş (Supabase Auth)** ile
e-posta ve parola girip oturum açmalı. PIN girişi yerelde çalışmaya devam eder.

## ADIM 0 — Ön kontrol (değişiklik yapmaz)

1. Telefondan `https://supabase.com/dashboard` aç, KRAX projesini seç.
2. Sol menü → **SQL Editor** → **New query**.
3. Şunu yapıştır ve **RUN**:

```sql
select 'krax_users' as tablo, count(*) as satir from public.krax_users
union all select 'user_profiles', count(*) from public.user_profiles
union all select 'krax_chat', count(*) from public.krax_chat
union all select 'operator_messages', count(*) from public.operator_messages;
```

**Ne görmelisin:** 4 satırlı bir tablo. Sayılar önemli değil, ama 4 tablo da görünmeli.
Bugünkü durum: 1 profil, diğer tablolar boş. Veri az olduğu için risk düşük.
Tablo görünmüyorsa dur, bana yaz.

## ADIM 1 — Yedek

1. `supabase/telefon-yedek.sql` dosyasını aç, tümünü kopyala.
   Link: `https://raw.githubusercontent.com/Studyo-KRAX/KRAX-3D/security/supabase-hardening-rls/supabase/telefon-yedek.sql`
2. SQL Editor'e yapıştır → **RUN**.

**Ne görmelisin:**
- Sonuç tablosunda 4 tablo ve satır sayıları.
- Messages bölümünde `kopya hazır: krax_users -> N satır` gibi satırlar.
- En altta `bucket_id` ve `dosya` sayısı.

**Sayıları kaydet:** ekran görüntüsü al. Bu sayı ADIM 3'te aynı olmalı.

Kopyalar `bk_20261214_*` adlı tablolarda durur. Bunlar yalnızca veridir,
dosyaları kapsamaz. Asıl yedek için bilgisayarda `pg_dump` kullan (BACKUP.md).

## ADIM 2 — Migration (tek işlem)

1. Şu adresi aç: `https://raw.githubusercontent.com/Studyo-KRAX/KRAX-3D/security/supabase-hardening-rls/supabase/migrations/20261214_security_hardening.sql`
2. Sayfada tümünü seç, kopyala (yaklaşık 380 satır).
3. SQL Editor'de **yeni sorgu** aç, yapıştır → **RUN**.

Dosya `begin;` ile başlar, `commit;` ile biter. Hata olursa hiçbir şey değişmez.

**Ne görmelisin:** yeşil **Success. No rows returned**.

**Hata görürsen:** hiçbir değişiklik uygulanmadı. Hata metnini bana gönder.

## ADIM 3 — Kontrol

1. `supabase/telefon-dogrulama.sql` dosyasını aç, kopyala.
   Link: `https://raw.githubusercontent.com/Studyo-KRAX/KRAX-3D/security/supabase-hardening-rls/supabase/telefon-dogrulama.sql`
2. SQL Editor'e yapıştır → **RUN**. Her sorgu ayrı sonuç verir.

**Ne görmelisin:**
- **A)** Politikalar: rol sütununda yalnız `{authenticated}`. `anon` yok.
- **B)** Anon yetkisi: **boş sonuç**. Satır varsa dur.
- **C)** Bucket'lar: iki satır, `public` = `false`.
- **D)** `toplam` = profildeki kayıt sayısı. `eslesmeyen` genelde 0'dır.
- **E)** Satır sayıları ADIM 1 ile aynı.
- **F)** `trg_krax_protect_profile_role` adlı trigger görünmeli.
- **G)** Depo politikaları: `krax_files_select`, `krax_files_insert`, `krax_files_update`, `krax_files_delete` görünmeli.

## ADIM 4 — Uygulamada dene

1. Siteyi aç: `https://krax-3d.vercel.app`
2. Ayarlar → **Güvenli Giriş** → e-posta ve parola ile giriş yap.
3. Sohbet mesajı gönder, bir dosya yükle, indir.
4. Sayfayı yenile, oturum duruyor mu bak.

**Ne görmelisin:** "Güvenli oturum: e-posta" yazısı, mesaj gönderimi, dosya açılışı.

## Sorun olursa — geri alma

`supabase/telefon-geri-al.sql` dosyasını çalıştır. Eski açık kurallar geri gelir.
Veri silinmez.

Link: `https://raw.githubusercontent.com/Studyo-KRAX/KRAX-3D/security/supabase-hardening-rls/supabase/telefon-geri-al.sql`

## Yedek tablolarını silme

`bk_20261214_*` tabloları yer kaplar. Her şey çalıştıktan ve birkaç gün geçtikten
sonra silebilirsin:

```sql
drop table if exists public.bk_20261214_krax_users;
drop table if exists public.bk_20261214_user_profiles;
drop table if exists public.bk_20261214_krax_chat;
drop table if exists public.bk_20261214_operator_messages;
```
