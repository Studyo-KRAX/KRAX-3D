# KRAX 3D — Kimlik, Yetki ve Veri Akışı İncelemesi

Tarih: 2026-12-13  
Dal: `security/supabase-hardening`  
Kapsam: Yalnızca kaynak kod incelemesi. Canlı Supabase'e sorgu veya değişiklik yapılmadı.

## 1. Kritik bulgular

### 1.1 Giriş bir kimlik doğrulama sistemi değil
- `doLogin()` kullanıcının PIN'ini tarayıcıda `KRAX_USERS` dizisiyle karşılaştırıyor.
- Aktif kullanıcı `localStorage` içindeki `krax-active-user-v1` anahtarına yazılıyor.
- Rol ve kullanıcı kimliği istemci tarafından seçilebilir/değiştirilebilir; sunucunun doğruladığı Supabase Auth oturumu yok.
- Varsayılan yönetici PIN'i `1453` kaynak kodunda ve yönetici başlangıç kayıtlarında hâlâ mevcut.
- Bu nedenle yalnızca arayüzde yönetici alanlarını gizlemek yetkilendirme sağlamaz.

### 1.2 PIN'ler buluta ve tarayıcı depolamasına yazılıyor
- PIN, `user_profiles.settings.pin` alanına düz metin olarak gönderiliyor.
- `krax_users` ile `user_profiles` eşlemesi e-posta, `mail:` öneki, yerel ID ve cloud UUID üzerinden tahminî biçimde yapılıyor.
- Yönetici PIN sıfırlama akışı yeni PIN'i ekranda gösteriyor.
- Şifre sıfırlama yedek kodu ve doğrulama bayrağı `localStorage` içinde tutuluyor; bu, sunucu tarafından doğrulanan tek kullanımlık bir akış değil.

### 1.3 İstemci anon/publishable anahtarıyla geniş REST işlemleri yapıyor
- `atolyeSupaFetch()` bütün isteklerde publishable/anon anahtarı Bearer token olarak kullanıyor.
- Profil, kullanıcı, sohbet ve dosya işlemleri için gerçek kullanıcı JWT'si kullanılmıyor.
- `user_profiles` listesi geniş kapsamlı okunuyor; PIN senkronu da aynı tablodan yapılıyor.
- Uygulama başlangıcında bulut kullanıcıları ve sohbetler otomatik çekiliyor.

### 1.4 Sohbet ve dosya erişimi kullanıcı oturumuna bağlı değil
- `krax_chat` kayıtları `from_user` / `to_user` değerlerini istemciden alıyor.
- `operator_messages` benzer şekilde istemci tarafından oluşturuluyor.
- İki Storage bucket'ı public URL ile kullanılıyor: `krax-chat-files` ve `atolye-dosyalar`.
- Sohbet dosyaları yerel kullanıcı ID'si ve mesaj ID'sinden türetilen yola yükleniyor; bu yol Supabase Auth UID veya doğrulanmış üyelik ilişkisi değil.
- Private bucket geçişi öncesinde eski mesajlardaki dosya URL/path verileri korunarak signed URL çözümlemesi eklenmeli.

### 1.5 İş tablosu uyuşmazlığı
- Uygulama `krax_jobs` tablosunu kontrol ediyor, okuyor ve yazıyor.
- Canlı ön kontrolde `public.krax_jobs` bulunmadı.
- İşlerin gerçek şema/kolon ve kullanım durumu doğrulanmadan tablo oluşturulmamalı veya uygulama bulut senkronu zorlanmamalı.

## 2. Korunması gereken mevcut veri ve uyumluluk

- `krax_users`, `user_profiles`, `krax_chat`, `operator_messages` kayıtları yerinde kalmalı.
- Mesaj ID'leri, kullanıcı ID'leri, zaman damgaları, mesaj metni ve mevcut dosya URL/path değerleri değiştirilmemeli.
- Yerel `localStorage` verileri Auth geçişi tamamlanana kadar silinmemeli; geçişte dışa aktarım/geri yükleme ve çakışma çözümü bulunmalı.
- Mevcut `krax_users.id` UUID'si ile `user_profiles.user_id` text anahtarı otomatik olarak Auth UID kabul edilmemeli.
- Kullanıcı eşlemesi için doğrulanmış e-posta tek başına yeterli kabul edilmemeli; aynı e-posta/tekrarlı kayıt ve yönetici sahipliği elle doğrulanmalı.
- Canlı `krax_jobs` yok; bu nedenle iş verisinin tek kaynağının yerel depolama olup olmadığı ayrıca doğrulanmalı.

