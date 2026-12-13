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


## 9. Canlı salt okunur ön kontrol sonuçları — 2026-12-13

Kullanıcının açık onayıyla Supabase SQL aracı üzerinden yalnızca SELECT sorguları çalıştırıldı. Bu incelemede veri satırları, mesaj içerikleri veya dosya nesneleri okunmadı. Herhangi bir DDL/DML, GRANT/REVOKE, policy veya bucket değişikliği yapılmadı.

### 9.1 Tablo envanteri

| Tablo | Var mı? | RLS | FORCE RLS | Not |
|---|---:|---:|---:|---|
| `krax_users` | Evet | Açık | Hayır | UUID PK; email, username, full_name, role, user_settings |
| `krax_chat` | Evet | Açık | Hayır | text PK; from_user, to_user, at, text, file metadata |
| `operator_messages` | Evet | Açık | Hayır | `krax_chat` benzeri text tabanlı mesaj alanları |
| `user_profiles` | Evet | Açık | Hayır | text user_id PK; full_name, role, email, avatar_url, settings JSONB |
| `krax_jobs` | Hayır | — | — | Canlı public şemada bulunamadı |

Satır sayısı alanı `pg_class.reltuples` tahminidir; gerçek kayıt sayısı değildir. Bu değerler veri bütünlüğü doğrulaması olarak kullanılmamalıdır.

### 9.2 Mevcut açık RLS politikaları

- `krax_chat.krax_chat_all`: `anon` ve `authenticated`, ALL, `USING true`, `WITH CHECK true`.
- `operator_messages.operator_messages_all`: `anon` ve `authenticated`, ALL, `USING true`, `WITH CHECK true`.
- `krax_users."Acik erisim krax_users"`: `public`, ALL, `USING true`, `WITH CHECK true`.
- `user_profiles."Acik erisim user_profiles"`: `public`, ALL, `USING true`, `WITH CHECK true`.
- `user_profiles.user_profiles_all`: `anon` ve `authenticated`, ALL, `USING true`, `WITH CHECK true`.
- `storage.objects."Acik erisim storage"`: `public`, ALL, `USING true`, `WITH CHECK true`.
- `storage.objects.atolye_dosyalar_all`: `anon` ve `authenticated`, ALL; yalnızca `atolye-dosyalar` bucket'ı için.

Bu yapı RLS etkin olmasına rağmen gerçek satır sahipliği/üyelik izolasyonu sağlamıyor. Ayrıca tablo GRANT envanteri `anon` ve `authenticated` rollerinde geniş tablo ayrıcalıkları bulunduğunu gösteriyor. RLS, TRUNCATE gibi tablo seviyesindeki ayrıcalıkların yerine geçmez.

### 9.3 Storage

- `atolye-dosyalar`: public=true.
- `krax-chat-files`: public=true.
- Her iki bucket için file_size_limit ve allowed_mime_types boş (sınır tanımlı değil).

Bucket'ları hemen private yapmak eski public URL kullanan istemcileri ve dosya görüntülemeyi bozabilir. Önce uygulama dosya erişimi signed URL/oturum akışına taşınmalı; bucket görünürlüğü daha sonra ayrı kontrollü adım olmalı.

### 9.4 Diğer envanter

- İlgili tablolarda primary key ve sohbet eşleşmesi için indeksler bulundu.
- İncelenen beş tabloda trigger bulunmadı.
- Canlı `krax_jobs` tablosu olmadığı için depo SQL'indeki işler tablosu tanımı canlıya doğrudan uygulanmamalı.

## 10. Canlı geçiş tasarımı için güncellenmiş sıra

