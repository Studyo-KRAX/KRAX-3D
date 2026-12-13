import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
const verification = await readFile(new URL('../supabase/SECURITY-VERIFICATION-RESULTS.md', import.meta.url), 'utf8');

const blockers = [];
if (/^- \[ \] PASS/m.test(verification) || /henüz yok|BEKLEMEDE/i.test(verification)) {
  blockers.push('Auth/RLS/Storage ve geri yükleme doğrulama kanıtları tamamlanmamış.');
}
if (/\b1453\b/.test(html)) blockers.push('Kaynak kodda varsayılan yönetici PIN değeri bulunuyor.');
if (/function\s+doLogin\s*\(/.test(html) && /KRAX_USERS/.test(html)) {
  blockers.push('Giriş akışı hâlâ istemci tarafında KRAX_USERS/PIN kontrolü kullanıyor.');
}
if (html.includes('krax-active-user-v1')) blockers.push('Aktif kullanıcı kimliği localStorage üzerinden güven kaynağı olarak kullanılıyor.');
if (/settings\.pin/.test(html)) blockers.push('PIN alanı profil ayarlarına senkronize ediliyor.');
if (!pkg.dependencies?.['@supabase/supabase-js']) {
  blockers.push('@supabase/supabase-js bağımlılığı henüz eklenmemiş.');
}
if (!/signInWithPassword/.test(html)) blockers.push('Supabase Auth signInWithPassword akışı kaynakta bulunamadı.');
if (!/onAuthStateChange/.test(html)) blockers.push('Auth oturum değişikliği/yenileme akışı kaynakta bulunamadı.');

if (blockers.length) {
  console.error('KRAX GÜVENLİ YAYIN KAPISI: ENGELLENDİ');
  for (const item of blockers) console.error('- ' + item);
  console.error('Bu kontrol, test ortamında Auth/RLS/Storage ve regresyon testleri tamamlanmadan yayına izin vermez.');
  process.exit(1);
}

console.log('KRAX statik Auth yayın kapısı ön kontrolleri geçti.');
console.log('Not: Bu statik kontrol tek başına RLS, rol yetkisi veya veri izolasyonu kanıtı değildir.');
