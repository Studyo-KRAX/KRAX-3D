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


## 6. Karar: yeni giriş yöntemi e-posta + şifre

Kullanıcı onayı: 2026-12-13 tarihinde e-posta ve şifre ile giriş tercih edildi.

### 6.1 Hedef akış

- Kimlik doğrulama yalnız Supabase Auth üzerinden yapılır; istemcide PIN karşılaştırması oturum açma yöntemi olmaktan çıkar.
- Kullanıcı e-posta ve şifresini girer; uygulama Auth access/refresh oturumunu kullanır.
- Uygulama açılışında mevcut oturum `getSession()` ile yüklenir; çıkışta `signOut()` çağrılır.
- Şifre sıfırlama yalnız Supabase Auth e-posta akışıyla yapılır. Yerel yedek kod üretme/doğrulama akışı kaldırılır.
- Kullanıcı profili, eski yerel kullanıcı kaydıyla güvenli ve açık bir Auth UID eşlemesi üzerinden bağlanır.
- Yetki kararı istemciden gelen rol alanına göre verilmez. Admin/operatör rolü sunucu tarafında korunan üyelik kaynağından okunur ve RLS tarafından doğrulanır.
- E-posta doğrulaması ve parola politikası Supabase Auth ayarlarında yapılandırılır; redirect URL'leri yalnız doğrulanmış uygulama alan adlarıyla sınırlandırılır.

### 6.2 Hesap geçişi — veri koruma

- Eski kullanıcı kayıtları, UUID'ler, sohbet mesajları, iş/proje verileri ve Storage nesneleri korunur.
- PIN hiçbir koşulda Auth parolası olarak içe aktarılmaz; PIN düz metin alanları da yeni akışta kullanılmaz.
- Her kullanıcıya doğrulanmış e-posta üzerinden hesap daveti/şifre belirleme veya parola sıfırlama akışı sağlanır. Auth hesabı olmayan kullanıcı için güvenli davet oluşturulmadan erişim açılmaz.
- Auth UID ile eski kullanıcı kaydı arasındaki ilişki açıkça onaylanmış eşleme tablosunda tutulur; e-posta benzerliği tek başına eşleme veya rol atama nedeni değildir.
- E-postası olmayan, tekrarlanan e-posta kullanan, sahipliği belirsiz veya eski yönetici kaydı doğrulanamayan hesaplar beklemeye alınır; otomatik birleştirme yapılmaz.
- İlk yönetici hesabı güvenli biçimde doğrulanıp atanana kadar admin yetkisi hiçbir kullanıcıya otomatik verilmez.

### 6.3 Uygulama kodu için aşamalı plan

1. Giriş formunu e-posta/şifre alanlarına geçir; kullanıcı seçme listesini kimlik doğrulama arayüzünden çıkar.
2. Supabase Auth istemcisini ekle; oturum yenileme, yükleme, hata ve çıkış durumlarını ele al.
3. Auth callback / parola belirleme sayfasını ve yalnız Auth tabanlı parola sıfırlamayı ekle.
4. PIN karşılaştırma, PIN sıfırlama, PIN'i profile yazma/okuma ve yerel reset-code işlevlerini devre dışı bırak.
5. Yetki kontrollerini Auth UID + sunucu kontrollü üyelik üzerinden yap; `activeUser.role` değerini tek başına güven kaynağı olarak kullanma.
6. REST yardımcılarını gerçek oturum JWT'si ile çalıştır; anon anahtarını yalnız public client key olarak kullan.
7. Sohbet, profil ve dosya isteklerini RLS ile uyumlu hale getir; dosyaları private bucket/signed URL aşamasına geçirirken eski dosya URL/path değerlerini koru.
8. Eski yerel kullanıcı verisini silmeden, kontrollü eşleme ve geri dönüş süresi boyunca salt okunur uyumluluk katmanı tut.
9. Her aşamayı izole test projesi veya test Auth kullanıcılarıyla doğrula.

### 6.4 Uygulama öncesi gerekli doğrulamalar

Aşağıdakiler netleşmeden Auth kullanıcılarını oluşturma, davet gönderme, canlı RLS/GRANT veya Storage değişikliği yapılmaz:
- Her mevcut kullanıcı için benzersiz ve erişilebilir e-posta var mı?
- Mevcut admin hesabının e-posta adresi ve gerçek hesap sahibi kim?
- Supabase Auth'ta aynı e-postalarla önceden açılmış hesaplar var mı?
- Auth UID eşleme tablosunun adı/kolonları ve mevcut kayıtlarla ilişki nasıl doğrulanacak?
- Uygulamanın gerçek üretim redirect URL'leri ve Supabase Auth e-posta şablonu/SMTP ayarları nedir?

### 6.5 Şu anki işlem sınırı

Bu karar yalnız hedef giriş yöntemini belirler. Henüz Auth kullanıcıları oluşturulmadı, e-posta gönderilmedi, Supabase Auth ayarı değiştirilmedi, uygulama giriş kodu değiştirilmedi ve canlı veritabanına yazma yapılmadı. Bunlar test planı ve kullanıcı eşleme listesi gösterildikten sonra ayrı adımlardır.


### 6.6 E-posta uygunluğu — kullanıcı teyidi

Kullanıcı, mevcut yönetici ve operatörlerin her birinin kendisine ait ve erişebildiği benzersiz bir e-posta adresi bulunduğunu teyit etti (2026-12-13). Bu, Auth geçişi için gerekli ön koşullardan birini karşılar; e-posta adresleri veya hesap sahipliği bu konuşmada paylaşılmadı ve tahmin edilmeyecek.

**Henüz doğrulanmamış:** Bu e-posta adresleriyle Supabase Auth'ta önceden hesap bulunup bulunmadığı. Mevcut Supabase bağlantısında Auth kullanıcılarını listeleyen yönetim aracı görünmediğinden bu durum doğrulanmış sayılmıyor. Uygulama/SQL tarafında Auth kullanıcılarını doğrudan sorgulayarak gizli verileri açığa çıkarma yoluna gidilmeyecek; Supabase Dashboard Auth Users üzerinden yetkili proje yöneticisi bu kontrolü yapabilir.