1. **Yedek ve doğrulama:** Supabase yedeği, tablo dışa aktarımları ve Storage nesne envanteri alınmalı; geri yükleme prosedürü doğrulanmalı. Bu işlemler henüz yapılmadı.
2. **Kimlik eşlemesi:** Mevcut `krax_users.id` UUID değerleri ve `user_profiles.user_id` text değerleri otomatik olarak aynı kimlik kabul edilmemeli. Uygulamanın gerçek giriş/kimlik üretme kodu incelenip Auth UID ile mevcut kullanıcı arasında ayrı, benzersiz bir eşleme tasarlanmalı.
3. **Uygulama geçişi:** PIN tabanlı istemci yetkilendirmesi yerine Supabase Auth oturumu; yönetici/atölye rolleri için istemcinin değiştiremeyeceği doğrulanmış yetki kaynağı; sohbet ve dosya isteklerinde oturum kullanılmalı.
4. **Tablo bazlı RLS:** `krax_users`, `user_profiles`, `krax_chat`, `operator_messages` için ayrı SELECT/INSERT/UPDATE/DELETE kuralları hazırlanmalı. Sohbetin iki tarafı, operatör/atölye yetkisi ve profil sahibi açıkça tanımlanmadan genel politika yazılmamalı.
5. **GRANT daraltma:** Yalnızca uygulamanın gerekli HTTP işlemlerine izin verilmeli. TRUNCATE, REFERENCES, TRIGGER ve gereksiz DELETE/UPDATE gibi izinler kaldırılmalı; service_role yalnızca güvenilir sunucu tarafında kalmalı.
6. **Storage geçişi:** Her bucket için mevcut nesne yolundan sahip/sohbet/atölye ilişkisi kurulmalı. Bu ilişki doğrulanamayan dosyalar için erişim politikası uydurulmamalı. Önce signed URL desteği, sonra private bucket geçişi.
7. **Test ve onay:** Anon erişim reddi, kullanıcılar arası izolasyon, rol yükseltme engeli, dosya erişimi ve eski/yeni PWA uyumluluğu test edilmeli. Canlı SQL taslağı, değişecek policy/grant listesi, geri dönüş planı kullanıcıya gösterilmeden uygulanmamalı.

**Onay sınırı:** Kullanıcının bu aşamadaki onayı salt okunur envanterin alınmasına ilişkindir. Canlı veritabanında policy/GRANT/Storage/şema değişikliği için ayrıca, uygulanacak kesin SQL ve etkileri gösterildikten sonra açık onay gereklidir.


## 11. Kaynak kod incelemesi — kimlik ve veri akışı

Ayrıntılı kaynak kod bulguları `supabase/SECURITY-AUTH-TRANSITION.md` dosyasına eklendi. Öne çıkan doğrulanmış noktalar:

- Giriş `doLogin()` içinde istemci tarafında PIN karşılaştırması; aktif kullanıcı `localStorage` içindeki `krax-active-user-v1` kaydından seçiliyor. Supabase Auth oturumu ile doğrulanmıyor.
- Varsayılan yönetici PIN'i `1453` kaynak kodunda mevcut; kullanıcı PIN'leri yerel kullanıcı listesinde tutuluyor ve `user_profiles.settings.pin` alanına senkronize ediliyor.
- `atolyeSupaFetch()` isteklerinde Authorization Bearer değeri gerçek kullanıcı access token'ı değil, publishable/anon anahtarı.
- `krax_chat` ve `operator_messages` gönderen/alıcı kimlikleri istemciden geliyor. Sohbet ekleri iki public Storage bucket'ına public URL ile kaydediliyor.
- Uygulama `krax_jobs` tablosunu kullanmaya çalışıyor ancak canlı ön kontrolde bu tablo bulunmadı.
- Kullanıcı kimlikleri `krax_users.id`, `user_profiles.user_id` ve yerel ID'ler arasında otomatik Auth UID eşlemesi yapmak güvenli değil.

Bu nedenle sonraki kod aşaması PIN'leri doğrudan Auth parolası gibi taşımayacak. Mevcut kayıtlar ve dosya yolları korunarak Auth UID eşlemesi, sunucu kontrollü rol kaynağı, sohbet tarafları ve Storage sahipliği tasarlanacak. Bu doğrulamalar tamamlanmadan kesin RLS SQL'i veya Storage policy'si yazılmayacak.

**Canlı sistem durumu değişmedi:** Bu kaynak kod incelemesi herhangi bir canlı Supabase işlemi yapmadı. SQL/GRANT/Storage değişiklikleri için kesin taslak ve geri alma planı ayrıca sunulacak.

## 12. Onaylanan atölye sohbeti görünürlük politikası

Kullanıcı kararı: **Seçenek 3** — aynı atölyenin tüm doğrulanmış çalışanları atölye sohbetindeki mesajları okuyabilir; doğrulanmış yönetici tüm atölye mesajlarını yönetebilir.

