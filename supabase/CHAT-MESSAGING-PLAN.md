# KRAX 3D — Özel Mesaj ve Yönetici Duyuruları Tasarımı

> Durum: onaylı gereksinim / geliştirme taslağı. Bu belge canlı Supabase üzerinde hiçbir değişiklik yapmaz.
> Dal: `security/supabase-hardening`

## 1. Kullanıcı deneyimi

Sohbet alanı iki ayrı gelen kutusu görünümüne ayrılır:

- **Özel mesajlar:** Kullanıcı kişi listesinden bir çalışan seçer. Mesaj yalnızca gönderen ve alıcı(lar) tarafından görüntülenir. İleride çoklu kişi seçimiyle grup konuşması desteklenebilir; ilk sürümde tekil kişi konuşması güvenli ve net tutulur.
- **Duyurular:** Ayrı bir sekme/kutu. Yalnızca yönetici duyuru oluşturabilir. Yönetici hedef olarak tüm doğrulanmış atölye çalışanlarını veya seçilmiş çalışanları belirleyebilir.
- **Bildirim merkezi:** Her bildirimin türü belirgin biçimde yazılır: “Özel mesaj” veya “Yönetici duyurusu”. Bildirime dokunulduğunda ilgili konuşma/duyuru açılır.
- **Okundu durumu:** Özel mesajlarda alıcı bazında okundu bilgisi; duyurularda hedeflenen her kullanıcı için okundu zamanı tutulur. Yönetici duyuru detayında okuyan/henüz okumayan listesini görebilir.
- **Dosyalar:** Dosya ekleri yalnızca ilgili mesajın/duyurunun yetkili alıcılarına signed URL ile sunulur. Public URL varsayımı yapılmaz.

## 2. Yetki matrisi

| İşlem | Çalışan | Yönetici |
|---|---|---|
| Özel mesaj gönderme | Evet | Evet |
| Kişisel gelen kutusunu görme | Yalnız kendi mesajları | Yalnız kendi mesajları |
| Atölye ortak sohbetini görme | Onaylanan atölye üyeliği kapsamıyla | Kendi atölyesi kapsamıyla |
| Duyuru oluşturma/yayınlama | Hayır | Evet |
| Duyuruyu tüm çalışanlara gönderme | Hayır | Evet |
| Duyuruyu seçilmiş çalışanlara gönderme | Hayır | Evet |
| Duyuru okundu raporunu görme | Hayır | Evet |
| Başkasının özel mesajını yönetme | Hayır | Yalnız açıkça tanımlanmış yönetim kapsamı; varsayılan olarak yok |

Yönetici rolü tarayıcıdaki `activeUser.role`, localStorage, PIN veya form alanından güvenilir kabul edilmez. Yetki Supabase Auth oturumuna bağlı, kullanıcı tarafından değiştirilemeyen sunucu tarafı rol/üyelik kaynağından doğrulanır.

## 3. Bildirim davranışı

- Yeni özel mesaj: alıcıya `private_message` türünde bildirim.
- Yeni duyuru: hedeflenen her kullanıcıya `announcement` türünde bildirim.
- Bildirim kayıtları alıcıya özeldir; bir kullanıcı başka bir kullanıcının bildirim listesini okuyamaz.
- Okundu işareti yalnız ilgili alıcı tarafından güncellenebilir; duyuru raporunda yönetici yalnız kendi atölyesinin hedef kullanıcılarına ait durumları okuyabilir.
- PWA uygulama rozeti toplam okunmamış sayısını gösterir; uygulama içi listede özel mesaj ve duyuru sayıları ayrı gösterilir.
- Tarayıcı/işletim sistemi push bildirimi, izin ve PWA push altyapısı doğrulanana kadar garanti edilmiş özellik olarak sunulmaz. İlk sürüm uygulama içi bildirim ve mevcut uygulama rozeti/ses davranışıyla başlar.

## 4. Veri modeli taslağı — henüz çalıştırılabilir SQL değildir

Canlı tabloların kolonları ve kimlikleri korunur. Gereksinimler, canlı şemayla eşleştirme sonrası eklemeli tablolar/kolonlarla karşılanır:

