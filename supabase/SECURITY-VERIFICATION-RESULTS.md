# KRAX 3D — Auth / RLS / Storage doğrulama kaydı

Durum: **BEKLEMEDE — test ortamı yok**
Tarih: 2026-12-13

Bu dosya üretim yayın kapısının kanıt kaydıdır. Bir kontrol yalnızca izole bir Supabase test projesinde çalıştırılıp çıktısı incelendikten sonra PASS yapılabilir. Canlı üretim projesi test ortamı olarak kullanılamaz.

## Zorunlu doğrulamalar

- [ ] PASS — Anonim kullanıcı korunan tablolardan veri okuyamaz.
- [ ] PASS — Anonim kullanıcı korunan tablolara yazamaz/değiştiremez/silemez.
- [ ] PASS — Kullanıcı A yalnız kendi profilini okuyabilir/güncelleyebilir.
- [ ] PASS — Kullanıcı A, Kullanıcı B'nin profilini veya özel mesajlarını okuyamaz.
- [ ] PASS — Özel mesaj yalnız gönderen ve alıcı tarafından okunabilir.
- [ ] PASS — Atölye duyurusu yalnız doğrulanmış aynı atölye üyelerine görünür.
- [ ] PASS — Duyuruyu yalnız sunucu tarafında doğrulanan yönetici oluşturabilir.
- [ ] PASS — Kullanıcı istemci payload'ında rolünü/yetkisini yükseltemez.
- [ ] PASS — Storage nesneleri private; erişim sahiplik/mesaj ilişkisiyle sınırlandırılır.
- [ ] PASS — Eski mesaj ve dosya yolları veri kaybı olmadan çözümlenir.
- [ ] PASS — Yerel çevrimdışı kayıtlar ve eski PWA sürümü regresyon testlerinden geçer.
- [ ] PASS — Yedek geri yükleme provası başarıyla tamamlanır.

## Test ortamı ve kanıt

- Test Supabase proje referansı: **henüz yok**
- Test tarihi / çalıştıran: **henüz yok**
- SQL migration commit'i: **henüz yok**
- Auth / RLS / Storage test raporu: **henüz yok**
- Geri yükleme provası raporu: **henüz yok**

## Yayın kuralı

Bu listedeki her kontrol kanıtla PASS olmadan üretim yayını yapılmaz. Üretim projesinde doğrudan deneme yapılması bu koşulu karşılamaz. Ücretsiz test ortamı sağlanamadığı sürece yayın kapısı kapalı kalır.

## Son CI doğrulaması — 2026-12-13

GitHub Actions çalıştırması: `49142024091` (commit `7279fcf22d11700bb18abeddbbd0f3defb2f1ba9`).

- [x] Security regression checks — PASS.
- [x] PWA build — PASS.
- [ ] Auth/RLS/Storage gerçek izolasyon testleri — BEKLEMEDE.
- [ ] Üretim yayın kapısı — ENGELLENDİ (beklenen güvenlik davranışı).

Yayın kapısının başarısız olması bir CI arızası değildir: kapı, kaynakta eski PIN tabanlı giriş, varsayılan yönetici PIN'i, istemci tarafı aktif kullanıcı güveni, PIN profil senkronu ve doğrulanmamış Auth/RLS/Storage geçişi bulunduğu için üretim yayınını bilerek durdurmuştur. Bu sonuç güvenli yayın izni olarak yorumlanmamalıdır.

Bu CI çalışması, yalnızca statik kontrollerin ve PWA derlemesinin geçtiğini kanıtlar; Auth, RLS, rol taklidi, mesaj mahremiyeti, Storage erişimi veya veri geri yükleme güvenliğini kanıtlamaz. Test ortamı olmadığı için bu maddeler PASS yapılmamıştır.
