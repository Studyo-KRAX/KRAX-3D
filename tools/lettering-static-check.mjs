import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const [viewer, html] = await Promise.all([
  readFile(new URL('../kanal3d.html', import.meta.url), 'utf8'),
  readFile(new URL('../index.html', import.meta.url), 'utf8')
]);

// Execute the real textItems function with a tiny font fixture. İ deliberately
// returns two contours so a multi-contour glyph cannot shift later colours.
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
const context = { font };
vm.runInNewContext(textItemsSource[0] + '\nresult = textItems("İAB C");', context);
const items = context.result;
assert.deepEqual(Array.from(items, item => item.charIndex), [0, 0, 1, 2, 4],
  'all contours of one glyph must retain one character index; spaces still advance it');
assert.deepEqual(Array.from(items, item => item.char), ['İ', 'İ', 'A', 'B', 'C']);
assert.deepEqual(Array.from(items, item => item.dx), [0, 0, 100, 200, 334],
  'glyph advances and spacing must remain unchanged');

// Execute the real colour resolver to verify that source character indices map
// to the correct per-letter colour array.
const colorFn = viewer.match(/function bodyColorFor\(i, t\)\s*\{[\s\S]*?\n\}/);
assert.ok(colorFn, 'bodyColorFor function must exist');
const colorContext = {
  P: { bodyMode: 'letter', bodyList: ['#111111', '#222222', '#333333', '#444444', '#555555'] },
  bodyLayerCount: () => 1,
  bodyBandColors: () => []
};
vm.runInNewContext(colorFn[0] + '\nresult = [bodyColorFor(0, .5), bodyColorFor(1, .5), bodyColorFor(2, .5), bodyColorFor(4, .5)];', colorContext);
assert.deepEqual(Array.from(colorContext.result), ['#111111', '#222222', '#333333', '#555555']);

assert.ok((viewer.match(/Number\.isInteger\(it\.charIndex\) \? it\.charIndex : _i/g) || []).length >= 3,
  '3D body material must use the source character index for all body layers');
assert.match(html, /scroll-snap-type:\s*x proximity/, 'touch tool strips should support scroll snapping');
assert.match(html, /aria-label="Harf \$\{i \+ 1\}:/, 'per-letter colour inputs need unique accessible labels');

console.log('KRAX lettering regression checks passed.');
