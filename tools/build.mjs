// KRAX 3D Studio — statik build
// Kaynak: public/ klasörü. Yoksa depo kökü (GitHub Pages düzeni) kullanılır.
// Çıktı: dist/  — paketleyici yok, yalnız kopyalama.
import { cp, mkdir, rm, stat, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const out = path.join(root, 'dist');
const publicDir = path.join(root, 'public');
const usePublic = existsSync(path.join(publicDir, 'index.html'));

// public/ yoksa kökten kopyalanacak site öğeleri
const SITE_ENTRIES = [
  'index.html', 'kanal3d.html', 'manifest.json', 'sw.js',
  'assets', 'config', 'js',
  'harf.html', 'ikon.html', 'KRAX-GUNCEL.md', 'README.md'
];

const required = ['index.html', 'kanal3d.html', 'manifest.json', 'sw.js'];

async function dirSize(dir) {
  let total = 0;
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) total += await dirSize(p);
    else total += (await stat(p)).size;
  }
  return total;
}

async function main() {
  const src = usePublic ? publicDir : root;
  for (const f of required) {
    if (!existsSync(path.join(src, f))) throw new Error(`Eksik dosya: ${usePublic ? 'public/' : ''}${f}`);
  }

  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });

  if (usePublic) {
    await cp(publicDir, out, { recursive: true });
    for (const f of ['harf.html', 'README.md', 'KRAX-GUNCEL.md']) {
      const from = path.join(root, f);
      if (existsSync(from)) await cp(from, path.join(out, f));
    }
    console.log('kaynak: public/');
  } else {
    for (const name of SITE_ENTRIES) {
      const from = path.join(root, name);
      if (existsSync(from)) await cp(from, path.join(out, name), { recursive: true });
    }
    console.log('kaynak: depo kökü (public/ yok)');
  }

  const bytes = await dirSize(out);
  const files = (await readdir(out, { recursive: true })).length;
  console.log(`build tamam: dist/ — ${files} öğe, ${(bytes / 1024 / 1024).toFixed(2)} MB`);
}

main().catch((e) => {
  console.error('build hatası:', e.message);
  process.exit(1);
});
