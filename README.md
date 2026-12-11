# KRAX 3D Studio

Profesyonel 3B tabela & harf üretim stüdyosu. Tek sayfa PWA, telefon öncelikli, Türkçe arayüz.
Tüm uygulama `public/` klasöründedir. Paketleyici yok; build yalnız kopyalar.

## Hızlı çalıştırma

```bash
npm run build     # public/ + harf.html  ->  dist/
npm start         # dist/ (yoksa public/) klasörünü 3000 portunda sunar
```

Tarayıcı: http://localhost:3000

## Docker ile çalıştırma

```bash
docker compose up -d --build      # http://localhost:8080
```

veya

```bash
docker build -t krax-3d .
docker run --rm -p 8080:80 krax-3d
```

İmaj iki aşamalı: `node:20-alpine` içinde `npm run build`, ardından `nginx:alpine` ile `dist/`
klasörü sunulur (`docker/nginx.conf`). Kendi sunucunuzda tek komutla yayına alabilirsiniz.

## Yayın yerleri

| Yer | Adres | Kaynak |
| --- | --- | --- |
| GitHub Pages | https://studyo-krax.github.io/KRAX-3D/ | depo kökü (ana dal) |
| Vercel | https://krax-3d.vercel.app/ | depo kökü, `ana` dalı, otomatik |
| Kendi sunucu | `docker compose up -d` | `dist/` |

Vercel ayarları `vercel.json` içinde: `node tools/build.mjs` -> `dist/`.

## Supabase

Uygulama, Ayarlar sekmesinde girilen Supabase adresi ve anon anahtarıyla çalışır.
Tabloları oluşturmak için `supabase/schema.sql` dosyasını Supabase panelinde
**SQL Editor** içinde bir kez çalıştırın. Oluşan tablolar:

- `public.krax_users` — atölye kullanıcıları ve kişisel ayarlar (tema, bildirim, hesap)
- `public.krax_jobs` — işler / teklifler

## Modüler yapı

- `js/cost.js` — Maliyet motoru (saf fonksiyonlar)
- `js/materials.js` — Malzeme kütüphanesi yardımcıları
- `js/viewer.js` — 3B viewport
- `js/slicer.js` — Dilimleme motoru
- `js/store.js` — Merkezi state
- `config/cost-config.json` — Varsayılan oranlar
- `config/materials.json` — Malzeme listesi
- `public/index.html` — uygulama (tek dosya)
- `public/kanal3d.html` — 3B sahne (Three.js)

## Test

```bash
npm test
```

## Sürüm

`public/index.html` içindeki `APP_VERSION` ve `SW_CACHE` her yayında artırılır.
Servis çalışanı önbelleği `krax-3d-vNN` biçimindedir.