Güvenlikte uygulanacak anlamı:
- Çalışan görünürlüğü yalnızca sunucu tarafından doğrulanmış aynı atölye üyeliğine dayanır; istemcinin gönderdiği atölye/rol bilgisi tek başına yetki vermez.
- Yönetici yönetim yetkisi yalnızca sunucu tarafında doğrulanmış yönetici rolü ve aynı atölye kapsamıyla verilir.
- Mesaj oluşturma sırasında gönderen kimliği doğrulanmış Auth oturumundan türetilir; istemcinin başka kullanıcı adına mesaj yazmasına izin verilmez.
- Okuma yetkisi aynı atölyenin doğrulanmış üyelerine verilir. Yönetme/silme/düzenleme gibi yönetici işlemleri ayrı ve dar kapsamlı policy/işlevlerle korunur; çalışanlara otomatik yönetim yetkisi verilmez.
- Farklı atölyelerin mesajları birbirinden izole edilir. Atölye üyeliği olmayan kullanıcılar ve anonim istemciler mesajları okuyamaz.
- krax_chat ile operator_messages tablolarının gerçek kullanım ilişkisi ve mesaj kapsamı doğrulanmadan aynı policy iki tabloya körlemesine uygulanmaz.
- Eski mesaj kayıtları, kimlikler ve dosya yolları korunur; geçmiş mesajlar için atölye bağlantısı kanıtlanamıyorsa otomatik görünürlük açılmaz.

**Uygulama kapısı:** Bu karar politika gereksinimini belirler; henüz RLS SQL'i uygulanmış değildir. Auth UID eşlemesi, güvenilir atölye üyeliği/rol kaynağı, iki sohbet tablosunun ilişkisi ve Storage dosya sahipliği doğrulanmadan canlı veya test verisine yönelik kesin policy uygulanmayacaktır. Canlı Supabase'e dokunulmayacaktır.


## 13. Özel mesaj ve yönetici duyurusu gereksinimi

Kullanıcı onayı:
- Kullanıcılar kişi seçerek özel mesaj gönderebilecek.
- Yönetici ayrı bir duyuru kutusundan tüm çalışanlara veya seçilmiş çalışanlara duyuru yayınlayabilecek.
- Bildirimler “Özel mesaj” ve “Yönetici duyurusu” olarak ayrılacak.
- Duyurularda kullanıcı bazında okundu takibi ve yönetici raporu olacak.
- Duyuru yayınlama yetkisi yalnız doğrulanmış yönetici rolünde olacak.
- Atölye ortak sohbetinin görünürlüğü için önceki onay geçerlidir: doğrulanmış aynı atölye çalışanları ortak atölye mesajlarını görebilir; yönetici kendi atölyesi kapsamında yönetim yetkisine sahiptir.

Ayrıntılı yetki matrisi, bildirim davranışı, eklemeli veri modeli taslağı ve test kabul ölçütleri `supabase/CHAT-MESSAGING-PLAN.md` dosyasındadır.

**Uygulama sınırı:** Bu onay geliştirme dalında hazırlık yapılmasına yöneliktir. Supabase Auth hesap eşlemesi ve gerçek yönetici rolü güvenli biçimde kurulmadan yalnızca istemci arayüzüyle duyuru yetkisi verilmez. Canlı Supabase, ana dal ve üretim dağıtımı değiştirilmeyecektir.


## 14. Yeniden doğrulama — 2026-12-13 (geliştirme dalı)

Bu bölüm yalnızca mevcut durumu yeniden doğrular; canlı sistemde değişiklik yapıldığı anlamına gelmez.

### 14.1 GitHub doğrulaması
- `security/supabase-hardening` dalı `ana` dalının 24 commit önünde, 0 commit gerisindedir.
- Son dal commit'i: `a45e41a1751327159ee1a3158ae915e33020b651`.
- Bu commit için GitHub Actions çalışması başarılıdır. `npm ci`, güvenlik statik kontrolleri (`npm test`) ve PWA derlemesi (`npm run build`) tamamlandı.
- Dal koruması etkin değildir; required status checks yapılandırılmamıştır. Bu nedenle başarılı workflow tek başına merge koruması sağlamaz.
- Sonraki geliştirmeler yalnızca bu dalda yapılacaktır. `ana` dalına merge veya production deploy yapılmadı.

