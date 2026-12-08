# KRAX — Güncel Proje ve Çalışma Rehberi

## 0. Aktif Kararlar

- Proje adı: **KRAX**
- Eski ad **RAVN** hiçbir yerde kullanılmayacak.
- Uygulama türü: **PWA**
- Temel teknoloji: **HTML + CSS + JavaScript** (Three.js 3D sahne + her durumda çalışan 2D/3D fallback önizleme)
- Başlangıç yapısı: Tek `index.html` ile ilerleme; proje büyüdükçe modüler JavaScript dosyalarına bölünebilme
- Yayın: **GitHub Pages**
- Veri saklama: İlk katman tarayıcı `localStorage`; çok cihazlı iş takibi, PIN/rol ve müşteri vitrini için **Supabase** (`profiles` ve `jobs` tabloları + RLS)
- Cihaz önceliği: **iPhone 11 / Safari** (PC zorunluluğu yok; tüm işlemler mobil öncelikli)
- Bütçe: Ücretsiz araçlar, ücretsiz planlar ve ücretsiz barındırma kullanılacak.
- Kullanıcı seviyesi: Kod bilgisi yok; tüm talimatlar adım adım, sade Türkçe ve net verilecek.
- Kullanım yeri: Atölye ofisi ve kişisel cihazlar.

## 1. Çalışma Kuralları

- Her adımda yalnızca **tek küçük özellik** veya doğrudan istenen net çıktı üretilir.
- Büyük dosyada gereksiz dağınıklık yapılmaz; mevcut dosya, önbellek/önizleme durumu ve güncel iş durumu kontrol edilir.
- Her çalışan adım GitHub’a `commit` edilir ve `sw.js` önbellek sürümü güncellenir.
- Commit başlıkları kısa olur: `KRAX: iş listesi eklendi`
- Arayüz, menüler, uyarılar, PDF çıktıları, vitrin ekranı ve teknik açıklamalar %100 Türkçe olur.
- Kod üretmeden önce mevcut dosya ve güncel iş durumu kontrol edilir.
- Kullanıcı onayı olmadan veri silme, büyük yapı değiştirme veya ücretli hizmet ekleme yapılmaz.
- Claude ve diğer AI araçlarında kota/bağlam verimli kullanılır; kısa, hedefli ve tek görevli istemler kullanılır.
- Bir özellik çalışmadan yeni özellik istenmez.
- Her adımda önce ne yapılacağı Türkçe açıklanır, sonra kod verilir.

## 2. Araçlar ve Bağlantılar

### GitHub

- Kod, doküman (`KRAX-GUNCEL.md`), görsel ve sürüm kayıtları `KRAX-3D` deposunda tutulur.
- Yalnızca ilgili dosya okunur veya güncellenir; gereksiz depo taraması yapılmaz.
- Her tamamlanan adım GitHub’a kaydedilir ve `sw.js` sürümü artırılır.
- GitHub Pages ile uygulama ücretsiz yayımlanır (`index.html` giriş dosyasıdır).

### Claude

- Claude, kod üretimi, hata ayıklama, arayüz önerileri ve teknik açıklamalar için kullanılır.
- Ücretsiz kota korunur; tek istekte tek küçük görev istenir.
- Claude’dan GitHub’a doğrudan bağlantı kurulabilir; ancak iPhone 11’de en güvenli yöntem kodu kopyalayıp GitHub web üzerinden yapıştırmaktır.
- Claude’un GitHub bağlantısı depo okuma, dal oluşturma, commit ve pull request akışlarını destekleyebilir.

### Gemini ve diğer araçlar

- Gemini; fikir üretme, metin düzenleme, görsel fikirleri, alternatif çözüm ve bütüncül kontrol için kullanılır.
- Fiyat, üretim ve teknik kararlar KRAX içinde tek standartta tutulur.
- Farklı AI araçlarından gelen öneriler önce `KRAX-GUNCEL.md`’ye uygunluk açısından değerlendirilir.

### Supabase

- İlk aşamada zorunlu değildir; `localStorage` her zaman çalışır.
- Çok cihazlı iş takibi, kullanıcı rolleri ve müşteri onayı gerektiğinde eklenir.
- Ücretsiz plan sınırları ve proje duraklama (pause) durumu gözetilir.
- Tarayıcı tarafında yalnızca **Project URL** ve **Publishable / anon** anahtar kullanılır; `service_role` veya `secret` anahtar asla uygulamaya gömülmez.
- GitHub bağlantısı tek başına RLS veya tablo yetkilerini açmaz; erişim kuralları Supabase SQL Editor içindeki `RLS` politikalarıyla tanımlanır.
- Planlanan tablolar:
  - `profiles`: PIN, rol, kullanıcı bilgisi
  - `jobs`: müşteri işi, tasarım verisi, durum, teklif bilgisi

