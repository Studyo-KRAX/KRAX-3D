# KRAX 3D — Yedekleme ve Geri Yükleme Planı

> Telefondan yapıyorsan `supabase/TELEFON.md` dosyasını kullan. Adımlar orada tek tek yazılı.

Güvenlik geçişi **uygulanmadan önce** bu adımlar tamamlanmalıdır.
Hiçbir adım veri silmez.

## 1. Veritabanı yedeği

Supabase Dashboard → **Database → Backups** ile günlük yedeğin olduğunu doğrula.
Ek olarak tam bir `pg_dump` al (bağlantı dizesi Dashboard → Project Settings → Database):

```bash
pg_dump "postgresql://postgres.[REF]:[PAROLA]@aws-0-[BOLGE].pooler.supabase.com:5432/postgres" \
  --no-owner --no-privileges --clean --if-exists \
  -f krax-backup-$(date +%Y%m%d-%H%M).sql
```

Yalnızca veri:

```bash
pg_dump "$DATABASE_URL" --data-only --inserts -f krax-data-$(date +%Y%m%d).sql
```

Yedek dosyasını repo dışında, şifreli bir yerde sakla. Anahtar/parola commit etme.

## 2. Storage yedeği

Dashboard → Storage → `atolye-dosyalar` ve `krax-chat-files` → tüm nesneleri indir.
Bu iki bucket private yapılmadan önce içerik listesini kaydet:

```sql
select bucket_id, name, owner, created_at, updated_at
  from storage.objects
 where bucket_id in ('atolye-dosyalar', 'krax-chat-files')
 order by bucket_id, name;
```

## 3. Mevcut durum sayımı (karşılaştırma için)

```sql
select 'krax_users' as t, count(*) from public.krax_users
union all select 'user_profiles', count(*) from public.user_profiles
union all select 'krax_chat', count(*) from public.krax_chat
union all select 'operator_messages', count(*) from public.operator_messages;
```

Bu sayıları kaydet. Geçiş sonrası aynı sayılar görülmelidir.

## 4. Geri yükleme testi (önerilir)

1. Ayrı bir Supabase projesi (staging) aç.
2. `pg_restore` veya SQL dosyasını staging projesine yükle.
3. Sayımları ve birkaç sohbet satırını karşılaştır.
4. Uygulamayı staging URL'si ile aç, giriş ve sohbeti dene.

## 5. Geçiş sonrası doğrulama

```sql
select count(*) from public.user_profiles where auth_id is null; -- eşleşmeyen profil
select id, public from storage.buckets where id in ('atolye-dosyalar','krax-chat-files');
select tablename, policyname, cmd from pg_policies
 where schemaname = 'public'
   and tablename in ('krax_users','user_profiles','krax_chat','operator_messages');
```

## 6. Geri alma

- Politika değişiklikleri: migration dosyasının sonundaki rollback notları.
- Bucket public ayarı: `update storage.buckets set public = true where id in (...)`.
- Tam geri dönüş: Dashboard yedeği veya `psql < krax-backup.sql`.

`auth_id` kolonu ve trigger'lar veri silmez; geri alma sırasında kalabilir.
