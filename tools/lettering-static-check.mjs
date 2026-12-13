import assert from 'node:assert/strict';
import { readFile, mkdtemp, writeFile, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';

const [viewer, html] = await Promise.all([
  readFile(new URL('../kanal3d.html', import.meta.url), 'utf8'),
  readFile(new URL('../index.html', import.meta.url), 'utf8')
]);

// Parse every inline script block so malformed browser JavaScript cannot ship.
const tempDir = await mkdtemp(join(tmpdir(), 'krax-inline-check-'));
try {
  for (const [name, source] of [['index', html], ['viewer', viewer]]) {
    const blocks = [...source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
    let blockIndex = 0;
    for (const match of blocks) {
      const typeMatch = match[1].match(/type=["']([^"']+)["']/i);
      const scriptType = typeMatch ? typeMatch[1].toLowerCase() : '';
      if (scriptType && !['module', 'text/javascript', 'application/javascript'].includes(scriptType)) continue;
      const code = match[2].trim();
      if (!code) continue;
      const file = join(tempDir, name + '-' + blockIndex++ + '.mjs');
      await writeFile(file, code, 'utf8');
      const check = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
      assert.equal(check.status, 0, name + ' inline script syntax error:\n' + (check.stderr || check.stdout));
    }
  }
} finally {
  await rm(tempDir, { recursive: true, force: true });
}

// Execute the real glyph segmentation with a mock font. İ deliberately creates
// two contours so later character colours cannot drift by shape count.
const textItemsSource = viewer.match(/function textItems\(text\)\s*\{[\s\S]*?\n\}/);
assert.ok(textItemsSource, 'textItems function must exist');
const font = {
  data: {
    resolution: 1000,
    glyphs: Object.fromEntries(['İ', 'A', 'B', 'C'].map(ch => [ch, { ha: 1000 }]))
  },
  generateShapes(ch) {
    return Array.from({ length: ch === 'İ' ? 2 : 1 }, () => ({ glyph: ch }));
  }
};
const context = { font, P: { glyphTransforms: [] }, transformGlyphItems: list => list };
vm.runInNewContext(textItemsSource[0] + '\nresult = textItems("İAB C");', context);
const items = context.result;
assert.deepEqual(Array.from(items, item => item.charIndex), [0, 0, 1, 2, 4],
  'all contours of one glyph must retain one character index; spaces still advance it');
assert.deepEqual(Array.from(items, item => item.char), ['İ', 'İ', 'A', 'B', 'C']);
assert.deepEqual(Array.from(items, item => item.dx), [0, 0, 100, 200, 334],
  'glyph advances and spacing must remain unchanged');

// Execute the real colour resolver to verify source character -> colour mapping.
const colorFn = viewer.match(/function bodyColorFor\(i, t\)\s*\{[\s\S]*?\n\}/);
assert.ok(colorFn, 'bodyColorFor function must exist');
const colorContext = {
  P: { bodyMode: 'letter', bodyList: ['#111111', '#222222', '#333333', '#444444', '#555555'] },
  bodyLayerCount: () => 1,
  bodyBandColors: () => []
};
vm.runInNewContext(colorFn[0] + '\nresult = [bodyColorFor(0, .5), bodyColorFor(1, .5), bodyColorFor(2, .5), bodyColorFor(4, .5)];', colorContext);
assert.deepEqual(Array.from(colorContext.result), ['#111111', '#222222', '#333333', '#555555']);

// Execute the real 3D transform helpers against a minimal Three.js shape fixture.
const boundsFn = viewer.match(/function boundsOf\(list\)\s*\{[\s\S]*?\n\}/);
const pointFn = viewer.match(/function transformGlyphPoint\(x, y, centerX, centerY, transform, baseW, baseH\)\s*\{[\s\S]*?\n\}/);
const itemsFn = viewer.match(/function transformGlyphItems\(list\)\s*\{[\s\S]*?\n\}/);
assert.ok(boundsFn && pointFn && itemsFn, '3D glyph transform helpers must exist');
class Vector2 { constructor(x, y) { this.x = x; this.y = y; } }
class Shape {
  constructor(points = []) { this.points = points; this.holes = []; }
  getPoints() { return this.points; }
  closePath() {}
}
class Path extends Shape {}
const shapeContext = {
  P: { width: 100, height: 100, glyphTransforms: [
    { xMm: 0, yMm: 0, scale: 1, rotation: 0 },
    { xMm: 10, yMm: 0, scale: 1.2, rotation: 0 }
  ] },
  THREE: { Vector2, Shape, Path }
};
const transformFixture = [
  'const testItems = [',
  '  { charIndex: 0, dx: 0, shape: new THREE.Shape([new THREE.Vector2(0,0),new THREE.Vector2(10,0),new THREE.Vector2(10,10),new THREE.Vector2(0,10)]) },',
  '  { charIndex: 1, dx: 10, shape: new THREE.Shape([new THREE.Vector2(0,0),new THREE.Vector2(10,0),new THREE.Vector2(10,10),new THREE.Vector2(0,10)]) }',
  '];',
  'result = transformGlyphItems(testItems);'
].join('\n');
vm.runInNewContext([boundsFn[0], pointFn[0], itemsFn[0], transformFixture].join('\n'), shapeContext);
assert.equal(shapeContext.result[1].dx, 0, 'transformed glyph coordinates must be baked into its shape');
assert.equal(shapeContext.result[1].charIndex, 1, 'transformed glyph must retain its character identity');
assert.ok(Math.abs(shapeContext.result[1].shape.getPoints()[0].x - 11) < 0.001,
  '3D glyph geometry must receive the requested scale and horizontal translation');

// Execute the actual 2D production mask path with a small mock canvas.
const rasterFn = html.match(/function rasterizeText\(d\)\s*\{[\s\S]*?\n\}/);
const activeFn = html.match(/function glyphTransformActive\(t\)\s*\{[\s\S]*?\n\}/);
assert.ok(rasterFn && activeFn, '2D raster transform functions must exist');
const drawn = [];
const ctx = {
  fillRect() {},
  measureText(s) { return { width: String(s).length * 10, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }; },
  fillText(s) { drawn.push(String(s)); },
  save() {}, restore() {}, translate() {}, scale() {}, rotate() {},
  getImageData(_x, _y, w, h) { return { data: new Uint8ClampedArray(w * h * 4) }; }
};
const rasterContext = {
  kxVectorFit: () => null,
  clamp: (v, min, max) => Math.min(max, Math.max(min, v)),
  document: { createElement: () => ({ getContext: () => ctx }) }
};
vm.runInNewContext(activeFn[0] + '\n' + rasterFn[0] + '\nresult = rasterizeText({ text: "AB", font: "Arial", widthCm: 100, heightCm: 20, glyphTransforms: [{xMm:0,yMm:0,scale:1,rotation:0},{xMm:10,yMm:0,scale:1.1,rotation:15}] });', rasterContext);
assert.deepEqual(drawn, ['A', 'B'], '2D geometry mask must render transformed glyphs independently');

assert.ok((viewer.match(/Number\.isInteger\(it\.charIndex\) \? it\.charIndex : _i/g) || []).length >= 3,
  '3D body material must use source character index for all body layers');
assert.match(html, /scroll-snap-type:\s*x proximity/, 'touch tool strips should support scroll snapping');
assert.match(html, /aria-label="Harf \$\{i \+ 1\}:/, 'per-letter colour inputs need unique accessible labels');
assert.match(html, /id="inpGlyphTransforms"/, 'per-letter transforms must be stored in the project snapshot');
assert.match(html, /function updateGlyphTransform/, 'per-letter transform controls must be wired');
assert.match(html, /function handleGlyphChipKey\(event, index\)/, 'glyph chips must support keyboard navigation');
assert.match(html, /event\.key === 'ArrowRight'[\s\S]*?event\.key === 'Home'[\s\S]*?event\.key === 'End'/, 'glyph navigation must support arrows, Home and End');
assert.ok(html.includes("tabindex=\"${i === selectedGlyphIndex ? '0' : '-1'}\""), 'only the active glyph chip should be in the tab order');

assert.match(html, /glyphs: JSON\.stringify\(d\.glyphTransforms/, 'per-letter transforms must reach the 3D iframe');
assert.match(html, /function rasterizeText\(d\)/, 'production raster geometry must share the design transform state');
assert.match(viewer, /if \(p\.glyphs !== undefined\)/, '3D updates must accept live per-letter transform changes');
assert.match(html, /id="inpFaceLetterColors"/, 'per-letter face colours must be included in project state');
assert.match(html, /faceList: JSON\.stringify\(d\.faceLetterColors/, 'per-letter face colours must reach the 3D model');
assert.match(html, /function updateBodyLetterColor/, 'selected glyph body colour control must be wired');
assert.match(html, /function updateFaceLetterColor/, 'selected glyph face colour control must be wired');
assert.match(viewer, /function faceMatFor\(i\)/, '3D face material must support per-letter colours');
assert.match(viewer, /target === parts\.cap[\s\S]*?faceMatFor\(glyphIndex\)/, '3D cap surfaces must use source character face colours');
assert.match(html, /id="inpLedLetterColors"/, 'per-letter LED colours must be included in project state');
assert.match(html, /ledList: JSON\.stringify\(d\.ledLetterColors/, 'per-letter LED colours must reach the 3D model');
assert.match(html, /function updateLedLetterColor/, 'selected glyph LED colour control must be wired');
assert.match(html, /id="inpGlyphDepths"/, 'per-letter depth must be stored in project state');
assert.match(html, /depthList: JSON\.stringify\(d\.glyphDepths/, 'per-letter depth must reach the 3D viewer');
assert.match(html, /function updateGlyphDepth/, 'per-letter depth slider must be wired');
assert.match(html, /KX_SHARE_IDS = \['inpGlyphTransforms', 'inpFaceLetterColors', 'inpLedLetterColors', 'inpGlyphDepths'/, 'customer preview links must preserve per-letter settings');
assert.match(viewer, /function glyphDepthFor\(index\)/, '3D viewer must resolve per-letter depth overrides');
assert.match(viewer, /glyphBodyH = Math\.max\(1, glyphBodyFront - bodyZ\)/, 'glyph body thickness must be derived from its selected total depth');
assert.match(viewer, /geo\.scale\(scaleUM, scaleUM, depthMm\)/, 'base and face plate thickness must remain independent of total glyph depth');
assert.match(viewer, /glyphBodyFront = glyphDepthMm - capT/, 'glyph body and face positions must derive from glyph depth');
assert.match(viewer, /segZLed = zLed \* segDepthScale/, 'LEDs must follow per-letter depth in the 3D preview');
assert.doesNotMatch(viewer, /const segZLed = segZLed/, 'LED depth must not self-reference');
assert.doesNotMatch(viewer, /const glyphDepthMm = [^;]*: glyphDepthMm/, 'glyph depth fallback must not self-reference');

assert.match(viewer, /glyphBounds\.size/, '3D LED generation must split segments by glyph when overrides exist');
assert.match(viewer, /P\.ledList\[seg\.index\]/, '3D LED segments must use the selected glyph colour');
assert.match(html, /selectedGlyph: String\(selectedGlyphIndex\)/, 'selected glyph must be synchronized with the 3D viewer');
assert.match(viewer, /color: selectedGlyph \? 0x00e5ff/, 'selected glyph edges must be highlighted in the 3D viewport');
assert.match(viewer, /krax-glyph-select/, '3D viewport clicks must publish selected glyph index');
assert.match(viewer, /Math\.hypot\(e\.clientX - start\.x, e\.clientY - start\.y\) > 7/, '3D orbit drags must not be treated as glyph selection');
assert.match(html, /d\.type === 'krax-glyph-select'/, 'parent app must receive 3D glyph selection');
assert.match(html, /e\.source === frame\.contentWindow && e\.origin === window\.location\.origin/, 'glyph selection messages must be restricted to the same-origin 3D iframe');





assert.match(viewer, /async function loadOpentypeFont\(name, text\)/, '3D font loader must receive the active text sample');
assert.match(viewer, /:wght@900&text=/, '3D font loader must request the heavy font face for the current glyph set');
assert.match(viewer, /FONT_FAMILY_ALIASES/, 'legacy system-font labels must map to distinct loadable font families');
assert.match(viewer, /loadFont\(P\.font, P\.text\)/, 'initial and live 3D font loads must use the current text sample');
assert.match(viewer, /fontRequestId !== window\._kraxFontLoadSequence/, 'stale asynchronous font requests must not overwrite a newer selection');
assert.match(viewer, /geçici yedek font gösteriliyor/, 'fallback font use must be visible instead of silently claiming success');
assert.match(viewer, /Aktif 3B font:/, 'the viewer must report the font actually loaded');

console.log('KRAX lettering regression checks passed.');
