# KRAX 3D — Veri Koruyarak Güvenlik Geçiş Planı

> **Durum:** Taslak / inceleme için. Bu belge canlı Supabase üzerinde hiçbir işlem yapmaz.
> **Çalışma dalı:** `security/supabase-hardening`
> **Korunan dal:** `ana`
> **Canlı veritabanı:** Dokunulmayacak; kullanıcı ayrıca inceleyip onaylamadan SQL çalıştırılmayacak.

## 1. Amaç ve değişmez kurallar

- Mevcut iş, kullanıcı, profil, sohbet ve dosya kayıtları korunacak.
- Mevcut tablolar veya Storage nesneleri silinmeyecek, yeniden oluşturulmayacak.
- `DROP TABLE`, `TRUNCATE`, `CASCADE`, toplu veri temizliği veya kimlikleri değiştiren işlem kullanılmayacak.
- Önce yalnızca eklemeli (additive) şema geçişi ve uygulama uyumluluğu hazırlanacak.
- Anonim erişim ancak yeni kimlik doğrulama akışı ve testleri hazır olduktan sonra kapatılacak.
- Herhangi bir canlı adım öncesinde yedek, geri dönüş adımı ve kullanıcı onayı zorunlu.

## 2. Depoda doğrulanan mevcut durum

İncelenen dosyalar: `index.html`, `supabase/schema.sql`, `supabase/atolye-setup.sql`.

1. `schema.sql` içinde `krax_users`, `krax_jobs`, `krax_chat` tabloları için `anon` ve `authenticated` rollerine herkese açık `FOR ALL` politikaları bulunuyor.
2. `atolye-setup.sql` içinde aynı geniş erişim `user_profiles` ve `operator_messages` için de tanımlı.
3. Uygulamanın içine gömülü `SUPA_SCHEMA_SQL`, `DROP TABLE IF EXISTS public.krax_chat CASCADE` içeriyor. Bu SQL kopyalama akışı **veri kaybı riski nedeniyle kullanılmamalı**. Depodaki ayrı `schema.sql` dosyasında bu DROP komutu bulunmuyor; iki şema kaynağı birbiriyle tutarsız.
4. İki Storage bucket (`krax-chat-files`, `atolye-dosyalar`) herkese açık oluşturuluyor ve geniş Storage politikaları kullanılıyor.
5. İstemci tarafında varsayılan yönetici PIN'i `1453`; kullanıcı PIN'leri `localStorage` ve `user_profiles.settings.pin` üzerinden senkronize ediliyor. PIN, gerçek sunucu tarafı kimlik doğrulaması yerine geçmez.
6. Uygulama Supabase REST çağrılarında tarayıcıdaki publishable/anon anahtarı kullanıyor. Bu anahtarın istemcide bulunması tek başına sır sızıntısı değildir; güvenlik RLS ve doğru oturum doğrulamasına bağlıdır.
7. `krax_users` ile `user_profiles` ayrı amaçlarla kullanılıyor; `krax_chat` ile `operator_messages` de ayrı sohbet akışları. Geçişte tabloları birleştirmek veya yeniden adlandırmak kapsam dışı.
8. Önceki canlı incelemede gerçek şemanın depo SQL'lerinden farklı olduğu ve `krax_jobs` tablosunun canlı durumda bulunmadığı not edilmişti. Bu nedenle aşağıdaki plan, canlı envanter doğrulanmadan çalıştırılabilir migration değildir.

## 3. Önerilen aşamalı geçiş

### Aşama 0 — Dondurma ve yedek

- Canlı SQL ve Storage ayarlarına dokunma.
- Supabase Dashboard üzerinden veritabanı yedeği / dışa aktarımı al.
- Beş ilgili tablonun tam dışa aktarımını ve Storage bucket nesne listesini sakla.
- Tablo sayıları, birincil anahtarlar, sütunlar, indeksler, trigger'lar, view'lar, mevcut RLS politikaları, GRANT'ler ve bucket ayarlarını salt okunur envanter olarak kaydet.
- Yedekten geri yükleme yapılabildiğini doğrulamadan güvenlik geçişine başlama.

### Aşama 1 — Gerçek şema ile eşleştirme