- Mesaj kaydı: tür (`private` / `announcement` / mevcut ortak atölye sohbeti), doğrulanmış gönderen Auth UID eşlemesi, metin, zaman, dosya referansı.
- Alıcı ilişkisi: mesaj/duyuru ID + alıcı kullanıcı eşlemesi + okundu zamanı. Duyuruda bir mesaj için çoklu alıcı satırı.
- Bildirim: alıcı, tür, ilişkili mesaj ID, oluşturulma zamanı, okundu zamanı.
- Atölye üyeliği ve rol: Auth UID ile mevcut KRAX kullanıcı kaydı arasında güvenilir eşleme; rol ve atölye kapsamı istemci tarafından değiştirilemez.

Bu taslak, `krax_chat` ve `operator_messages` tablolarının mevcut kullanım amaçları netleştirilmeden bu tablolara körlemesine uygulanmaz. Mevcut sohbet geçmişi kaybolmaz ve otomatik olarak yeni alıcı kayıtlarına dönüştürülmez.

## 5. Güvenlik kuralları

1. Gerçek Supabase Auth oturumu olmadan mesaj/duyuru API'sine erişim yok.
2. Gönderen kimliği istemciden alınmaz; doğrulanmış oturumdan türetilir.
3. Özel mesaj SELECT yetkisi yalnız gönderen/alıcı ilişkisinden gelir.
4. Duyuru INSERT/yayın yetkisi yalnız doğrulanmış yönetici rolüne aittir.
5. Duyuru hedefleri yalnız aynı atölyenin doğrulanmış üyeleri olabilir.
6. Kullanıcı yalnız kendi okundu durumunu değiştirebilir; yönetici raporları sadece yetkili atölye kapsamındadır.
7. Mesaj türü, gönderen, alıcı ve atölye kimliği üzerinde istemci tarafından rol yükseltmeye izin verilmez.
8. Dosya erişimi ilgili mesaj/duyuru alıcılığı ve atölye üyeliğiyle sınırlandırılır.
9. RLS politikaları SELECT/INSERT/UPDATE/DELETE için ayrı ayrı hazırlanır; UPDATE için hem USING hem WITH CHECK bulunur.
10. Mevcut anonim erişim ve eski PIN giriş akışı, yeni Auth akışı test edilmeden kapatılmaz; fakat eski akışa dayanarak yeni güvenli özellik yayına alınmaz.

## 6. Test kabul ölçütleri

- Çalışan A, çalışan B'ye özel mesaj gönderir; C mesajı okuyamaz.
- Alıcı mesajı okuduğunda yalnız o alıcının okundu zamanı güncellenir.
- Çalışan duyuru gönderme isteği gönderirse sunucu reddeder; UI'ı elle açmak yetki kazandırmaz.
- Yönetici tüm çalışanlara veya seçili atölye üyelerine duyuru gönderebilir.
- Başka atölyedeki kullanıcı duyuruyu ve dosya ekini okuyamaz.
- Kullanıcı başka birinin bildirimlerini veya okundu bilgisini okuyamaz/değiştiremez.
- Eski sohbet kayıtları, kullanıcı kimlikleri ve Storage nesneleri korunur.
- Oturum süresi dolduğunda mesaj gönderme ve okundu güncelleme reddedilir.
- PWA çevrimdışı/yeniden bağlanma ve eski önbellek senaryoları test edilir.

## 7. Uygulama sırası

1. Supabase Auth kullanıcı eşlemesini ve güvenilir rol/atölye üyeliği kaynağını netleştir.
2. Mevcut sohbet tablolarının gerçek kullanımını ve kayıt ilişkilerini doğrula.
3. Yalnız geliştirme/test ortamı için eklemeli şema ve RLS taslağı hazırla.
4. Auth oturumlu istemci, özel mesaj kutusu, yönetici duyuru editörü ve bildirim merkezi geliştir.
5. RLS ve kullanıcılar arası erişim testlerini çalıştır.
6. Dosya signed URL geçişini ve okundu raporlarını test et.
7. Kod farkı, test sonuçları, migration SQL'i ve geri dönüş planını kullanıcıya göster.
8. Canlı Supabase, ana dal ve üretim dağıtımı için ayrı, açık onay kapısı uygula.

## 8. Değişmez yayın sınırı

Kullanıcı mevcut geliştirme dalında hazırlık yapılmasını onayladı. Bu onay canlı Supabase SQL/Storage değişikliği, ana dala birleştirme veya üretim yayını anlamına gelmez. Bu belge gereksinim ve tasarımdır; henüz uygulama tamamlandı veya güvenlik testleri geçti anlamına gelmez.