### 14.2 Canlı Supabase salt okunur yeniden kontrolü
- Proje kimliği `ryfbttqqdtvvsljrhqfy` olarak doğrulandı.
- `public.user_profiles`, `public.krax_users`, `public.krax_chat` ve `public.operator_messages` mevcut; listelenen kolonlar önceki envanterle uyumlu.
- `public.krax_jobs` bu envanterde de bulunmadı.
- `storage.buckets` ve `storage.objects` mevcut. Bu sorgu tablo envanteri içindir; bucket görünürlüğü veya nesne erişim politikalarının güvenli hale geldiği anlamına gelmez.
- Supabase güvenlik danışmanı bu kontrolde lint bulgusu döndürmedi (`lints: []`). Bu sonuç, önceki açık RLS/GRANT bulgularını geçersiz kılmaz; danışman çıktısı tek başına güvenlik kanıtı değildir.
- Bu yeniden kontrolde veri satırı, mesaj içeriği veya dosya içeriği okunmadı; SQL, Auth kullanıcıları, RLS, GRANT, Storage ayarları veya canlı veri değiştirilmedi.

### 14.3 Uygulama geçişi için kritik gerçek
- `index.html` hâlâ PIN ile yerel `doLogin()` kullanıyor.
- PIN senkronu `user_profiles.settings.pin` alanını okuyup yazabiliyor.
- Kullanıcı/rol bilgisi hâlâ `localStorage` ve istemci nesnesinden türetiliyor.
- Supabase REST yardımcıları hâlâ publishable anahtarı Bearer olarak kullanıyor; doğrulanmış Auth access token entegrasyonu henüz yok.
- Dolayısıyla bu sürüm güvenli e-posta/şifre girişi veya sunucu tarafı yetki uygulaması olarak sunulamaz.

### 14.4 Güvenli sonraki adım ve yayın engeli
Auth ve RLS kodunu yalnızca mevcut canlı projeye bağlanan Vercel preview üzerinde denemek güvenli değildir. İzole Supabase test projesi/branch'i ve sahte test kullanıcıları olmadan giriş kodunu etkinleştirmek mevcut kullanıcıların erişimini kesebilir veya gerçek verileri testlere açabilir. Mevcut bağlı projeler arasında ayrı bir test Supabase projesi doğrulanmadı. Supabase branch oluşturma ek compute maliyeti doğurabileceğinden maliyet ve onay akışı netleşmeden branch oluşturulmadı.

Bir sonraki güvenli teknik teslimat:
1. İzole test Supabase ortamı hazırlandığında Auth SDK/oturum katmanını eklemek.
2. Eski kullanıcı kimlikleri için sunucu tarafında doğrulanan eşleme akışını test etmek; e-posta benzerliğini tek başına kanıt saymamak.
3. Rol/atölye üyeliğini güvenilir sunucu kaynağı ve tablo bazlı RLS ile doğrulamak.
4. Ancak bundan sonra sohbet, duyuru, bildirim ve Storage signed URL geçişini entegre test etmek.

**Yayın kararı:** Bu aşamada production yayını yapılmayacaktır. Mevcut uygulama hâlâ PIN/anon tabanlı güven sınırına sahip olduğundan, test ortamı ve uçtan uca Auth/RLS testleri tamamlanmadan canlıya geçiş güvenli değildir.


## 15. Test ortamı ve güncel Supabase doğrulaması — 2026-12-13

### 15.1 Test ortamı durumu
- Bağlı hesapta yalnızca mevcut proje `ryfbttqqdtvvsljrhqfy` bulundu; bu proje canlı üretim projesidir.
- Mevcut projede Supabase development branch listesi boş döndü.
- Ayrı test projesi veya branch'i mevcut değil.
- Supabase branch oluşturma ek saatlik compute/usage ücreti doğurabilir. Kullanıcı organizasyonu seçip gösterilen fiyatı onaylamadan branch/proje oluşturulmayacak.
- Bu nedenle canlı projede Auth kullanıcısı oluşturma, test verisi ekleme veya RLS/Storage denemesi yapılmadı.

### 15.2 Şema tipleri ile doğrulanan mevcut kolonlar
Üretilen `public` TypeScript tipleri şu tabloları ve kolonları doğruladı:
- `krax_users`: `id` (uuid), `email`, `full_name`, `role`, `user_settings`, `username`, `created_at`.
- `user_profiles`: `user_id` (text), `email`, `full_name`, `role`, `settings`, `avatar_url`, `updated_at`.
- `krax_chat` ve `operator_messages`: `id`, `from_user`, `to_user`, `text`, `at`, `file_url`, `file_name`, `file_type`.
- Üretilen tiplerde bu tablolar için FK ilişkisi bildirilmedi. Bu nedenle `krax_users.id`, `user_profiles.user_id` ve Auth UID arasında otomatik eşleme varsayımı yapılamaz.