- Canlı şemayı `krax_users`, `krax_jobs`, `krax_chat`, `user_profiles`, `operator_messages` için tek tek doğrula.
- Uygulamanın kullandığı gerçek kolonları ve kimlik biçimlerini canlı şemayla karşılaştır.
- Eksik tablo veya kolon varsa otomatik oluşturma/yeniden kurma yapma; önce mevcut veriyi ve kullanımını eşleştir.
- Eski ve yeni uygulama sürümlerinin aynı anda çalışacağı geçiş penceresini belirle.

### Aşama 2 — Kimlik doğrulamayı uyumlu hale getirme

- Mevcut yerel kullanıcı kayıtlarını ve metin tabanlı `user_id` değerlerini koru.
- Supabase Auth kullanıcıları ile mevcut KRAX kullanıcılarını eşleştirmek için ayrı bir UUID eşleme alanı/tablosu tasarla; mevcut `user_id` alanını yeniden kullanma veya üzerine yazma.
- Uygulamayı Supabase Auth oturumu ile çalışacak şekilde hazırla: oturum açma, yenileme, çıkış ve oturum süresi dolduğunda güvenli davranış.
- Yetki/rol bilgisini kullanıcı tarafından değiştirilebilen `user_metadata` üzerinden belirleme. Yönetici/operatör yetkisini güvenilir sunucu tarafı kaynakta tut.
- Mevcut PIN değerlerini Auth parolası olarak kopyalama. Kullanıcılar kontrollü parola belirleme/sıfırlama akışıyla geçiş yapmalı.
- Yeni Auth akışı test edilmeden anon erişimini kapatma.

### Aşama 3 — RLS ve tablo izinleri

- `anon` için kişisel ve atölye verilerine okuma/yazma erişimini kaldır.
- `authenticated` erişimini yalnızca gerçek kullanıcı kimliği ve atölye üyeliğiyle sınırla.
- Profil: kullanıcı kendi profilini okuyup güncelleyebilir; yönetici görünümü ayrıca doğrulanmış yönetici yetkisine bağlanır.
- Sohbet: kullanıcı yalnızca kendi gönderdiği, kendisine gönderilen veya üyesi olduğu atölyeye yapılan duyuruları görebilir.
- İşler: atölye içindeki işlerin paylaşım modeli korunur; erişim atölye üyeliği üzerinden tanımlanır.
- UPDATE politikalarında hem `USING` hem `WITH CHECK` kullan; kullanıcı kendi sahiplik/rol alanını değiştirememeli.
- `anon` ve `authenticated` rollerinden gereksiz `TRUNCATE` ve geniş tablo yetkilerini kaldır. RLS'nin TRUNCATE işlemini tek başına engellemediğini dikkate al.
- Mevcut tablo adlarını, satır kimliklerini ve kayıtları koru.

### Aşama 4 — Storage'ı özel erişime taşıma

- Önce uygulamayı public URL yerine dosya yolu + oturum doğrulamalı indirme / kısa ömürlü signed URL kullanacak şekilde güncelle.
- Var olan nesne yollarını ve dosyaları aynen koru; dosyaları silme veya yeniden adlandırma.
- `krax-chat-files` ve `atolye-dosyalar` için kullanıcı/atölye üyeliğine dayalı Storage politikalarını test et.
- Uygulama uyumlu hale geldikten sonra bucket'ları private yap. Public URL kullanan eski istemciler için kontrollü geçiş planı uygula.

### Aşama 5 — PIN ve eski SQL akışını kaldırma

- `1453` varsayılan PIN'ini ve istemci tarafında yetki veren PIN kontrolünü kaldır.
- PIN'i `user_profiles.settings` içinde saklama/senkronize etme akışını sonlandır; mevcut ayar JSON'undaki diğer alanları koru.
- Uygulamadaki gömülü `SUPA_SCHEMA_SQL` içinden yıkıcı DROP komutunu kaldır; eski “Şemayı Kopyala” akışını güvenli migration dosyasıyla değiştir.
- Eski istemcilerin önbellekte kalabileceğini hesaba kat; service worker sürümü ve minimum uygulama sürümü kontrollü artırılmalı.

## 4. Test ve kabul ölçütleri

Canlı geçişten önce test ortamında:

