# KRAX 3D Studio

Profesyonel 3B tabela & harf üretim stüdyosu. Tek dosya PWA, telefon öncelikli, Türkçe arayüz.

## Kurulum

Statik dosyaları herhangi bir HTTP sunucu ile servis edin:

```bash
cd public
python3 -m http.server 3000
```

Ardından http://localhost:3000 adresini açın.

## Modüler yapı

- `js/cost.js` — Maliyet motoru (saf fonksiyonlar, 21 kalem)
- `js/materials.js` — Malzeme kütüphanesi yardımcıları
- `js/viewer.js` — 3B viewport (yol haritası)
- `js/slicer.js` — Dilimleme motoru (yol haritası)
- `js/letter-studio.js` — SVG→3B harf parametreleri (yol haritası)
- `js/store.js` — Merkezi state (yol haritası)
- `config/cost-config.json` — Tüm varsayılan oranlar
- `config/materials.json` — Malzeme/donanım listesi

## Özellikler (mevcut)

- 21 kalemli maliyet motoru: filament, fire, purge, elektrik, amortisman, bakım, sabit gider, emek, kargo, tavlama, LED (şerit/güç kaynağı/modül), montaj (donanım+işçilik), ön/arka plaka, tasarım payı, genel gider, kâr marjı.
- Kâr marjı formülü: Satış = Maliyet / (1 − Marj) (markup değil).
- KDV sadece satış satırında.
- 3B harf önizleme (kanal3d.html, opentype.js + ExtrudeGeometry, gerçek STL ihracı).
- PWA: service worker, manifest, çevrimdışı cache.

## Yol haritası

1. Maliyet motorunu tamamla — tamamlandı (cost.js + cost-config.json)
2. Arayüzü yenile — açık tema, 3 sütun CAD düzeni
3. 3B dilimleyici (Polyslice, STL/OBJ/3MF içe aktarma, G-code/STL/DXF/GLB dışa aktarma)
4. Harf stüdyosu (SVG→3B, stil galerisi, montaj, LED kanal)
5. Malzeme/BOM kütüphanesi
6. Stabilite: merkezi state, error boundary, otomatik kayıt, geri al/yinele, komut paleti

## Doğrulama

```bash
node test-cost.js
```

Beklenen: 21 satır, tüm kontroller geçer.