### 15.3 Güncel kontrol sonucu
- Supabase `get_issues` security kontrolü `complete` döndü ve issue listesi boştu. Bu, daha önce salt okunur envanterde gözlenen açık RLS/GRANT politikalarını ortadan kaldırmaz; farklı kontroller farklı kapsamları kapsar.
- Branch listesi boş; test dalı yok.
- Tip üretimi başarılı; canlı veriye veya şemaya yazma yapılmadı.

### 15.4 Güvenli devam koşulu
Bir sonraki gerçek uygulama adımı, izole Supabase test branch'i üzerinde:
1. Eski kayıtları değiştirmeyen Auth UID eşleme tablosu ve yalnız sunucu tarafından doldurulabilen eşleme işlemi,
2. `app_metadata` veya güvenilir DB membership kaynağına dayalı yönetici/atölye yetkisi,
3. Özel mesaj, atölye sohbeti, duyuru alıcıları/okundu bilgisi ve bildirim tabloları,
4. Private Storage ve kısa ömürlü signed URL politikaları,
5. Anonim, operatör, yönetici ve farklı atölye erişim testleri
şeklinde yürütülecek.

Bu önkoşullar olmadan giriş formunu PIN'den e-posta/şifreye geçirip mevcut bulut işlemlerini açık bırakmak sahte güvenlik olur; bu nedenle Auth değişikliği henüz üretim uygulama koduna bağlanmadı.


## 16. Ücretsiz çalışma modu — 2026-12-13

Kullanıcının bütçe kısıtı nedeniyle ücretli Supabase branch/proje oluşturma, ek compute, ücretli test kaynağı veya ücret doğurabilecek servis kullanılmayacaktır.

### 16.1 Değişmeyen sınırlar
- Canlı Supabase projesine SQL, Auth, RLS, GRANT, Storage veya veri yazımı yapılmaz.
- Ücretli Supabase test branch'i/projesi oluşturulmaz.
- `ana` dalına merge ve production deploy yapılmaz.
- Kullanıcıların gerçek verileri, e-posta adresleri, PIN'leri, mesajları ve dosyaları test verisi olarak kullanılmaz.

### 16.2 Ücretsiz geliştirme adımları
- GitHub geliştirme dalında statik güvenlik kontrolleri, test dokümanları ve yerel/mock tabanlı test hazırlığı yapılabilir.
- Uygulamanın mevcut PIN/localStorage kimlik doğrulaması ve anon anahtarlı veri erişimi sürdüğü sürece güvenli sürüm olarak yayınlanması engellenmelidir.
- Bu amaçla `tools/security-release-gate.mjs` eklendi; `npm run security:release` eski PIN/localStorage giriş işaretlerini ve gerekli Auth SDK/oturum akışının yokluğunu kontrol eder.
- GitHub Actions iş akışına yayın kapısı eklendi. Mevcut eski kimlik doğrulama sürdüğü için bu kontrolün başarısız olması beklenen ve bilinçli bir güvenlik engelidir; normal statik test/derlemenin başarılı olması yayın izni sayılmaz.
- Ücretsiz yerel testlerde yalnız sentetik kullanıcılar ve sahte mesajlar kullanılabilir. Supabase'e bağlanmayan mock testler gerçek RLS/Storage güvenliğini kanıtlamaz.

### 16.3 Kalan gerçek güvenlik gereksinimleri
- Supabase Auth entegrasyonu ve eski kullanıcılarla güvenli UID eşlemesi,
- Sunucu kontrollü atölye üyeliği ve yönetici yetkisi,
- Özel mesaj, ortak atölye sohbeti, hedefli duyuru, bildirim ve okundu durumu için RLS,
- Private Storage ve signed URL,
- En az anonim, çalışan, yönetici ve farklı atölye kimlikleriyle gerçek backend izolasyon testleri.

Ücretli/izole Supabase test ortamı olmadan bu backend güvenlik maddeleri tamamlandı veya doğrulandı olarak işaretlenmeyecektir. Ücretsiz kod hazırlığı sürdürülebilir; canlı güvenlik geçişi ve yayın için doğrulanmış test ortamı hâlâ gereklidir.
