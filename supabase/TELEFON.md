# Telefondan uygulama rehberi

Bu rehber yalnızca Supabase panelini kullanır. Bilgisayar gerekmez.
Toplam süre: yaklaşık 15 dakika.

## Önce oku: sıra önemli

1. **Site güncel olmalı.** Migration, uygulamanın **v108 veya üstü** sürümüyle çalışır.
   Canlı site artık **v2.21.22 (v127)**. Kontrol: siteyi aç, Ayarlar → sürüm yazısı.
2. **SQL sonra.** Migration'ı site eski sürümdeyken çalıştırırsan sohbet, ayar ve
   dosya senkronu herkes için durur.
3. **Bugünkü açık:** anon anahtarla `user_profiles` tablosu okunabiliyor.
   Bu tablodaki `settings.pin` alanında yönetici PIN'i (1453) düz metin duruyor.
   Migration bu açığı kapatır. O yüzden 1–3 arası adımları erteleme.
4. Migration'dan sonra kullanıcılar Ayarlar → **Güvenli Giriş** ile e-posta ve
   parola girip oturum açar. PIN girişi cihazda çalışmaya devam eder.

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

**Ne görmelisin:** 4 satırlı bir tablo. Sayılar önemli değil, 4 tablo da görünmeli.
Bugünkü durum: 1 profil (`admin`), diğer tablolar boş.

## ADIM 1 — Yedek

1. Şu adresi aç, tümünü kopyala:
   `https://raw.githubusercontent.com/Studyo-KRAX/KRAX-3D/ana/supabase/telefon-yedek.sql`
2. SQL Editor'e yapıştır → **RUN**.

**Ne görmelisin:**
- Sonuç tablosunda 4 tablo ve satır sayıları.
- Messages bölümünde `kopya hazır: krax_users -> N satır` gibi satırlar.
- En altta bucket ve dosya sayısı.

**Sayıları kaydet:** ekran görüntüsü al. ADIM 3'te aynı sayılar görünmeli.

Kopyalar `bk_20261214_*` tablolarında durur. Bunlar yalnızca veridir, dosyaları
kapsamaz. Asıl yedek için bilgisayarda `pg_dump` kullan (BACKUP.md).

## ADIM 2 — Migration (tek işlem)

1. Şu adresi aç:
   `https://raw.githubusercontent.com/Studyo-KRAX/KRAX-3D/ana/supabase/migrations/20261214_security_hardening.sql`
2. Sayfada tümünü seç, kopyala (yaklaşık 410 satır).
3. SQL Editor'de **yeni sorgu** aç, yapıştır → **RUN**.

Dosya `begin;` ile başlar, `commit;` ile biter. Hata olursa hiçbir şey değişmez.

**Ne görmelisin:** yeşil **Success. No rows returned**.

**Hata görürsen:** hiçbir değişiklik uygulanmadı. Hata metnini bana gönder.

## ADIM 3 — Kontrol

1. Şu adresi aç, kopyala:
   `https://raw.githubusercontent.com/Studyo-KRAX/KRAX-3D/ana/supabase/telefon-dogrulama.sql`
2. SQL Editor'e yapıştır → **RUN**. Her sorgu ayrı sonuç verir.

**Ne görmelisin:**
- **A)** Politikalar: rol sütununda yalnız `{authenticated}`. `anon` yok.
- **B)** Anon yetkisi: **boş sonuç**. Satır varsa dur.
- **C)** Bucket'lar: iki satır, `public` = `false`.
- **D)** `toplam` = profildeki kayıt sayısı. `eslesmeyen` 1 olabilir (eski `admin` satırı).
- **E)** Satır sayıları ADIM 1 ile aynı.
- **F)** `trg_krax_protect_profile_role` trigger'ı görünmeli.
- **G)** Depo politikaları: `krax_files_select`, `krax_files_insert`,
  `krax_files_update`, `krax_files_delete` görünmeli.
- **H)** Operatör görünümü: 6 sütun görünmeli (`user_id`, `full_name`, `role`,
  `email`, `avatar_url`, `updated_at`). `settings` ve `auth_id` olmamalı.

## ADIM 4 — Yönetici hesabı (yeni adım, atlanmaz)

Bu adım olmadan e-posta ile giriş yapan hesap **Operatör** rolünde kalır ve
yönetici menüleri görünmez.

1. Dashboard → **Authentication** → **Users** → **Add user** → **Create new user**.
2. Kendi e-postanı ve güçlü bir parola yaz. **Auto Confirm User** kutusunu işaretle.
   (İşaretlemezsen Supabase onay e-postası ister; e-posta gelmezse giriş olmaz.)
3. **Create user**.
4. Şu adresi aç, kopyala:
   `https://raw.githubusercontent.com/Studyo-KRAX/KRAX-3D/ana/supabase/telefon-admin.sql`
5. Dosyanın **başında** ve sonda geçen `EPOSTA_BURAYA@ornek.com` yazısını
   kendi e-postanla değiştir (2 yerde).
6. SQL Editor'e yapıştır → **RUN**.

**Ne görmelisin:** sonuçta 1 satır, `rol` = `Yönetici`, `bagli` = `true`.
Satır yoksa e-posta yazımı yanlıştır; düzelt ve tekrar çalıştır.

## ADIM 5 — Uygulamada dene

1. Siteyi aç: `https://krax-3d.vercel.app`
2. Ayarlar → **Güvenli Giriş** → e-posta ve parola ile giriş yap.
3. Sohbet mesajı gönder, bir dosya yükle, dosyayı aç.
4. Sayfayı yenile: oturum duruyor mu bak.

**Ne görmelisin:** "Güvenli oturum: e-posta" yazısı, isim rozetinde `Yönetici`,
mesaj gönderimi, dosya açılışı.

Dosya indirme adresi 7 gün geçerlidir (imzalı adres). Süresi geçerse yeniden yükle.

## Sorun olursa — geri alma

Şu dosyayı çalıştır, eski açık kurallar geri gelir ve operatör görünümü
kaldırılır. Veri silinmez:
`https://raw.githubusercontent.com/Studyo-KRAX/KRAX-3D/ana/supabase/telefon-geri-al.sql`

## Bittiğinde

Bana "yaptım" yaz. Ben kendi tarafımdan anon anahtarla kontrol ederim:
`user_profiles` artık dışarıdan okunamıyor mu, PIN sızdı mı. Sonucu sana yazarım.

## Yedek tablolarını silme

`bk_20261214_*` tabloları yer kaplar. Her şey çalıştıktan ve birkaç gün geçtikten
sonra silebilirsin:

```sql
drop table if exists public.bk_20261214_krax_users;
drop table if exists public.bk_20261214_user_profiles;
drop table if exists public.bk_20261214_krax_chat;
drop table if exists public.bk_20261214_operator_messages;
```
