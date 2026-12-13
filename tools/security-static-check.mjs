import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const [html, gl, sw, schema, atelier, preflight, plan, verification] = await Promise.all([
  readFile(new URL('../index.html', import.meta.url), 'utf8'),
  readFile(new URL('../kanal3d.html', import.meta.url), 'utf8'),
  readFile(new URL('../sw.js', import.meta.url), 'utf8'),
  readFile(new URL('../supabase/schema.sql', import.meta.url), 'utf8'),
  readFile(new URL('../supabase/atolye-setup.sql', import.meta.url), 'utf8'),
  readFile(new URL('../supabase/SECURITY-PREFLIGHT.sql', import.meta.url), 'utf8'),
  readFile(new URL('../supabase/SECURITY-MIGRATION-PLAN.md', import.meta.url), 'utf8'),
  readFile(new URL('../supabase/SECURITY-VERIFICATION-RESULTS.md', import.meta.url), 'utf8')
]);

// Legacy anonymous cloud access must remain fail-closed until Auth/RLS is implemented and verified.
assert.match(html, /function legacyCloudAccessEnabled\(\)\s*\{\s*return false;\s*\}/,
  'legacy anonymous cloud access must remain disabled');
assert.match(html, /if \(!legacyCloudAccessEnabled\(\)\) return false;/,
  'atelier Supabase access must use the fail-closed gate');
assert.match(html, /Güvenli geçiş beklemede/,
  'the UI must explain why cloud sync is paused');
// Messaging UI keeps private conversations and announcements visually distinct.
assert.match(html, /id="chatPrivateTab"/);
assert.match(html, /id="chatAnnouncementTab"/);
assert.match(html, /function setChatMode\(mode\)/);
assert.match(html, /kind: isAnnouncement \? 'announcement' : 'private'/);
assert.match(html, /if \(isAnnouncement && \(!activeUser \|\| activeUser\.role !== 'Yönetici'\)\)/);
assert.match(html, /Duyuru filtresi/);
assert.match(html, /Özel: ' \+ privateCount \+ ' · Duyuru: ' \+ announcementCount/);
assert.match(html, /chatSeen\[activeUser\.id \+ ':' \+ chatMode\]/);
assert.match(html, /activeUser\.id \+ ':private'/);
assert.match(html, /activeUser\.id \+ ':announcement'/);
// User directory is searchable, responsive, and guarded in both UI and handlers.
assert.match(html, /id="userSearch" type="search"/);
assert.match(html, /id="userCount"/);
assert.match(html, /toLocaleLowerCase\('tr-TR'\)/);
assert.match(html, /function addOperator\(\)\s*\{\s*if \(!activeUser \|\| activeUser\.role !== 'Yönetici'\)/);
assert.match(html, /function removeUser\(id\)\s*\{\s*if \(!activeUser \|\| activeUser\.role !== 'Yönetici'\)/);
assert.match(html, /function updateUser\(i, key, val\)\s*\{\s*if \(!activeUser \|\| activeUser\.role !== 'Yönetici'\) return;/);
assert.match(html, /Aramanızla eşleşen kullanıcı bulunamadı/);
assert.match(html, /@media \(max-width: 767px\)[\s\S]*?\.user-row \{ grid-template-columns: 1fr 1fr;/);


// Responsive card hierarchy and keyboard/touch accessibility stay in place.
assert.match(html, /KRAX 3D — kartlar, alan grupları ve erişilebilir form kontrolleri/);
assert.match(html, /\.tab-panel \.card:focus-within/);
assert.match(html, /:where\(button, a, input, select, textarea, \[tabindex\]\):focus-visible/);
assert.match(html, /prefers-reduced-motion: reduce/);
assert.match(html, /@media \(max-width: 767px\)[\s\S]*?\.card-hint \{ text-align: left/);

// Costing and quotation screens keep their workflow sections explicit.
for (const heading of ['Finansal Özet','Müşteri Teklif Bilgileri','Üretim ve Hammadde Giderleri',
  'Makine Kalibrasyonu','Satış, Vergi ve Lojistik','Maliyet Dağılımı ve Toptan Fiyatlar',
  'Senaryo Analizi','Müşteri Teklifi','Onay ve Revizyon','Proje Takibi ve Arşiv']) {
  assert.ok(html.includes('class="group-title">' + heading + '</div>'), 'missing workflow heading: ' + heading);
}

// Project archive renders searchable, status-aware cards and a responsive overview.
assert.match(html, /id="jobOverview"/);
assert.match(html, /class="job-card"/);
assert.match(html, /\.job-status\.pending/);
assert.match(html, /toLocaleLowerCase\('tr-TR'\)/);
assert.match(html, /class="jobs-empty"/);
assert.match(html, /job-card-actions/);

// Google Fonts are served as WOFF2; decode them before OpenType geometry parsing.
assert.match(gl, /ensureWoff2Decoder/);
assert.match(gl, /0x77[\s\S]*0x4f[\s\S]*0x46[\s\S]*0x32/);
assert.match(gl, /decoder\.decompress\(buf\)/);
assert.match(gl, /wawoff2@2\.0\.1/);
assert.match(gl, /searchParams\.set\('text', String\(P\.text/);
assert.match(gl, /p\.text !== undefined && P\.text !== window\._kraxLastText/);
assert.match(gl, /fontRequestId !== window\._kraxFontRequestId/);

// The old in-app SQL installer must not be available to copy or execute.
assert.equal(html.includes('SUPA_SCHEMA_SQL'), false, 'legacy embedded SQL template must be removed');
assert.match(html, /Şema Kurulumu Geçici Kapalı/, 'legacy installer UI must be visibly disabled');
const executableAppSource = html.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
assert.doesNotMatch(executableAppSource, /^\s*DROP\s+TABLE\b/im, 'application source must not contain executable DROP TABLE');
assert.doesNotMatch(executableAppSource, /^\s*TRUNCATE\b/im, 'application source must not contain executable TRUNCATE');

// Legacy setup scripts are intentionally inert until a schema-specific migration is reviewed.
for (const [name, source] of [['schema.sql', schema], ['atolye-setup.sql', atelier]]) {
  const executableLines = source.split(/\r?\n/).filter(line => line.trim() && !line.trim().startsWith('--'));
  assert.equal(executableLines.length, 0, name + ' must remain inert');
}

// The preflight file may inspect metadata but must never mutate the database.
assert.match(preflight, /YALNIZCA SELECT/i);
assert.doesNotMatch(preflight, /^\s*(INSERT|UPDATE|DELETE|ALTER|CREATE|DROP|TRUNCATE|GRANT|REVOKE)\b/im,
  'preflight SQL must contain no mutating statements');
for (const table of ['krax_users','krax_jobs','krax_chat','user_profiles','operator_messages']) {
  assert.ok(preflight.includes(table), 'preflight must inspect ' + table);
}

// Cache names must match so clients fetch the security-updated HTML.
const appCache = html.match(/const SW_CACHE = '([^']+)'/);
const workerCache = sw.match(/const CACHE_NAME = '([^']+)'/);
assert.ok(appCache && workerCache, 'cache version declarations must exist');
assert.equal(appCache[1], workerCache[1], 'app and service worker cache versions must match');

// Keep the safety boundary explicit in the committed plan.
assert.match(plan, /canlı Supabase üzerinde uygulanmış değişiklik değildir/i);
assert.match(plan, /ayrıca onaylamadan/i);
assert.match(verification, /test ortamı yok/i);
assert.match(verification, /Üretim projesinde doğrudan deneme yapılması/i);

console.log('KRAX security static checks passed.');
