# KRAX 3D — Eski Anon-Key Bulut Erişiminin Güvenli Durdurulması

Tarih: 2026-12-13
Dal: `security/supabase-hardening`

## Uygulanan kaynak kodu koruması

- Supabase Auth oturumu ve RLS tabanlı erişim tamamlanana kadar `legacyCloudAccessEnabled()` kapalıdır.
- `supaConfigured()` ve `atolyeSupaConfigured()` eski anon/publishable-key REST senkronunu başlatmaz.
- Otomatik kullanıcı/sohbet senkronu, profil/operatör mesajı işlemleri ve eski Storage yüklemeleri bu koruma nedeniyle devre dışı kalır.
- Eski tablo kontrolü de canlı API çağrısı yapmadan kullanıcıya nedenini bildirir.
- Yerel uygulama verileri ve tarayıcı depolaması silinmez veya dönüştürülmez.

## Kullanıcı etkisi

Bu dalın önizlemesinde eski doğrulanmamış bulut senkronu geçici olarak durur. Uygulamanın yerel çalışma akışı devam eder. Mesajların ve profillerin buluta yazıldığı/okunduğu varsayılmamalıdır; mevcut bulut verileri değiştirilmez.

## Yeniden açma şartları

Bu koruma yalnızca aşağıdakilerin tamamı sağlandıktan sonra değiştirilebilir:

1. Supabase Auth e-posta/şifre oturumu ve oturum yenileme kodu tamamlanmış olmalı.
2. İstemci, anon anahtarını kullanıcı JWT'si gibi kullanmamalı; isteklerde gerçek Auth access token kullanılmalı.
3. Kullanıcı/rol/atölye üyeliği için güvenilir UID eşlemesi ve sunucu kontrollü yetki kaynağı kurulmalı.
4. İlgili tablolar ve Storage için en az ayrıcalık ilkesiyle RLS/policy testleri hazırlanmalı.
5. Anonim, kullanıcı A, kullanıcı B ve yönetici senaryoları izole testlerde doğrulanmalı.
6. Eski mesaj, dosya ve yerel veriler için geri dönüş/uyumluluk testleri geçmeli.

## Sınırlar

Bu değişiklik yalnız GitHub geliştirme dalındadır. Canlı Supabase tablolarına, Auth kullanıcılarına, RLS/GRANT ayarlarına, Storage nesnelerine veya üretim dağıtımına dokunulmamıştır. Üretim verisi silinmemiş veya güncellenmemiştir.
