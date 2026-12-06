# KRAX — Güncel Proje ve Çalışma Rehberi

## 1. Temel Kurallar
- **Marka:** Her yerde **KRAX** (eski RAVN adı kullanılmayacak).
- **Dil:** Arayüz, menüler, uyarılar ve PDF çıktılar %100 **Türkçe**.
- **Cihaz ve Bütçe:** Tüm işlemler **iPhone 11** üzerinden, **ücretsiz** araçlarla ve **sıfır kod bilgisi** varsayımıyla ilerler.
- **Kota ve Kredi Koruma:** Tek seferde tek küçük özellik üzerinde çalış; tüm dosyayı baştan yazdırmak yerine yalnızca değişen bölüm/fonksiyonu iste; her adım sonunda GitHub'a kaydet (`commit`).
- **Arayüz Standartı:** Kartlı yapı, sayısal alanlarda `inputmode="decimal"` ve kaydırma çubuğu (slider).

## 2. Araçlar ve Hesaplar
- **Depo ve Yayın:** GitHub (`KRAX-3D`) + GitHub Pages.
- **Veritabanı (İleri Faz):** Supabase ücretsiz plan (`profiles` PIN/roller, `jobs` iş kayıtları).
- **AI ve Çeviri:** Kısa, net Türkçe istemler; İngilizce terim gerekirse sade Türkçe açıklamasıyla birlikte verilir.

## 3. Görsel Varlıklar
- **Uygulama İkonları:** `assets/icon-192.png`, `assets/icon-512.png` (PNG — PWA ve iPhone/Android simgeleri için).
- **Logolar ve Vektörler:** Keskin logo/yazı çıktılarında SVG, önizleme/sunum görsellerinde PNG/JPG.
- **Önbellek:** `manifest.json` ve `sw.js` (`CACHE_NAME` ve `CORE_ASSETS`) her görsel/kod güncellemesinde artırılır.

## 4. Özellik Havuzu (Referans ASES, 3D/Slicer & Analiz/Yorum Önerileri)
- **3D ve Üretim:** Metin, `.SVG`, `.STL`, `.3MF`; yazı tipleri ve `.ttf/.otf`; gövde stilleri, tırnak/dudak kapaklar, montaj ayakları/halkaları, LED modül hesabı, Neon Flex / kanal, kabartma/nesting, patlatılmış/katman/tabla/gece-gündüz görünümleri, çoklu tabla (`+ Plaka`), oto-dizme, geçme pimli bölme.
- **Atölye ve Kullanıcı Yorumlarından Gelen Ek Öneriler:**
  - Tek ekranda parça ayrımı (gövde / arka kapak / ön yüz / LED kanalı) ve geçme/yapıştırma tolerans payı.
  - Hazır LED/kablo çıkış kanalları ile montaj pimi/delik şablonu veya vida kılavuzu.
  - Malzeme bazlı minimum et kalınlığı, dönüş derinliği, harf yüksekliği ve ışık sızması/kırılma risk uyarıları.
  - Baskı tablasına sığmayan büyük harfleri geçmeli/kilitli parçalara bölme ve hizalama pimi ekleme.
  - Tek tık atölye ön ayarları (iç mekân, dış mekân dayanıklı, arkadan aydınlatmalı/halo, kompakt masaüstü/tabela).
  - Harfi çevirmeden iç boşluğu, duvar kalınlığını ve parça yerleşimini gösteren 3D + kesit/parça önizleme.
  - Sahada/mobilde hızlı ölçü girip önizleme ve çıktı alma kolaylığı.
- **Maliyet ve Teklif (ASES):** Gram, baskı süresi, adet, filament türü, iskonto, son işlem/hazırlık/NRE tasarım, fiyatlama yöntemleri (tam maliyet, katkı payı, maliyet+kâr, piyasa fiyatı), toptan kademeleri, kargo (gram/desi), tavlama (etüv W, saat, parti, işçilik), "Ne olursa?" senaryoları, başa baş hesabı, para birimi (`TRY`, `USD`, `EUR`), PDF ve 1:1 montaj şablonu.
- **Vitrin ve İş Takibi:** Salt-okunur müşteri vitrini, duvar/dükkan önizleme, onay/değişiklik iste akışı ve Supabase `profiles` + `jobs` senkronizasyonu.

## 5. Sıralı İlerleme
1. PWA kabuğu, logo/ikonlar, `manifest.json` ve `sw.js`
2. Canlı 3D önizleme ve temel harf/LED parametreleri
3. Slicer / parça bölme / tabla hazırlık araçları
4. ASES maliyet, kargo, tavlama, senaryo ve teklif/PDF motoru
5. Supabase iş takibi ve müşteri vitrini