## 3. Önerilen geçiş sırası

1. **Yedek ve envanter:** Tablo dışa aktarımı, Storage nesne metadata/path envanteri ve geri yükleme provası. Mesaj içerikleri veya dosya içerikleri bu aşamada uygulama loglarına yazılmamalı.
2. **Auth eşlemesi:** Her mevcut kullanıcı için Supabase Auth UID eşleme tablosu tasarla. Eski kimlikleri koru; yeni UID'yi ayrı alanda ilişkilendir. Otomatik e-posta eşlemesini tek başına yetki kaynağı yapma.
3. **Yetki kaynağı:** Yönetici/operatör/atölye üyeliğini istemcinin değiştiremeyeceği sunucu kontrollü alana taşı. JWT `user_metadata` alanını rol kaynağı olarak kullanma.
4. **Uygulama Auth geçişi:** Supabase Auth oturum açma/yenileme/çıkış; mevcut PIN'leri kimlik doğrulama amacıyla kullanmayı bırak. PIN alanlarını Auth parolası olarak otomatik taşımak veya düz metin kopyalamak yok.
5. **Tablo RLS:** Profil sahibi, sohbetin gönderen/alıcı tarafı ve doğrulanmış atölye yöneticisi için ayrı SELECT/INSERT/UPDATE/DELETE kuralları. Rol ve taraf denetimi sunucuda yapılmalı.
6. **GRANT daraltma:** Her tablo ve Storage işlemi için gereken en düşük ayrıcalığı belirle; TRUNCATE/REFERENCES/TRIGGER gibi gereksiz ayrıcalıkları kaldır.
7. **Storage:** Önce authenticated signed URL yükleme/indirme kodu; eski public URL'ler için geçiş uyumluluğu. Sonra nesne sahipliği/mesaj ilişkisi doğrulanarak bucket'ları private yap.
8. **İşler senkronu:** Canlı tabloda bulunmayan `krax_jobs` için ayrı karar; veri kaynağı ve şema doğrulanmadan otomatik migration yok.
9. **Test:** İki farklı kullanıcı, operatör/yönetici, anonim istemci, eski PWA, sohbet, dosya, çevrimdışı yerel kullanım ve veri birleştirme testleri.

## 4. Bu aşamada güvenli olmayan varsayımlar

Aşağıdakiler doğrulanmadan üretim kodu veya migration tamamlanamaz:
- Her kullanıcının doğrulanmış e-posta adresi ve Auth hesabı var mı?
- Yönetici hesabının gerçek sahibi hangi mevcut kayıt?
- Operatörlerin aynı atölye kapsamındaki görünürlük sınırları nedir?
- `krax_chat` ile `operator_messages` aynı mesaj akışının iki farklı sürümü mü, yoksa farklı özellikler mi?
- Dosya nesnelerinin mevcut path'leri hangi kullanıcı/mesaj/atölye kaydına bağlı?
- `krax_jobs` verisi yalnızca yerel `appState.jobs` içinde mi tutuluyor?

## 5. Onay ve uygulama sınırı

Bu inceleme yalnızca kaynak koddan yapılmıştır. Henüz:
- PIN/Auth kodu değiştirilmedi,
- canlı SQL çalıştırılmadı,
- RLS/GRANT/Storage ayarı değiştirilmedi,
- veri veya dosya silinmedi,
- ana dala, PR'a veya üretim dağıtımına dokunulmadı.

Bir sonraki uygulama işi, bu bulgulara dayanarak Auth geçişini yerel/izole testlerle hazırlamak ve kullanıcı eşlemesi belirsiz noktaları açıkça çözmektir. Canlı migration için kesin SQL, etkilenecek policy/grant/bucket listesi ve geri alma planı ayrıca sunulacak; bunlar gösterilmeden canlıya uygulanmayacaktır.
