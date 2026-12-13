# KRAX 3D — Auth Uygulama Kapıları ve Kod Bağımlılıkları

Tarih: 2026-12-13  
Dal: `security/supabase-hardening`  
Durum: Uygulama öncesi teknik kapı belgesi. Bu belge kodu veya canlı sistemi değiştirmez.

## 1. Bu incelemede doğrulanan mevcut kod davranışı

Kaynak: `index.html` (yalnızca güvenlik geliştirme dalı).

- Giriş formu `inpLoginUser` kullanıcı listesinden bir kayıt seçiyor ve `inpLoginPin` PIN alanını kullanıyor.
- `doLogin()` PIN'i tarayıcıdaki `KRAX_USERS` kaydıyla karşılaştırıyor; Supabase Auth oturumu oluşturmuyor.
- `setActiveUser()` rolü ve kullanıcı kimliğini istemci nesnesinden alıp `localStorage` içine yazıyor.
- `loadUsers()` kayıtlı yerel kullanıcıyı ve aktif kullanıcıyı yükleyebiliyor; boş veri halinde varsayılan yönetici kaydı oluşturuyor.
- `pullUserPinsFromProfiles()` `user_profiles.settings.pin` alanını okuyup yerel kullanıcı PIN'lerini güncelliyor.
- `pushUserPinsToProfiles()` PIN değerlerini `user_profiles.settings` alanına yazabiliyor.
- `startCloudSync()` açılışta kullanıcı ve sohbet senkronunu başlatıyor.
- `atolyeSupaFetch()` ve diğer REST yardımcıları publishable anahtarı Authorization Bearer olarak kullanıyor; doğrulanmış kullanıcı access token'ı ile bağlanmış değiller.
- Yönetici/operatör görünümü ve bazı işlemler `activeUser.role` değerine dayanıyor.

## 2. Neden mevcut giriş fonksiyonunu doğrudan değiştirmiyoruz?

Sadece `doLogin()` fonksiyonunu Auth ile değiştirmek, uygulamanın geri kalanındaki güven sınırını düzeltmez. Rol, kullanıcı kimliği, profil yazma, sohbet göndereni/alıcı ve dosya erişimi istemci kaynaklı kalırsa kullanıcı kendi kimliğini veya rolünü taklit edebilir.

Bu nedenle Auth geçişi aşağıdaki bütün parçalar birlikte hazır olmadan etkinleştirilmeyecek:
1. Supabase Auth oturumu: giriş, mevcut oturumu yükleme, yenileme, çıkış ve parola kurtarma.
2. Eski KRAX kaydı ↔ Auth UID eşlemesi: eski UUID/text ID'ler korunarak, sahiplik kanıtı ve sunucu tarafı doğrulama ile.
3. Yetki kaynağı: rol ve atölye üyeliği istemcinin değiştiremeyeceği sunucu kontrollü kaynaktan alınmalı.
4. Veri erişimi: REST istekleri gerçek Auth JWT'si ile yapılmalı; RLS her kayıt için kullanıcı/atölye kapsamını doğrulamalı.
5. Eski PIN akışının kapatılması: PIN okuma/yazma, yedek kod, PIN ile parola sıfırlama ve varsayılan yönetici PIN'i güvenli geçişten sonra kaldırılmalı.
6. Veri uyumluluğu: mevcut mesajlar, dosya path'leri, kullanıcı ID'leri ve çevrimdışı yerel veriler korunmalı.

## 3. Uygulama sırası

### A. İzole test temeli
- Canlı proje yerine izole Supabase test ortamı kullanılmalı.
- Gerçek çalışan e-postaları, parolaları veya kullanıcı verileri Git'e ya da test loglarına yazılmamalı.
- Testte en az iki operatör, bir yönetici ve anonim istemci bulunmalı.

### B. Kimlik doğrulama katmanı
- Auth giriş/çıkış ve oturum yaşam döngüsü hazırlanmalı.
- Auth oturumu bulunmayan kullanıcı korumalı veri işlemlerine erişememeli.
- Kullanıcı metadata alanları rol/yetki kaynağı yapılmamalı.

### C. Eski kimlik eşleme ve yetki
- Eski kayıtlar silinmeden ayrı eşleme tutulmalı.
- E-posta metni tek başına hesap sahipliği veya rol kanıtı sayılmamalı.
- İlk yönetici ayrı ve açık doğrulama olmadan atanamamalı.

### D. Veri erişimi ve sohbet
- Profil, sohbet, duyuru ve Storage akışları gerçek Auth UID + sunucu kontrollü üyelikle korunmalı.
- Özel mesaj yalnız gönderen/alıcı tarafından; atölye mesajı aynı doğrulanmış atölye üyelerince okunmalı.
- Toplu duyuru yalnız doğrulanmış yönetici tarafından gönderilmeli.
- Dosyalar signed URL ve sahiplik/mesaj ilişkisiyle korunmalı; eski path'ler saklanmalı.

## 4. Geçiş kabul testleri

- Anonim istek kullanıcı/profil/sohbet/duyuru verisi okuyamaz veya yazamaz.
- Operatör kendi rolünü yöneticiye çeviremez.
- Operatör başka kullanıcının özel mesajını okuyamaz.
- Farklı atölyenin kullanıcısı mesaj veya dosya göremez.
- Yönetici yalnız kendi atölyesinin duyurularını yönetebilir.
- Operatör duyuru yayınlayamaz.
- Gönderen kimliği istemci payload'ından değil Auth oturumundan alınır.
- Oturum süresi dolduğunda korumalı işlemler reddedilir.
- Mevcut mesaj ID'leri, kullanıcı ID'leri ve dosya path'leri değişmeden kalır.
- Eski PWA/çevrimdışı veri ve senkron çakışması senaryoları test edilir.

## 5. Bu aşamadaki sınır

- `ana` dalına commit/merge yok.
- Canlı Supabase SQL, Auth kullanıcıları, ayarları, RLS, GRANT veya Storage üzerinde değişiklik yok.
- E-posta daveti/parola sıfırlama gönderimi yok.
- Üretim deploy yok.
- Kaynak koddaki PIN akışı henüz değiştirilmedi; bu belge uygulamanın güvenli biçimde nasıl bölümleneceğini tanımlar.

## 6. Bir sonraki teknik adım

İzole test ortamı hazır olmadan ve Auth UID eşleme/rol doğrulama tasarımı test edilebilir hale gelmeden giriş kodunu etkin biçimde değiştirmemek. Önce Auth dokümantasyonuna göre istemci oturum katmanı ve test senaryoları hazırlanmalı; ardından tüm veri erişim yolları birlikte taşınmalı.