- Oturum açmamış istemci hiçbir kullanıcı, iş, sohbet veya dosya verisini okuyamamalı/yazamamalı.
- Kullanıcı A, kullanıcı B'nin özel profilini/mesajını/dosyalarını okuyamamalı veya değiştirememeli.
- Atölye üyeleri yalnızca izin verilen ortak işleri ve duyuruları görebilmeli.
- Operatör yönetici rolü atayamamalı; istemci isteğiyle sahiplik veya rol yükseltememeli.
- Yetkisiz kullanıcı dosya yükleyememeli, listeleyememeli veya indirememeli.
- Var olan tüm kayıt sayıları ve örnek kayıtlar geçiş öncesiyle eşleşmeli.
- KRAX regresyon kontrolleri: ASES maliyet hesapları, tasarım kartları, 3D sahne/kesit/ölçüm, localStorage yedekleme/geri yükleme, PDF ve vitrin.
- Eski PWA önbelleği ve yeni sürümle giriş/iş/sohbet/dosya senaryoları denenmeli.

## 5. Geri dönüş planı

- Her aşama ayrı, küçük ve geri alınabilir migration olarak hazırlanır.
- Önceki politika tanımları ve şema envanteri saklanır.
- Sorun halinde uygulama kodu önceki sürüme alınır; veri silen ters migration kullanılmaz.
- RLS politikaları geri alınacaksa yalnızca kontrollü ve geçici erişim uygulanır; anonim herkese açık CRUD kalıcı çözüm olarak geri getirilmez.
- Yedekten geri yükleme kararı yalnızca veri tutarsızlığı varsa ve kullanıcı onayıyla verilir.

## 6. Canlıya geçiş öncesi zorunlu onay kapısı

Bu belge yalnızca plan ve inceleme içindir. Sonraki teslimatta:
1. Canlı şemayla eşleşen, veri silmeyen migration SQL taslağı,
2. Uygulama kodu değişiklik listesi,
3. Test sonuçları ve geri dönüş adımları
ayrı ayrı gösterilecek.

**Kullanıcı açıkça onaylamadan Supabase SQL Editor'de hiçbir sorgu çalıştırılmayacak, bucket ayarı değiştirilmeyecek ve canlı veri üzerinde işlem yapılmayacak.**


## 7. Kod dalındaki güvenli hazırlık — tamamlananlar

Bu bölüm yalnızca `security/supabase-hardening` dalındaki kaynak dosyaları açıklar; canlı Supabase üzerinde uygulanmış değişiklik değildir.

- Eski uygulama içi şema kopyalama akışı devre dışı bırakıldı. Gömülü `DROP TABLE ... CASCADE` komutu kaldırıldı.
- Eski `supabase/schema.sql` ve `supabase/atolye-setup.sql` kurulum dosyaları, herkese açık CRUD/Storage politikaları nedeniyle çalıştırılamaz uyarı dosyalarına dönüştürüldü.
- `supabase/SECURITY-PREFLIGHT.sql` eklendi. Yalnızca SELECT sorguları içerir; tablo/kolon, RLS, policy, grant, indeks, trigger ve bucket envanterini listeler. Kullanıcı ayrıca onaylamadan canlıda çalıştırılmayacak.
- PWA önbellek sürümü artırıldı; yeni istemci eski HTML/JS önbelleğine takılmasın diye `sw.js` ve uygulama sürümü eşleştirildi.
- Uygulamanın mevcut PIN tabanlı yerel girişinin ve anon anahtarlı REST senkronizasyonunun henüz kaldırılmadığı açıkça not edilmelidir. Bu dal henüz tamamlanmış güvenlik çözümü değildir. Auth eşlemesi ve tablo bazlı RLS politikaları, canlı şema envanteri olmadan güvenli şekilde tamamlanamaz.

## 8. Şu an bekleyen işler

1. Kullanıcının ayrıca onayıyla salt okunur ön kontrol sorgularının canlı şemaya karşı çalıştırılması ve sonuçların incelenmesi.
2. Supabase Auth kullanıcı eşlemesi ve güvenilir yönetici/atölye üyeliği modelinin kesinleştirilmesi.
3. Mevcut satır kimliklerini ve dosya yollarını koruyan, gerçek şemaya özel migration taslağının hazırlanması.
4. Uygulama kodunun Auth oturumu ve kısa ömürlü signed URL'lere taşınması.
5. Test ortamında RLS/Storage izolasyon testleri ve uygulama regresyon testleri.
6. Ayrı kullanıcı onayı olmadan canlı SQL, bucket ayarı, veri veya ana dal değişikliği yapılmaması.
