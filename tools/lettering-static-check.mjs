import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const [viewer, html] = await Promise.all([
  readFile(new URL('../kanal3d.html', import.meta.url), 'utf8'),
  readFile(new URL('../index.html', import.meta.url), 'utf8')
]);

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

// Verify the physical-space transform math shared by the Three.js geometry.
const pointFn = viewer.match(/function transformGlyphPoint\(x, y, centerX, centerY, transform, baseW, baseH\)\s*\{[\s\S]*?\n\}/);
assert.ok(pointFn, '3D glyph point transform must exist');
class Vector2 { constructor(x, y) { this.x = x; this.y = y; } }
const pointContext = { P: { width: 100, height: 100 }, THREE: { Vector2 } };
vm.runInNewContext(pointFn[0] + '\nresult = [transformGlyphPoint(10, 0, 0, 0, { scale: 1.2, rotation: 0, xMm: 10, yMm: 5 }, 100, 100).x, transformGlyphPoint(10, 0, 0, 0, { scale: 1.2, rotation: 0, xMm: 10, yMm: 5 }, 100, 100).y];', pointContext);
assert.ok(Math.abs(pointContext.result[0] - 22) < 0.001, 'scale and horizontal offset must be applied in model coordinates');
assert.ok(Math.abs(pointContext.result[1] - 5) < 0.001, 'vertical offset must be applied in model coordinates');

assert.ok((viewer.match(/Number\.isInteger\(it\.charIndex\) \? it\.charIndex : _i/g) || []).length >= 3,
  '3D body material must use source character index for all body layers');
assert.match(html, /scroll-snap-type:\s*x proximity/, 'touch tool strips should support scroll snapping');
assert.match(html, /aria-label="Harf \$\{i \+ 1\}:/, 'per-letter colour inputs need unique accessible labels');
assert.match(html, /id="inpGlyphTransforms"/, 'per-letter transforms must be stored in the project snapshot');
assert.match(html, /function updateGlyphTransform/, 'per-letter transform controls must be wired');
assert.match(html, /glyphs: JSON\.stringify\(d\.glyphTransforms/, 'per-letter transforms must reach the 3D iframe');
assert.match(html, /function rasterizeText\(d\)/, 'production raster geometry must share the design transform state');
assert.match(viewer, /if \(p\.glyphs !== undefined\)/, '3D updates must accept live per-letter transform changes');

console.log('KRAX lettering regression checks passed.');