## 3. Marka ve Görsel Kimlik

- Marka adı: **KRAX**
- Ürün tanımı: Atölye içi 3D kanal harf ve neon tasarımı, slicer/üretim hazırlığı, maliyet ve teklif PWA’sı.
- Dil: Tüm arayüz ve çıktılar Türkçe.
- Tema: Koyu CAD/Slicer görünümü (ayrıca gece/gündüz önizleme desteği).
- Not: İlk fikir/önceki arayüze göre ana sayfa yerleşimi ve KRAX logosu/teması güncellenmiştir; tarayıcı/PWA önbelleği tazelenmeden eski logo veya sayfa görünümü kalabilir.

### Renk paleti

- Ana zemin: `#12161d`
- Kart zemini: `#1b222c`
- İç kutu zemini: `#151b23`
- Kenarlık: `#2a3441`
- Ana vurgu: `#00e5ff`
- İkincil vurgu: `#b400ff`

### Görsel dosyaları

- `assets/krax-logo-yatay.svg`: Üst bar ve PDF için yatay logo
- `assets/krax-yazi.svg`: Sade KRAX yazı logosu
- `assets/icon-192.png`: PWA küçük ikon
- `assets/icon-512.png`: PWA büyük ikon
- `assets/krax-vitrin-onizleme.png`: Örnek ürün / vitrin görseli

SVG; logo, yazı ve vektörel çizimler için kullanılır. PNG; PWA ikonları ve müşteri sunum görselleri için kullanılır. PWA manifestinde en az 192×192 ve 512×512 piksel ikon bulunmalıdır.

## 4. Mobil Arayüz Kuralları

- Üstte sabit KRAX başlık çubuğu bulunur.
- Altta büyük dokunmatik sekmeler olur: Tasarım, Üretim, Maliyet, Teklif, Ayarlar.
- Sayısal alanlarda `inputmode="decimal"` kullanılır.
- Sayısal alanların altında ince dokunmatik slider bulunur.
- Mobilde üst kısım 3D önizleme, alt kısım sekmeli kontrol kartları olur.
- Geniş ekranda sol tarafta ayar kartları, ortada 3D sahne, sağda canlı özet bulunur.
- Sağ altta 3D görünüm küpü ve hızlı görünüm düğmeleri olur.
- Uzun formlar tek ekranda sıkıştırılmaz; sekmeler ve katlanabilir kartlara bölünür.
- iPhone 11 ekranında küçük yazı, sıkışık düğme ve yatay kaydırma zorunluluğu olmamalıdır.
- 3D sahne WebGL/CDN hatasında bile boş kalmayacak 2D/3D fallback çizim ile desteklenir.

## 5. KRAX İş Akışı

KRAX, atölyedeki gerçek iş sırasını takip eder:

```text
Müşteri talebi
→ Yazı / logo / ölçü girişi
→ 3D önizleme
→ Üretim uygunluk kontrolü
→ Parça ayrımı ve montaj planı
→ Filament, süre ve maliyet hesabı
→ Teklif
→ Müşteri onayı
→ Slicer / tabla hazırlığı
→ Baskı
→ Tavlama
→ Montaj
→ LED / kablo
→ Teslim

## Otomatik Fonksiyon ve Regresyon Testi (Zorunlu Kontrol)

`index.html` veya uygulama mantığında yapılan her değişiklikten sonra yalnızca değişen kısmı değil; mevcut **ASES maliyet hesaplamalarını, arayüz kartlarını, 3D sahne/kesit/ölçüm görünümlerini, localStorage yedekleme-geri yükleme akışını ve PDF/vitrin fonksiyonlarını** uçtan uca test et. Değişiklik mevcut bir hesaplamayı veya kartı bozuyorsa (NaN, tanımsız değer, taşma veya tıklama hatası) yeni adıma geçmeden önce anında düzelt ve her yanıtın sonunda **"Doğrulama Özeti"** başlığıyla test edilen modüllerin durumunu (Başarılı / Hatalı) raporla. Hatalı olanları ise düzelt.
